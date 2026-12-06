// Railway Development Simulator engine. Pure, deterministic, no DOM and no dependencies (SIM-016, WEB-009).
// Every formula here is specified in specs/001-simulation-engine/spec.md. All parameters are placeholders (SIM-017).

// ---------- Types ----------

export type ModeId = 'hsr' | 'reg' | 'tram' | 'brt' | 'bus' | 'cable';
/** SIM-037: urban modes, tram and bus rapid transit, share the local-service rules. */
export const isUrban = (m: ModeId): boolean => m === 'tram' || m === 'brt';
/** SIM-040: modes a user can draw. `bus` exists only for today's buses in the baseline. */
export const DRAWABLE: ModeId[] = ['hsr', 'reg', 'tram', 'brt', 'cable']; // SIM-043: funiculars and cable cars
export type LngLat = [number, number];

/**
 * A town or city. Population in people, elevation in m, visitor multiplier added to demand (SIM-012), optional seasonal profile id (CAL-003),
 * optional workers who come in from elsewhere each day and the names of the places they live in (SIM-038),
 * and optional minutes to park a car there (SIM-039).
 */
export interface Place {
  id: string; n: string; lon: number; lat: number; pop: number; el: number; vis: number; prof?: string;
  jobsIn?: number; jobsFrom?: string[]; park?: number;
}

/** Railway status used for corridor reuse (WEB-008). */
export type RailKind = 'main' | 'branch' | 'urban' | 'disused' | 'abandoned' | 'heritage' | 'siding';
export interface Railway { n: string; k: RailKind; p: LngLat[] }

/** Everything the engine needs to know about a region (SIM-019). */
export interface Region {
  id: string;
  name: string;
  places: Place[];
  railways: Railway[];
  /** Terrain index 0 (flat) to 1 (high mountains) at a point. */
  terrain(lon: number, lat: number): number;
  /** CAL-003: the region's own seasonal profiles, by id. They override the built-in PROFILES of the same id. */
  profiles?: Record<string, SeasonalProfile>;
  /** Ground elevation grid (DATA-006), or a sampler of hosted terrain (WLD-005). When present, SIM-022 replaces the terrain index for grades and tunnels. */
  elevation?: ElevationGrid | ElevationSampler;
  /** SIM-041: how far from a railway a sample still counts as on it, km. Absent means CORRIDOR.km, 200 m. */
  corridorKm?: number;
}

export interface Station { id?: string; name: string; lon: number; lat: number; via?: LngLat[]; pass?: boolean } // via: SIM-021 bend points to the next station; pass: SIM-033
/** SVC-008: today's timetable for an existing-service line: headway (min), hours, scheduled segment times (min). */
export interface BaseTimetable { hw: number; hours: number; t?: number[] }
/** SIM-041: a line's right of way. Absent means `auto`. */
export type RightOfWay = 'auto' | 'rail' | 'new' | 'road';
export interface Line { name: string; mode: ModeId; hw: number; hours: number; color?: string; st: Station[]; base?: BaseTimetable; row?: RightOfWay }
export interface Comment { who: string; at: string; text: string }
export interface Proposal { name: string; author: string; lines: Line[]; comments: Comment[] } // SHR-001: no scenario since decision 0041
/** ski: SIM-010 ski traffic on the average day. seasons: CAL-004 representative day types instead of one average day. */
/**
 * catchments: SIM-034 'shared' (the default) splits each place between nearby stations; 'each' gives every
 * station its own SIM-012 population, as the original prototype did (SIM-019 regression only).
 */
export interface NetworkOptions { ski?: boolean; seasons?: boolean; catchments?: 'shared' | 'each' }

// ---------- CAL-003, CAL-004 Seasonal profiles and day types ----------

export type DayTypeId = 'winterWeekend' | 'winterWeekday' | 'summerWeekend' | 'summerWeekday' | 'shoulderWeekday';
export interface DayType { id: DayTypeId; n: string; days: number; ski: boolean }

/** CAL-004: representative day types. Day counts are placeholders that sum to SIM-014's 340 operating days. */
export const DAY_TYPES: DayType[] = [
  { id: 'winterWeekend', n: 'Winter weekend', days: 34, ski: true },
  { id: 'winterWeekday', n: 'Winter weekday', days: 85, ski: false },
  { id: 'summerWeekend', n: 'Summer weekend', days: 26, ski: false },
  { id: 'summerWeekday', n: 'Summer weekday', days: 65, ski: false },
  { id: 'shoulderWeekday', n: 'Spring and autumn', days: 130, ski: false },
];

/** CAL-003: a demand factor per day type. The engine scales it so the day-weighted average is 1. */
export type SeasonalProfile = Record<DayTypeId, number>;

/** CAL-003: built-in profiles. Placeholders; a data build can replace them with profiles fitted from road counters (CAL-008). */
export const PROFILES: Record<string, SeasonalProfile> = {
  flat: { winterWeekend: 1, winterWeekday: 1, summerWeekend: 1, summerWeekday: 1, shoulderWeekday: 1 },
  commute: { winterWeekend: 0.75, winterWeekday: 1.05, summerWeekend: 0.8, summerWeekday: 1, shoulderWeekday: 1.05 },
  resort: { winterWeekend: 2.2, winterWeekday: 1.3, summerWeekend: 1.5, summerWeekday: 1, shoulderWeekday: 0.5 },
  intercity: { winterWeekend: 0.9, winterWeekday: 0.85, summerWeekend: 1.3, summerWeekday: 1.15, shoulderWeekday: 1 },
};

/** CAL-003: a place's factor for each day type, scaled so the average over DAY_TYPES' days is 1. No profile is flat. */
export function seasonalFactors(p: Place | undefined, region: Region): number[] {
  const prof = (p?.prof && (region.profiles?.[p.prof] ?? PROFILES[p.prof])) || PROFILES.flat;
  const raw = DAY_TYPES.map((d) => Math.max(0, +prof[d.id] || 0));
  const days = DAY_TYPES.reduce((s, d) => s + d.days, 0);
  const mean = DAY_TYPES.reduce((s, d, i) => s + d.days * raw[i], 0) / days;
  return mean > 0 ? raw.map((f) => f / mean) : DAY_TYPES.map(() => 1);
}

export interface Mode {
  n: string; vmax: number; grade: number; newC: number; upgC: number; st: number; train: number;
  tkm: number; stop: number; dwell: number; curv: number; col: string; hw: number;
  /** SIM-037: share of SIM-013 local riders; 1 for tram. */
  local?: number;
  /** SIM-037: top speed, km/h, on the share of a segment outside cities, where buses run on the highway. */
  vroad?: number;
}

// ---------- SIM-002 Mode parameters ----------

export const MODES: Record<ModeId, Mode> = {
  hsr: { n: 'High speed', vmax: 300, grade: 0.035, newC: 60, upgC: 30, st: 150, train: 40, tkm: 45, stop: 4, dwell: 2, curv: 1.05, col: '#d0103a', hw: 30 },
  reg: { n: 'Regional', vmax: 130, grade: 0.03, newC: 20, upgC: 6, st: 25, train: 12, tkm: 25, stop: 2.5, dwell: 1, curv: 1.12, col: '#1f5fbf', hw: 60 },
  tram: { n: 'Tram', vmax: 50, grade: 0.07, newC: 30, upgC: 30, st: 3, train: 4.5, tkm: 12, stop: 0.6, dwell: 0.4, curv: 1.15, col: '#178a5c', hw: 10 },
  // SIM-037: bus rapid transit, placeholders from GAO-12-811, the East Colfax BRT FTA profile and US BRT case studies (decision 0044)
  brt: { n: 'Bus rapid transit', vmax: 50, grade: 0.1, newC: 10, upgC: 10, st: 1.5, train: 1.2, tkm: 8, stop: 0.6, dwell: 0.4, curv: 1.15, col: '#c25e00', hw: 8, local: 0.8, vroad: 80 },
  // SIM-040: today's buses and coaches, baseline only; every number a placeholder (decision 0054)
  bus: { n: 'Bus', vmax: 70, grade: 0.1, newC: 0, upgC: 0, st: 0, train: 0.6, tkm: 6, stop: 0.5, dwell: 0.5, curv: 1.2, col: '#6b7280', hw: 30 },
  // SIM-043: funiculars and passenger aerial lifts; no grade limit; every number a placeholder (decision 0062)
  cable: { n: 'Funicular and cable car', vmax: 30, grade: Infinity, newC: 30, upgC: 30, st: 10, train: 3, tkm: 10, stop: 0.5, dwell: 1, curv: 1, col: '#7c3aed', hw: 10 },
};

// ---------- SIM-019 Terrain from mountain ranges ----------

/** A mountain range as a Gaussian bump: centre lon, lat, spread in degrees (x, y), height 0..1, label. */
export type TerrainRange = [number, number, number, number, number, string];

/** SIM-019: terrain index from a list of ranges, as a stand-in until real elevation data (DATA-006). */
export function rangesTerrain(ranges: TerrainRange[]): (lon: number, lat: number) => number {
  return (lon, lat) => {
    let s = 0;
    for (const [x, y, sx, sy, h] of ranges) {
      const a = (lon - x) / sx, b = (lat - y) / sy;
      s += h * Math.exp(-(a * a + b * b) / 2);
    }
    return Math.min(1, s);
  };
}

// ---------- DATA-006 Elevation grid ----------

/** Ground elevation in whole metres at grid points, rows from north to south. Point (col, row) lies at
 * lon = west + col × (east − west) / (w − 1), lat = north − row × (north − south) / (h − 1). */
export interface ElevationGrid { west: number; south: number; east: number; north: number; w: number; h: number; data: Int16Array }
export interface ElevationHeader { west: number; south: number; east: number; north: number; w: number; h: number }

export const DEM_MAGIC = 'RDSDEM1';
export const DEM_HEADER_BYTES = 64;

/** DATA-006: reads the 64-byte header of an `elevation-<region>.dem` file. */
export function readElevationHeader(file: Uint8Array): ElevationHeader {
  if (file.length < DEM_HEADER_BYTES) throw new Error('Elevation file is too short');
  let magic = '';
  for (let i = 0; i < 7; i++) magic += String.fromCharCode(file[i]);
  if (magic !== DEM_MAGIC || file[7] !== 0) throw new Error('Not an elevation file');
  const v = new DataView(file.buffer, file.byteOffset, DEM_HEADER_BYTES);
  const h = { west: v.getFloat64(8, true), south: v.getFloat64(16, true), east: v.getFloat64(24, true), north: v.getFloat64(32, true), w: v.getUint32(40, true), h: v.getUint32(44, true) };
  if (!(h.w >= 2 && h.h >= 2 && h.east > h.west && h.north > h.south)) throw new Error('Bad elevation grid header');
  return h;
}

/** DATA-006: builds the grid from its header and the decompressed points (row deltas, 16-bit little-endian). */
export function parseElevationGrid(header: ElevationHeader, points: Uint8Array): ElevationGrid {
  const n = header.w * header.h;
  if (points.length !== n * 2) throw new Error(`Elevation grid has ${points.length} bytes, expected ${n * 2}`);
  const v = new DataView(points.buffer, points.byteOffset, points.length), data = new Int16Array(n);
  for (let r = 0; r < header.h; r++) {
    let acc = 0;
    for (let c = 0; c < header.w; c++) {
      const i = r * header.w + c;
      acc = c === 0 ? v.getInt16(i * 2, true) : (acc + v.getInt16(i * 2, true)) << 16 >> 16;
      data[i] = acc;
    }
  }
  return { ...header, data };
}

/** SIM-022: bilinear ground height in metres; points outside the grid take its nearest edge. */
/** WLD-005: ground height read point by point from another source, such as hosted terrain tiles the app has fetched. */
export interface ElevationSampler { at(lon: number, lat: number): number }

export function elevationAt(g: ElevationGrid | ElevationSampler, lon: number, lat: number): number {
  if ('at' in g) return g.at(lon, lat); // WLD-005
  const fx = Math.max(0, Math.min(g.w - 1, ((lon - g.west) / (g.east - g.west)) * (g.w - 1)));
  const fy = Math.max(0, Math.min(g.h - 1, ((g.north - lat) / (g.north - g.south)) * (g.h - 1)));
  const x0 = Math.min(g.w - 2, Math.floor(fx)), y0 = Math.min(g.h - 2, Math.floor(fy)), tx = fx - x0, ty = fy - y0, d = g.data, i = y0 * g.w + x0;
  const a = d[i] + (d[i + 1] - d[i]) * tx, b = d[i + g.w] + (d[i + g.w + 1] - d[i + g.w]) * tx;
  return a + (b - a) * ty;
}

// ---------- SIM-001 Distance ----------

const KY = 111.32;
const kx = (lat: number) => KY * Math.cos((lat * Math.PI) / 180);
type Pt = { lon: number; lat: number };

export function km(a: Pt, b: Pt): number {
  return Math.hypot((a.lon - b.lon) * kx((a.lat + b.lat) / 2), (a.lat - b.lat) * KY);
}

function segDist(p: Pt, a: LngLat, b: LngLat): number {
  const KX = kx(p.lat);
  const ax = a[0] * KX, ay = a[1] * KY, bx = b[0] * KX, by = b[1] * KY, px = p.lon * KX, py = p.lat * KY;
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

// ---------- Region indexes (cached per region object) ----------

/** WEB-008: how much an existing railway of each kind counts as a reusable corridor. */
export const CORRIDOR_WEIGHT: Record<RailKind, number> = { main: 1, branch: 1, urban: 1, disused: 1, abandoned: 0.5, heritage: 0, siding: 0 };
/** SIM-041: corridor distances, km. Placeholders. */
export const CORRIDOR = {
  /** A sample within this distance of a railway is on it: about a corridor's width plus mapping error. */
  km: 0.2,
  /** A line that declares row `rail` counts railways within this distance, as SIM-003 first did. */
  declaredKm: 3,
  /** A high speed or regional line built beside a highway (row `road`) pays this share of new-build cost. */
  roadFactor: 0.85,
};
const CORRIDOR_KM = CORRIDOR.declaredKm; // the widest lookup the grid must cover
const CELL = 0.05; // degrees
const TOWN_CELL = 0.25; // degrees (SIM-020)
const KERNEL_REACH = 15; // SIM-020: towns farther than 15 kernel radii are left out of the urban kernel
const ELEV_REACH_KM = 100; // SIM-020: free-stop elevation uses towns within this distance

interface RegionIndex { byId: Map<string, Place>; grid: Map<string, [LngLat, LngLat, number][]>; towns: Map<string, number[]>; at: Map<string, number[]> }
const cache = new WeakMap<Region, RegionIndex>();

function index(region: Region): RegionIndex {
  let ix = cache.get(region);
  if (ix) return ix;
  const grid = new Map<string, [LngLat, LngLat, number][]>();
  // Grid of railway segments for fast corridor lookups (WEB-013). Each segment goes into every cell
  // its bounding box touches, widened by the corridor distance, so a lookup only checks its own cell.
  for (const r of region.railways) {
    const w = CORRIDOR_WEIGHT[r.k];
    if (!w) continue;
    for (let i = 0; i < r.p.length - 1; i++) {
      const a = r.p[i], b = r.p[i + 1];
      const lat = (a[1] + b[1]) / 2, padY = CORRIDOR_KM / KY, padX = CORRIDOR_KM / Math.max(1, kx(Math.abs(lat) + 0.5));
      const x0 = Math.floor((Math.min(a[0], b[0]) - padX) / CELL), x1 = Math.floor((Math.max(a[0], b[0]) + padX) / CELL);
      const y0 = Math.floor((Math.min(a[1], b[1]) - padY) / CELL), y1 = Math.floor((Math.max(a[1], b[1]) + padY) / CELL);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const k = x + ',' + y;
        let cell = grid.get(k);
        if (!cell) grid.set(k, (cell = []));
        cell.push([a, b, w]);
      }
    }
  }
  // SIM-020: grid of towns for the urban kernel. Each town goes into every cell within its kernel reach
  // (KERNEL_REACH × r), so a lookup only checks its own cell. Cells list towns in region order, so sums
  // run in a fixed order (SIM-016).
  const towns = new Map<string, number[]>();
  region.places.forEach((t, i) => {
    const reach = KERNEL_REACH * kernelRadius(t), dy = reach / KY;
    const dx = reach / Math.max(1, kx(Math.min(89, Math.abs(t.lat) + dy)));
    const x0 = Math.floor((t.lon - dx) / TOWN_CELL), x1 = Math.floor((t.lon + dx) / TOWN_CELL);
    const y0 = Math.floor((t.lat - dy) / TOWN_CELL), y1 = Math.floor((t.lat + dy) / TOWN_CELL);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = x + ',' + y;
      let cell = towns.get(k);
      if (!cell) towns.set(k, (cell = []));
      cell.push(i);
    }
  });
  // SIM-020: each town once, in the cell that holds it, for "towns within a distance" lookups.
  const at = new Map<string, number[]>();
  region.places.forEach((t, i) => {
    const k = Math.floor(t.lon / TOWN_CELL) + ',' + Math.floor(t.lat / TOWN_CELL);
    let cell = at.get(k);
    if (!cell) at.set(k, (cell = []));
    cell.push(i);
  });
  ix = { byId: new Map(region.places.map((p) => [p.id, p])), grid, towns, at };
  cache.set(region, ix);
  return ix;
}

/** WEB-008, SIM-003: the reuse weight of the best existing railway within 3 km of a point, 0 if none. */
/** SIM-003, SIM-041: reuse weight of the best railway within `within` km of a point (default: the region's corridor distance). */
export function corridorWeight(p: Pt, region: Region, within = region.corridorKm ?? CORRIDOR.km): number {
  const cell = index(region).grid.get(Math.floor(p.lon / CELL) + ',' + Math.floor(p.lat / CELL));
  let w = 0;
  if (cell) for (const [a, b, cw] of cell) if (cw > w && segDist(p, a, b) < within) w = cw;
  return w;
}

export function place(region: Region, id: string | undefined): Place | undefined {
  return id === undefined ? undefined : index(region).byId.get(id);
}

// ---------- SIM-012 Population ----------

function kernelRadius(t: Place): number { return 1.5 + Math.sqrt(t.pop) / 160; }

/** SIM-012 urban kernel, over the towns within reach found through the town grid (SIM-020). */
export function urbanPop(p: Pt, region: Region): number {
  const cell = index(region).towns.get(Math.floor(p.lon / TOWN_CELL) + ',' + Math.floor(p.lat / TOWN_CELL));
  let s = 0;
  if (cell) for (const i of cell) {
    const t = region.places[i], r = kernelRadius(t), d = km(p, t);
    if (d > KERNEL_REACH * r) continue; // SIM-020
    s += t.pop * (1 + t.vis) * Math.exp(-d / r);
  }
  return s;
}

/** SIM-020: the towns within `reach` km of a point, in region order. */
function townsNear(p: Pt, reach: number, region: Region): Place[] {
  const at = index(region).at, dy = reach / KY, dx = reach / Math.max(1, kx(Math.min(89, Math.abs(p.lat) + dy)));
  const x0 = Math.floor((p.lon - dx) / TOWN_CELL), x1 = Math.floor((p.lon + dx) / TOWN_CELL);
  const y0 = Math.floor((p.lat - dy) / TOWN_CELL), y1 = Math.floor((p.lat + dy) / TOWN_CELL);
  const hits: number[] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const cell = at.get(x + ',' + y);
    if (cell) for (const i of cell) if (km(p, region.places[i]) <= reach) hits.push(i);
  }
  return hits.sort((a, b) => a - b).map((i) => region.places[i]);
}

/** SIM-020: per-scorecard cache of free-stop population and elevation, keyed by exact position. */
export interface StationCache { pop: Map<string, number>; el: Map<string, number> }
export const stationCache = (): StationCache => ({ pop: new Map(), el: new Map() });
const posKey = (s: Pt) => s.lon + ',' + s.lat;

export function stationPop(s: Station, region: Region, cache?: StationCache): number {
  const t = place(region, s.id);
  if (t) return t.pop * (1 + t.vis);
  const k = posKey(s), hit = cache?.pop.get(k);
  if (hit !== undefined) return hit;
  const v = Math.min(urbanPop(s, region), 60000);
  cache?.pop.set(k, v);
  return v;
}

// ---------- SIM-034 Shared catchments ----------

/**
 * SIM-034: how a place's people are split between the stations near it, by access time.
 * Placeholders, not calibrated against station choice studies (SIM-017).
 */
export const ACCESS = {
  /** Road or path distance per straight km to a station. */
  detour: 1.3,
  /** Average door-to-platform speed, km/h. */
  kmh: 30,
  /** Minutes of extra access time that cut a station's pull by a factor of e. */
  tau: 5,
  /** SIM-036: riders may go on to board at, or leave from, another station up to this many straight km away. */
  linkKm: 2,
};

/** SIM-038: commuting into places that import workers. Placeholders, not calibrated (SIM-017). */
export const COMMUTE = {
  /** Without a list of home places, commuters live within this many straight km of where they work, at least 6 km away. */
  km: 80,
  /** Share of those workers who travel on a given day (shifts, part-time, days off). */
  day: 0.8,
};

/**
 * SIM-038: one-way commuter trips a day from each home place to each place that imports workers, by place index.
 * Workers are spread over the home places in proportion to pop / max(d, 5)^1.4. Sorted by place index (SIM-016).
 */
const flowCache = new WeakMap<Region, { job: number; home: number; trips: number }[]>();
export function commuterFlows(region: Region): { job: number; home: number; trips: number }[] {
  const hit = flowCache.get(region);
  if (hit) return hit;
  const out: { job: number; home: number; trips: number }[] = [], ix = new Map(region.places.map((p, i) => [p, i]));
  const byName = new Map<string, number>();
  region.places.forEach((p, i) => { if (!byName.has(p.n)) byName.set(p.n, i); }); // places are sorted by population, so the largest wins
  region.places.forEach((J, j) => {
    if (!(J.jobsIn! > 0)) return;
    const homes = J.jobsFrom
      ? J.jobsFrom.map((n) => byName.get(n)).filter((h): h is number => h !== undefined && h !== j)
      : townsNear(J, COMMUTE.km, region).filter((t) => km(J, t) >= 6).map((t) => ix.get(t)!);
    const w = homes.map((h) => region.places[h].pop / Math.pow(Math.max(km(J, region.places[h]), 5), 1.4));
    const z = w.reduce((a, b) => a + b, 0);
    if (z > 0) homes.forEach((h, k) => out.push({ job: j, home: h, trips: (COMMUTE.day * J.jobsIn! * w[k]) / z }));
  });
  flowCache.set(region, out);
  return out;
}

/** SIM-034: minutes to reach a station `d` straight km away. */
export const accessMinutes = (d: number): number => (d * ACCESS.detour) / ACCESS.kmh * 60;

/** SIM-034: what a station draws from its catchment. pop: people (for display and tram riders); mass: Σ share × P^0.75 (SIM-011); f: CAL-003 factors per day type. */
export interface StationCatchment {
  pop: number; mass: number; f?: number[];
  /** SIM-039: minutes to park a car, weighted by mass like f. */
  park?: number;
}

/**
 * SIM-034: share every place between the given stations, so no person is counted at two stations.
 * A place's coverage is the SIM-012 kernel weight of its best station, e^(−d/r); that coverage is split
 * between the stations within kernel reach in proportion to e^(−access minutes / tau). Keys are SIM-009
 * station keys; sums run in station order, then region order (SIM-016).
 */
export function catchments(
  stations: Map<string, Station>, region: Region, seasons = false,
  /** SIM-038: told each place's share at each station, by place index and station key. */
  sink?: (place: number, key: string, share: number) => void,
): Map<string, StationCatchment> {
  const ix = index(region), keys = [...stations.keys()];
  const reach = new Map<number, { s: number; w: number; a: number }[]>();
  keys.forEach((k, s) => {
    const st = stations.get(k)!, cell = ix.towns.get(Math.floor(st.lon / TOWN_CELL) + ',' + Math.floor(st.lat / TOWN_CELL));
    if (cell) for (const i of cell) {
      const t = region.places[i], r = kernelRadius(t), d = km(st, t);
      if (d > KERNEL_REACH * r) continue; // SIM-020
      let l = reach.get(i);
      if (!l) reach.set(i, (l = []));
      l.push({ s, w: Math.exp(-d / r), a: Math.exp(-accessMinutes(d) / ACCESS.tau) });
    }
  });
  const out = keys.map((): StationCatchment => ({ pop: 0, mass: 0, f: seasons ? DAY_TYPES.map(() => 0) : undefined, park: 0 }));
  for (const i of [...reach.keys()].sort((x, y) => x - y)) {
    const t = region.places[i], P = t.pop * (1 + t.vis), l = reach.get(i)!;
    let cover = 0, pull = 0;
    for (const x of l) { if (x.w > cover) cover = x.w; pull += x.a; }
    const f = seasons ? seasonalFactors(t, region) : null;
    for (const x of l) {
      const share = (cover * x.a) / pull, c = out[x.s], m = share * Math.pow(P, 0.75);
      c.pop += share * P;
      c.mass += m;
      c.park! += m * (t.park ?? 0); // SIM-039: mass-weighted, normalised below
      sink?.(i, keys[x.s], share);
      if (f) f.forEach((v, k) => (c.f![k] += m * v)); // CAL-003: mass-weighted, normalised below
    }
  }
  for (const c of out) {
    if (c.f) c.f = c.f.map((v) => (c.mass > 0 ? v / c.mass : 1));
    c.park = c.mass > 0 ? c.park! / c.mass : 0;
  }
  return new Map(keys.map((k, s) => [k, out[s]]));
}

function elev(p: Station, region: Region, cache?: StationCache): number {
  if (region.elevation) { // SIM-022: station elevation is the ground height at the station
    const key = 'dem:' + posKey(p), hit = cache?.el.get(key);
    if (hit !== undefined) return hit;
    const v = elevationAt(region.elevation, p.lon, p.lat);
    cache?.el.set(key, v);
    return v;
  }
  const t = place(region, p.id);
  if (t) return t.el;
  const key = posKey(p), hit = cache?.el.get(key);
  if (hit !== undefined) return hit;
  const v = elevAt(p, region);
  cache?.el.set(key, v);
  return v;
}

function elevAt(p: Station, region: Region): number {
  let w = 0, s = 0;
  const near = townsNear(p, ELEV_REACH_KM, region);
  for (const q of near.length ? near : region.places) { // SIM-020: towns within 100 km, or every town if none
    const d = km(p, q) + 0.5, k = 1 / (d * d);
    w += k; s += k * q.el;
  }
  return s / w + region.terrain(p.lon, p.lat) * 400;
}

// ---------- SIM-003 to SIM-007 Segments ----------

export type RunKind = 'surface' | 'tunnel' | 'viaduct';
/** SIM-022: a stretch of one kind, as fractions of the path length, with its largest grade. */
export interface Run { kind: RunKind; from: number; to: number; grade: number }
/** SIM-022: track distance (km), ground and track height (m) at each sample. */
export interface Profile { s: number[]; ground: number[]; track: number[] }

export interface Segment {
  d: number; len: number; m: number; ex: number; urb: number; climb: number; grade: number;
  tunnel: number; cost: number; time: number; v: number;
  /** SIM-022 only: viaduct km, runs and profile. */
  viaduct?: number; runs?: Run[]; profile?: Profile;
}

const DEM_STEP_KM = 0.1, DEM_MAX_STEPS = 1000, DEM_SMOOTH = 5, TUNNEL_COVER_M = 30, VIADUCT_HEIGHT_M = 15, VIADUCT_FACTOR = 1.5; // SIM-022, placeholders

/** SIM-022: samples the ground along a path and fits a grade-limited track to it. */
function demTrack(path: Pt[], pieces: number[], d: number, ea: number, eb: number, M: Mode, g: ElevationGrid | ElevationSampler) {
  // SIM-022: G is rise per unit length and heights are in metres, so G·s needs s in metres (G × 1000 per km)
  const n = Math.min(DEM_MAX_STEPS, Math.max(1, Math.ceil(d / DEM_STEP_KM))), L = d * M.curv, ds = L / n, G = M.grade * 1000;
  const ground: number[] = [], s: number[] = [];
  let k = 0, acc = 0;
  for (let i = 0; i <= n; i++) {
    const t = (d * i) / n;
    while (k < pieces.length - 1 && acc + pieces[k] < t) acc += pieces[k++];
    const f = pieces[k] > 0 ? Math.min(1, (t - acc) / pieces[k]) : 0, p0 = path[k], p1 = path[k + 1];
    ground.push(elevationAt(g, p0.lon + (p1.lon - p0.lon) * f, p0.lat + (p1.lat - p0.lat) * f));
    s.push(ds * i);
  }
  const track: number[] = [];
  if (Math.abs(ea - eb) > G * L) {
    for (let i = 0; i <= n; i++) track.push(ea + ((eb - ea) * i) / n);
  } else {
    let sum = 0, lo0 = 0, hi0 = -1; // running sum over the window [i − 5, i + 5], clipped at the ends
    for (let i = 0; i <= n; i++) {
      const a = Math.max(0, i - DEM_SMOOTH), b = Math.min(n, i + DEM_SMOOTH);
      while (hi0 < b) sum += ground[++hi0];
      while (lo0 < a) sum -= ground[lo0++];
      const cnt = b - a + 1;
      const up = Math.min(ea + G * s[i], eb + G * (L - s[i])), lo = Math.max(ea - G * s[i], eb - G * (L - s[i]));
      track.push(Math.max(lo, Math.min(up, sum / cnt)));
    }
    const lim = G * ds;
    for (let i = 1; i <= n; i++) track[i] = Math.max(track[i - 1] - lim, Math.min(track[i - 1] + lim, track[i]));
    for (let i = n - 1; i >= 0; i--) track[i] = Math.max(track[i + 1] - lim, Math.min(track[i + 1] + lim, track[i]));
  }
  let tunnel = 0, viaduct = 0, climb = 0, grade = 0;
  const runs: Run[] = [];
  for (let i = 1; i <= n; i++) {
    const rise = Math.abs(track[i] - track[i - 1]), gr = ds > 0 ? rise / (ds * 1000) : 0;
    const kind: RunKind = ground[i] - track[i] > TUNNEL_COVER_M ? 'tunnel' : track[i] - ground[i] > VIADUCT_HEIGHT_M ? 'viaduct' : 'surface';
    if (kind === 'tunnel') tunnel += ds; else if (kind === 'viaduct') viaduct += ds;
    climb += rise; grade = Math.max(grade, gr);
    const last = runs[runs.length - 1];
    if (last && last.kind === kind) { last.to = i / n; last.grade = Math.max(last.grade, gr); }
    else runs.push({ kind, from: (i - 1) / n, to: i / n, grade: gr });
  }
  return { climb, grade, tunnel, viaduct, runs, profile: { s, ground, track } };
}

export function seg(a: Station, b: Station, mode: ModeId, region: Region, cache?: StationCache, row: RightOfWay = 'auto'): Segment {
  const M = MODES[mode], N = 14;
  if (mode === 'cable') { // SIM-043: a straight rope between stations, measured along the slope, with no terrain, tunnels or viaducts
    const d = km(a, b), rise = Math.abs(elev(a, region, cache) - elev(b, region, cache)), len = Math.sqrt(d * d + (rise / 1000) ** 2);
    return { d, len, m: 0, ex: 0, urb: 0, climb: rise, grade: rise / (d * 1000 || 1), tunnel: 0, viaduct: 0, cost: len * M.newC, time: (len / M.vmax) * 60 + M.stop + M.dwell, v: M.vmax };
  }
  // SIM-021: the path runs through a's bend points; with none it is the straight segment of SIM-003.
  const path: Pt[] = [a, ...(a.via ?? []).map(([lon, lat]) => ({ lon, lat })), b];
  const pieces = path.slice(1).map((q, k) => km(path[k], q)), d = pieces.reduce((s, x) => s + x, 0);
  let m = 0, mmax = 0, ex = 0, urb = 0;
  const reach = row === 'rail' ? CORRIDOR.declaredKm : region.corridorKm ?? CORRIDOR.km; // SIM-041
  for (let k = 0; k < pieces.length; k++) {
    const p0 = path[k], p1 = path[k + 1], w = pieces.length === 1 ? 1 : d > 0 ? pieces[k] / d : 1 / pieces.length;
    for (let i = 0; i <= N; i++) {
      const f = i / N, p = { lon: p0.lon + (p1.lon - p0.lon) * f, lat: p0.lat + (p1.lat - p0.lat) * f };
      const t = region.terrain(p.lon, p.lat);
      m += (w * t) / (N + 1);
      mmax = Math.max(mmax, t);
      if (row === 'auto' || row === 'rail') ex += w * corridorWeight(p, region, reach); // SIM-041: none for `new` and `road`
      if (urbanPop(p, region) > 150000) urb += w;
    }
  }
  ex /= N + 1; urb /= N + 1;
  if (isUrban(mode) || mode === 'bus') ex = 0; // SIM-003, SIM-037, SIM-040
  const ea = elev(a, region, cache), eb = elev(b, region, cache), len = d * M.curv;
  const newC = row === 'road' && !isUrban(mode) ? M.newC * CORRIDOR.roadFactor : M.newC; // SIM-041
  const base = len * ((1 - ex) * newC + ex * M.upgC) * (1 + 1.4 * m) * (1 + 0.6 * urb);
  // SIM-007; SIM-037: a bus runs at highway speed outside cities, so its speed is the harmonic mean over the two shares
  const v = mode === 'hsr' ? M.vmax * (1 - 0.5 * m) : mode === 'reg' ? M.vmax * (1 - 0.35 * m) : M.vroad ? 1 / (urb / M.vmax + (1 - urb) / M.vroad) : M.vmax;
  const time = (len / v) * 60 + M.stop + M.dwell;
  if (region.elevation) { // SIM-022: grades, tunnels and viaducts from the elevation grid
    const t = demTrack(path, pieces, d, ea, eb, M, region.elevation);
    const cost = base + t.tunnel * M.newC * 3 + t.viaduct * M.newC * VIADUCT_FACTOR;
    return { d, len, m, ex, urb, climb: t.climb, grade: t.grade, tunnel: t.tunnel, cost, time, v, viaduct: t.viaduct, runs: t.runs, profile: t.profile };
  }
  const ridge = Math.max(0, mmax - 0.35) * 900;
  const climb = Math.abs(ea - eb) + ridge, grade = climb / (len * 1000 || 1);
  const tunnel = grade > M.grade ? Math.min(len * 0.9, len * (1 - M.grade / grade) * 0.7) : 0;
  const cost = base + tunnel * M.newC * 3;
  return { d, len, m, ex, urb, climb, grade, tunnel, cost, time, v };
}

// ---------- SIM-008 Lines ----------

export interface LineResult {
  segs: Segment[]; len: number; time: number; tunnel: number; rt: number; fleet: number;
  civil: number; stations: number; trains: number; capex: number; opex: number; tkm: number;
}

/** SIM-033: trains pass station i without stopping. The first and last stations are always stops. */
export const passes = (L: Line, i: number): boolean => !!L.st[i]?.pass && i > 0 && i < L.st.length - 1;

export function analyzeLine(L: Line, region: Region, cache?: StationCache): LineResult {
  const M = MODES[L.mode], segs: Segment[] = [];
  for (let i = 0; i < L.st.length - 1; i++) {
    const g = seg(L.st[i], L.st[i + 1], L.mode, region, cache, L.row), t = L.base?.t?.[i];
    if (L.base) g.cost = 0; // SVC-008: existing track costs nothing
    if (t !== undefined && Number.isFinite(t) && t > 0) g.time = t; // SVC-008: scheduled time replaces SIM-007
    else if (passes(L, i + 1)) g.time -= M.stop + M.dwell; // SIM-033: no stop at a station trains pass
    segs.push(g);
  }
  const len = segs.reduce((s, x) => s + x.len, 0), time = segs.reduce((s, x) => s + x.time, 0);
  const tunnel = segs.reduce((s, x) => s + x.tunnel, 0);
  const rt = 2 * time + 12, fleet = L.st.length > 1 ? Math.ceil((rt / L.hw) * 1.1) : 0;
  const civil = segs.reduce((s, x) => s + x.cost, 0), stations = L.base ? 0 : L.st.filter((_, i) => !passes(L, i)).length * M.st; // SIM-033: passed stations cost nothing
  // SVC-008: an existing line pays only for trains beyond those its current timetable needs.
  const baseFleet = L.base && L.st.length > 1 ? Math.ceil((rt / L.base.hw) * 1.1) : 0;
  const trains = Math.max(0, fleet - baseFleet) * M.train;
  const tkm = 2 * len * ((L.hours * 60) / L.hw) * 365, opex = (tkm * M.tkm) / 1e6;
  return { segs, len, time, tunnel, rt, fleet, civil, stations, trains, capex: civil + stations + trains, opex, tkm };
}

// ---------- SIM-009 to SIM-015 Network ----------

export const skey = (s: Station): string => s.id || s.lon.toFixed(3) + ',' + s.lat.toFixed(3);

export interface Pair { a: Station; b: Station; T: number; tRail: number; tCar: number; share: number }
export interface NetworkResult {
  A: LineResult[]; lineRiders: number[]; total: number; capex: number; opex: number; revY: number;
  recovery: number; co2: number; perTrip: number; pairs: Pair[];
  /** CAL-004: riders per day type, and the busiest one. Without seasons, one 340-day "average" type. */
  days: { id: string; n: string; days: number; riders: number }[];
  peak: { id: string; n: string; riders: number };
  /** SIM-034: what each boarding station draws, by SIM-009 key. Empty with catchments 'each'. */
  catch: Map<string, StationCatchment>;
  /** SIM-035: stations joined by position, from their own SIM-009 key to the key of the station they joined. */
  joins: Map<string, string>;
}

/** Minimal binary heap of graph node numbers for Dijkstra, in typed arrays. Ties pop in insertion order, so results are deterministic (SIM-016). */
class Heap {
  private v = new Int32Array(64);
  private d = new Float64Array(64);
  private s = new Float64Array(64);
  private n = 0;
  private seq = 0;
  /** The distance of the node the last pop returned. */
  top = 0;
  get size() { return this.n; }
  clear() { this.n = 0; this.seq = 0; }
  private less(i: number, j: number) { return this.d[i] < this.d[j] || (this.d[i] === this.d[j] && this.s[i] < this.s[j]); }
  private swap(i: number, j: number) {
    const v = this.v[i], d = this.d[i], s = this.s[i];
    this.v[i] = this.v[j]; this.d[i] = this.d[j]; this.s[i] = this.s[j];
    this.v[j] = v; this.d[j] = d; this.s[j] = s;
  }
  push(node: number, dist: number) {
    if (this.n === this.v.length) {
      const v = new Int32Array(this.n * 2), d = new Float64Array(this.n * 2), s = new Float64Array(this.n * 2);
      v.set(this.v); d.set(this.d); s.set(this.s); this.v = v; this.d = d; this.s = s;
    }
    let i = this.n++;
    this.v[i] = node; this.d[i] = dist; this.s[i] = this.seq++;
    while (i > 0) { const p = (i - 1) >> 1; if (!this.less(i, p)) break; this.swap(i, p); i = p; }
  }
  pop(): number {
    const node = this.v[0];
    this.top = this.d[0];
    const last = --this.n;
    if (last > 0) {
      this.v[0] = this.v[last]; this.d[0] = this.d[last]; this.s[0] = this.s[last];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < last && this.less(l, m)) m = l;
        if (r < last && this.less(r, m)) m = r;
        if (m === i) break;
        this.swap(i, m); i = m;
      }
    }
    return node;
  }
}

/** SIM-009: the lines a shortest path to a node rides, from the Dijkstra predecessors (−1 at the start). */
function pathLines(prev: Int32Array, lineOf: Int32Array, out: number): number[] {
  const used = new Set<number>();
  let u = out;
  while (prev[u] !== -1) { if (lineOf[u] >= 0) used.add(lineOf[u]); u = prev[u]; }
  return [...used];
}

/** SIM-035: how far a station without an id may be from a station with one to be joined to it (km). Placeholder. */
export const JOIN_KM = 0.025;
const JOIN_CELL = 0.001;

/** SIM-035: a function giving each station the station it is joined to: itself, or a copy holding the id of the nearest id'd station within JOIN_KM. */
export function stationJoiner(lines: Line[]): (s: Station) => Station {
  const grid = new Map<string, Station[]>(), seen = new Map<Station, number>();
  for (const L of lines) for (const s of L.st) if (s.id) {
    seen.set(s, seen.size); // SIM-016: ties go to the station met first
    const k = Math.floor(s.lon / JOIN_CELL) + ',' + Math.floor(s.lat / JOIN_CELL);
    let c = grid.get(k); if (!c) grid.set(k, (c = [])); c.push(s);
  }
  const memo = new Map<Station, Station>();
  return (s) => {
    if (s.id || !grid.size) return s;
    let hit = memo.get(s);
    if (hit) return hit;
    const x = Math.floor(s.lon / JOIN_CELL), y = Math.floor(s.lat / JOIN_CELL); // a cell is ≥ 85 m, so the 3 × 3 block covers 25 m
    let best: Station | undefined, bd = JOIN_KM, bi = Infinity;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const t of grid.get((x + dx) + ',' + (y + dy)) ?? []) {
      const d = km(s, t), i = seen.get(t)!;
      if (d < bd || (d === bd && i < bi)) { bd = d; best = t; bi = i; } // ties: first in line order
    }
    hit = best ? { ...s, id: best.id } : s;
    memo.set(s, hit);
    return hit;
  };
}

export function network(lines0: Line[], opt: NetworkOptions, region: Region): NetworkResult {
  const join = stationJoiner(lines0); // SIM-035: copies, so the proposal itself never changes
  const lines = lines0.map((L) => (L.st.some((s) => join(s) !== s) ? { ...L, st: L.st.map(join) } : L));
  const joins = new Map<string, string>();
  for (const L of lines0) for (const s of L.st) { const j = join(s); if (j !== s && !joins.has(skey(s))) joins.set(skey(s), skey(j)); }
  const cache = stationCache(); // SIM-020
  const A = lines.map((l) => analyzeLine(l, region, cache));
  // SIM-009: expanded graph. "in:k" is the platform before boarding, "k|li" is on line li, "out:k" after alighting.
  // The nodes are numbered as they are first met, and each keeps its edges in the order they were added.
  const nodes = new Set<string>(), info = new Map<string, Station>(), ids = new Map<string, number>(), names: string[] = [], adj: number[][] = [];
  const id = (u: string) => { let i = ids.get(u); if (i === undefined) { ids.set(u, (i = names.length)); names.push(u); adj.push([]); } return i; };
  const add = (u: string, v: string, w: number) => { const a = adj[id(u)]; a.push(id(v), w); };
  lines.forEach((L, li) => {
    if (L.st.length < 2) return;
    L.st.forEach((s, i) => {
      const k = skey(s), n = k + '|' + li;
      if (!passes(L, i)) { // SIM-033: riders cannot board or leave where trains pass
        info.set(k, s);
        add('in:' + k, n, L.hw / 2);
        add(n, 'out:' + k, 0);
        nodes.add(k);
      }
      if (i > 0) {
        const w = A[li].segs[i - 1].time, p = skey(L.st[i - 1]) + '|' + li;
        add(p, n, w); add(n, p, w);
      }
    });
  });
  for (const k of nodes) add('out:' + k, 'in:' + k, 5); // transfer penalty
  // SIM-036: riders drawn to one station may board at, or leave from, another nearby one, at the access time between them
  if (opt.catchments !== 'each') {
    const ks = [...nodes], dLat = ACCESS.linkKm / KY;
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const p = info.get(ks[i])!, q = info.get(ks[j])!;
      if (Math.abs(p.lat - q.lat) > dLat) continue;
      const d = km(p, q);
      if (d > ACCESS.linkKm) continue;
      const t = accessMinutes(d);
      add('in:' + ks[i], 'in:' + ks[j], t); add('in:' + ks[j], 'in:' + ks[i], t);
      add('out:' + ks[i], 'out:' + ks[j], t); add('out:' + ks[j], 'out:' + ks[i], t);
    }
  }
  // Flatten the edges into typed arrays for the searches below
  const N = names.length, off = new Int32Array(N + 1), lineOf = new Int32Array(N);
  for (let u = 0; u < N; u++) { off[u + 1] = off[u] + adj[u].length / 2; const p = names[u].split('|'); lineOf[u] = p.length > 1 ? +p[1] : -1; }
  const to = new Int32Array(off[N]), wt = new Float64Array(off[N]);
  for (let u = 0; u < N; u++) for (let e = 0, a = adj[u]; e < a.length; e += 2) { to[off[u] + e / 2] = a[e]; wt[off[u] + e / 2] = a[e + 1]; }
  const keys = [...nodes], lineRiders = lines.map(() => 0), pairs: Pair[] = [];
  // SIM-034: share each place between the stations riders can board, so extra stops only add the people they newly serve
  const shared = opt.catchments !== 'each';
  const flows = commuterFlows(region), at = new Map<number, [string, number][]>(); // SIM-038: each place's share at each station
  const C = shared ? catchments(info, region, !!opt.seasons, flows.length ? (i, k, f) => { let l = at.get(i); if (!l) at.set(i, (l = [])); l.push([k, f]); } : undefined) : new Map<string, StationCatchment>();
  if (!shared && flows.length) for (const k of nodes) { const t = place(region, info.get(k)!.id); if (t) { const i = region.places.indexOf(t); if (!at.has(i)) at.set(i, []); at.get(i)!.push([k, 1]); } }
  const mass = (k: string, s: Station) => (shared ? C.get(k)!.mass : Math.pow(stationPop(s, region, cache), 0.75));
  const park = (k: string, s: Station) => (shared ? C.get(k)!.park! : place(region, s.id)?.park ?? 0); // SIM-039
  // SIM-038: commuter trips between each pair of stations, from the place flows and each place's share at each station
  const comms = new Map<string, number>();
  for (const F of flows) for (const [ka, fa] of at.get(F.job) ?? []) for (const [kb, fb] of at.get(F.home) ?? []) {
    if (ka === kb) continue;
    const pk = ka < kb ? ka + '>' + kb : kb + '>' + ka;
    comms.set(pk, (comms.get(pk) ?? 0) + F.trips * fa * fb);
  }
  // CAL-004: day types. Without seasons there is one 340-day average day, exactly as SIM-014.
  const types = opt.seasons ? DAY_TYPES : [{ id: 'average', n: 'Average day', days: 340, ski: !!opt.ski }];
  const allDays = types.reduce((s, d) => s + d.days, 0), w = types.map((d) => d.days / allDays);
  const dayRiders = types.map(() => 0), factors = new Map<string, number[]>();
  const fac = (s: Station): number[] => {
    if (shared) return C.get(skey(s))!.f!; // SIM-034: blended from the places the station draws on
    const k = s.id ?? '';
    let f = factors.get(k);
    if (!f) factors.set(k, (f = seasonalFactors(place(region, s.id), region)));
    return f;
  };
  let total = 0, rev = 0, carKm = 0;
  // CAL-004: SIM-011 ridership for each day type, × √(fa × fb), with ski traffic on ski days.
  // Kept out of the pair loop so the average-day path stays as fast as before (WEB-013).
  const seasonal = (sa: Station, sb: Station, out: number, d: number, dCar: number, tRail: number, tCarN: number, tCarS: number, base: number, comm: number, fa: number[], fb: number[]) => {
    let used: number[] | null = null, hsr = false, Tavg = 0;
    for (let k = 0; k < types.length; k++) {
      const share = 0.5 / (1 + Math.exp((tRail - (types[k].ski ? tCarS : tCarN)) / 25));
      const T = (base * Math.sqrt(fa[k] * fb[k]) + comm) * share; // SIM-038: commuters are the same every day type
      if (T < 1) continue;
      if (!used) {
        used = pathLines(prev, lineOf, out);
        if (!used.length) break; // SIM-036
        if (d < 15 && used.every((i) => isUrban(lines[i].mode))) break; // SIM-037
        hsr = used.some((i) => lines[i].mode === 'hsr');
      }
      const R = w[k] * 2 * T;
      for (const i of used) lineRiders[i] += R;
      total += R;
      dayRiders[k] += 2 * T;
      rev += R * (2.5 + 0.12 * d) * (hsr ? 1.5 : 1); // SIM-014
      carKm += R * dCar * 0.6;
      Tavg += R;
    }
    if (Tavg > 0) pairs.push({ a: sa, b: sb, T: Tavg, tRail, tCar: tCarN, share: 0.5 / (1 + Math.exp((tRail - tCarN) / 25)) });
  };
  const inId = keys.map((k) => ids.get('in:' + k)!), outId = keys.map((k) => ids.get('out:' + k)!);
  const dist = new Float64Array(N), prev = new Int32Array(N), done = new Uint8Array(N), q = new Heap();
  // SIM-042: for each source, the pairs that can carry riders, with their SIM-010 car times
  type Cand = { bi: number; sb: Station; d: number; base: number; comm: number; fb: number[] | null; dCar: number; tCarN: number; tCarS: number };
  const cand: Cand[] = [];
  keys.forEach((a, ai) => {
    const sa = info.get(a)!, fa = opt.seasons ? fac(sa) : null;
    cand.length = 0;
    let limit = -1;
    keys.forEach((b, bi) => {
      if (b <= a) return;
      const sb = info.get(b)!, d = km(sa, sb);
      if (d < 6) return;
      const base = (0.012 * mass(a, sa) * mass(b, sb)) / Math.pow(Math.max(d, 5), 1.4); // SIM-011, SIM-034
      const comm = comms.size ? comms.get(a + '>' + b) ?? 0 : 0; // SIM-038 (keys are a < b here)
      // SIM-011: the mode share is below one half, so a pair whose trips at one half stay under 1 has none on any day type.
      // Skipping it before the car time changes no result and saves most of the work on a large network.
      const fb = opt.seasons ? fac(sb) : null;
      let top = base + comm;
      if (fa && fb) { top = 0; for (let k = 0; k < types.length; k++) top = Math.max(top, base * Math.sqrt(fa[k] * fb[k]) + comm); }
      if (top * 0.5 < 1) return;
      // SIM-010 car time
      let m = 0;
      for (let i = 0; i <= 8; i++) { const f = i / 8; m += region.terrain(sa.lon + (sb.lon - sa.lon) * f, sa.lat + (sb.lat - sa.lat) * f) / 9; }
      const dCar = d * (1.2 + 0.3 * m), vCar = 100 - 35 * m;
      const drive = (dCar / vCar) * 60 + 10, pk = Math.max(park(a, sa), park(b, sb)); // SIM-039
      const tCarN = drive + pk, tCarS = (m > 0.15 ? drive * 1.35 : drive) + pk;
      // SIM-042: trips reach 1 only while 0.5 × top / (1 + e^((rail + 8 − car) / 25)) ≥ 1, so no rail time past
      // car − 8 + 25 ln(top / 2 − 1) can count; the slower car time covers every day type. A minute of margin absorbs rounding.
      limit = Math.max(limit, Math.max(tCarN, tCarS) - 8 + 25 * Math.log(top / 2 - 1) + 1);
      cand.push({ bi, sb, d, base, comm, fb, dCar, tCarN, tCarS });
    });
    if (!cand.length) return;
    dist.fill(1e9); prev.fill(-1); done.fill(0); q.clear();
    dist[inId[ai]] = 0; q.push(inId[ai], 0);
    while (q.size) {
      const u = q.pop(), du = q.top;
      if (du > limit) break; // SIM-042: no station still to come is near enough for a pair to carry riders
      if (done[u]) continue;
      done[u] = 1;
      for (let e = off[u], end = off[u + 1]; e < end; e++) {
        const v = to[e], nd = du + wt[e];
        if (nd < dist[v]) { dist[v] = nd; prev[v] = u; q.push(v, nd); }
      }
    }
    for (const { bi, sb, d, base, comm, fb, dCar, tCarN, tCarS } of cand) {
      if (!done[outId[bi]]) continue; // not reached, or past the limit
      const tr = dist[outId[bi]];
      const tRail = tr + 8;
      if (!fa || !fb) {
        // SIM-011 ridership on the one average day, kept as lean as before seasons existed (WEB-013)
        const tCar = opt.ski ? tCarS : tCarN, share = 0.5 / (1 + Math.exp((tRail - tCar) / 25));
        const T = (base + comm) * share;
        if (T < 1) continue;
        const used = pathLines(prev, lineOf, outId[bi]);
        if (!used.length) continue; // SIM-036: a trip made only by getting to another station rides no line
        if (d < 15 && used.every((i) => isUrban(lines[i].mode))) continue; // SIM-037
        const hsr = used.some((i) => lines[i].mode === 'hsr');
        for (const i of used) lineRiders[i] += 2 * T;
        total += 2 * T;
        dayRiders[0] += 2 * T;
        rev += 2 * T * (2.5 + 0.12 * d) * (hsr ? 1.5 : 1); // SIM-014
        carKm += 2 * T * dCar * 0.6;
        pairs.push({ a: sa, b: sb, T: 2 * T, tRail, tCar, share });
        continue;
      }
      seasonal(sa, sb, outId[bi], d, dCar, tRail, tCarN, tCarS, base, comm, fa, fb);
    }
  });
  // SIM-013 tram local riders (the same on every day type). SIM-034: tram stops share their people with each other.
  const tramStops = new Map<string, Station>();
  if (shared) lines.forEach((L) => { if (isUrban(L.mode) && L.st.length > 1) L.st.forEach((s, i) => { if (!passes(L, i)) tramStops.set(skey(s), s); }); });
  const CT = shared ? catchments(tramStops, region) : null;
  lines.forEach((L, li) => {
    if (!isUrban(L.mode) || L.st.length < 2) return; // SIM-037: BRT lines add local riders too
    const f = Math.sqrt(10 / L.hw) * Math.min(1, L.hours / 18) * (MODES[L.mode].local ?? 1);
    let r = 0;
    L.st.forEach((s, i) => { if (passes(L, i)) return; r += 900 * Math.pow(Math.min(4, (CT ? CT.get(skey(s))!.pop : urbanPop(s, region)) / 100000), 0.7) * f; });
    lineRiders[li] += r; total += r; rev += r * 2.5; carKm += r * 4 * 0.4;
    dayRiders.forEach((_, k) => (dayRiders[k] += r));
  });
  // SIM-015 scorecard. Daily figures are day-weighted averages, so × 340 gives the CAL-004 annual sum.
  const capex = A.reduce((s, x) => s + x.capex, 0), opex = A.reduce((s, x) => s + x.opex, 0), revY = (rev * 340) / 1e6;
  const life = ((capex + 30 * (opex - revY)) / (Math.max(total, 1) * 340 * 30)) * 1e6;
  const days = types.map((d, k) => ({ id: d.id, n: d.n, days: d.days, riders: dayRiders[k] }));
  const peak = days.reduce((x, y) => (y.riders > x.riders ? y : x));
  return {
    A, lineRiders, total, capex, opex, revY, recovery: opex ? revY / opex : 0, co2: (carKm * 340 * 0.17) / 1000, perTrip: life, pairs,
    days, peak: { id: peak.id, n: peak.n, riders: peak.riders }, catch: C, joins,
  };
}

/** SIM-015: letter grade from lifetime cost per trip (USD). */
export function grade(perTrip: number): string {
  return perTrip < 8 ? 'A' : perTrip < 15 ? 'B' : perTrip < 30 ? 'C' : perTrip < 60 ? 'D' : 'F';
}

// ---------- SHR-001 to SHR-003 Proposals ----------

function toB64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

export function encodeProposal(p: unknown): string { return toB64(JSON.stringify(p)); }
export function decodeProposal(s: string): unknown { return JSON.parse(fromB64(String(s).trim())); }

/** SHR-003, SIM-021: at most 20 bend points, each a finite in-range [lon, lat]. */
function sanitizeVia(v: unknown): LngLat[] {
  if (!Array.isArray(v)) return [];
  return v.filter((q) => Array.isArray(q) && Number.isFinite(+q[0]) && Number.isFinite(+q[1]) && Math.abs(+q[0]) <= 180 && Math.abs(+q[1]) <= 90)
    .slice(0, 20).map((q) => [+q[0], +q[1]] as LngLat);
}

/** SHR-003: validate and limit a proposal from someone else. Town ids are kept only if the region knows them. */
export function sanitizeProposal(input: unknown, region?: Region): Proposal {
  const p = input as Record<string, any> | null;
  if (!p || !Array.isArray(p.lines)) throw new Error('Not a proposal');
  const str = (v: unknown, d: string, n: number) => String(v == null || v === '' ? d : v).slice(0, n);
  return {
    name: str(p.name, 'Imported', 80),
    author: str(p.author, '', 40),
    lines: p.lines.slice(0, 50)
      .filter((l: any) => l && DRAWABLE.includes(l.mode) && Array.isArray(l.st)) // SIM-040: no bus lines in a proposal
      .map((l: any) => ({
        name: str(l.name, 'Line', 60),
        mode: l.mode as ModeId,
        hw: Math.min(240, Math.max(2, +l.hw || 30)),
        hours: Math.min(24, Math.max(1, +l.hours || 18)), // SVC-008: no `base` survives import
        color: typeof l.color === 'string' && /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : '',
        ...(['rail', 'new', 'road'].includes(l.row) ? { row: l.row as RightOfWay } : {}), // SIM-041
        st: l.st.slice(0, 100)
          .filter((s: any) => s && Number.isFinite(+s.lon) && Number.isFinite(+s.lat) && Math.abs(+s.lat) <= 90 && Math.abs(+s.lon) <= 180)
          .map((s: any) => {
            const st: Station = { id: region && place(region, s.id) ? String(s.id) : undefined, name: str(s.name, 'Stop', 60), lon: +s.lon, lat: +s.lat };
            const via = sanitizeVia(s.via);
            if (via.length) st.via = via;
            if (s.pass === true) st.pass = true; // SIM-033
            return st;
          }),
      })),
    comments: (Array.isArray(p.comments) ? p.comments : []).slice(0, 200)
      .map((c: any) => ({ who: str(c && c.who, '', 40), at: str(c && c.at, 'General', 80), text: str(c && c.text, '', 1000) })),
  };
}

export { COLORADO, RANGES as COLORADO_RANGES } from './regions/colorado.ts';
