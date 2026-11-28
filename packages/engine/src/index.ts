// Railway Development Simulator engine. Pure, deterministic, no DOM and no dependencies (SIM-016, WEB-009).
// Every formula here is specified in specs/001-simulation-engine/spec.md. All parameters are placeholders (SIM-017).

// ---------- Types ----------

export type ModeId = 'hsr' | 'reg' | 'tram';
export type LngLat = [number, number];

/** A town or city. Population in people, elevation in m, visitor multiplier added to demand (SIM-012). */
export interface Place { id: string; n: string; lon: number; lat: number; pop: number; el: number; vis: number }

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
}

export interface Station { id?: string; name: string; lon: number; lat: number }
export interface Line { name: string; mode: ModeId; hw: number; hours: number; color?: string; st: Station[] }
export interface Comment { who: string; at: string; text: string }
export interface Proposal { name: string; author: string; scen: string; lines: Line[]; comments: Comment[] }
export interface NetworkOptions { ski?: boolean }

export interface Mode {
  n: string; vmax: number; grade: number; newC: number; upgC: number; st: number; train: number;
  tkm: number; stop: number; dwell: number; curv: number; col: string; hw: number;
}

// ---------- SIM-002 Mode parameters ----------

export const MODES: Record<ModeId, Mode> = {
  hsr: { n: 'High speed', vmax: 300, grade: 0.035, newC: 60, upgC: 30, st: 150, train: 40, tkm: 45, stop: 4, dwell: 2, curv: 1.05, col: '#d0103a', hw: 30 },
  reg: { n: 'Regional', vmax: 130, grade: 0.03, newC: 20, upgC: 6, st: 25, train: 12, tkm: 25, stop: 2.5, dwell: 1, curv: 1.12, col: '#1f5fbf', hw: 60 },
  tram: { n: 'Tram', vmax: 50, grade: 0.07, newC: 30, upgC: 30, st: 3, train: 4.5, tkm: 12, stop: 0.6, dwell: 0.4, curv: 1.15, col: '#178a5c', hw: 10 },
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
const CORRIDOR_KM = 3;
const CELL = 0.05; // degrees

interface RegionIndex { byId: Map<string, Place>; grid: Map<string, [LngLat, LngLat, number][]> }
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
  ix = { byId: new Map(region.places.map((p) => [p.id, p])), grid };
  cache.set(region, ix);
  return ix;
}

/** WEB-008, SIM-003: the reuse weight of the best existing railway within 3 km of a point, 0 if none. */
export function corridorWeight(p: Pt, region: Region): number {
  const cell = index(region).grid.get(Math.floor(p.lon / CELL) + ',' + Math.floor(p.lat / CELL));
  let w = 0;
  if (cell) for (const [a, b, cw] of cell) if (cw > w && segDist(p, a, b) < CORRIDOR_KM) w = cw;
  return w;
}

export function place(region: Region, id: string | undefined): Place | undefined {
  return id === undefined ? undefined : index(region).byId.get(id);
}

// ---------- SIM-012 Population ----------

export function urbanPop(p: Pt, region: Region): number {
  let s = 0;
  for (const t of region.places) {
    const r = 1.5 + Math.sqrt(t.pop) / 160;
    s += t.pop * (1 + t.vis) * Math.exp(-km(p, t) / r);
  }
  return s;
}

export function stationPop(s: Station, region: Region): number {
  const t = place(region, s.id);
  if (t) return t.pop * (1 + t.vis);
  return Math.min(urbanPop(s, region), 60000);
}

function elev(p: Station, region: Region): number {
  const t = place(region, p.id);
  if (t) return t.el;
  let w = 0, s = 0;
  for (const q of region.places) {
    const d = km(p, q) + 0.5, k = 1 / (d * d);
    w += k; s += k * q.el;
  }
  return s / w + region.terrain(p.lon, p.lat) * 400;
}

// ---------- SIM-003 to SIM-007 Segments ----------

export interface Segment {
  d: number; len: number; m: number; ex: number; urb: number; climb: number; grade: number;
  tunnel: number; cost: number; time: number; v: number;
}

export function seg(a: Station, b: Station, mode: ModeId, region: Region): Segment {
  const M = MODES[mode], d = km(a, b), N = 14;
  let m = 0, mmax = 0, ex = 0, urb = 0;
  for (let i = 0; i <= N; i++) {
    const f = i / N, p = { lon: a.lon + (b.lon - a.lon) * f, lat: a.lat + (b.lat - a.lat) * f };
    const t = region.terrain(p.lon, p.lat);
    m += t / (N + 1);
    mmax = Math.max(mmax, t);
    ex += corridorWeight(p, region);
    if (urbanPop(p, region) > 150000) urb++;
  }
  ex /= N + 1; urb /= N + 1;
  if (mode === 'tram') ex = 0;
  const ea = elev(a, region), eb = elev(b, region), ridge = Math.max(0, mmax - 0.35) * 900;
  const climb = Math.abs(ea - eb) + ridge, len = d * M.curv, grade = climb / (len * 1000 || 1);
  const tunnel = grade > M.grade ? Math.min(len * 0.9, len * (1 - M.grade / grade) * 0.7) : 0;
  const base = len * ((1 - ex) * M.newC + ex * M.upgC) * (1 + 1.4 * m) * (1 + 0.6 * urb);
  const cost = base + tunnel * M.newC * 3;
  const v = mode === 'hsr' ? M.vmax * (1 - 0.5 * m) : mode === 'reg' ? M.vmax * (1 - 0.35 * m) : M.vmax;
  const time = (len / v) * 60 + M.stop + M.dwell;
  return { d, len, m, ex, urb, climb, grade, tunnel, cost, time, v };
}

// ---------- SIM-008 Lines ----------

export interface LineResult {
  segs: Segment[]; len: number; time: number; tunnel: number; rt: number; fleet: number;
  civil: number; stations: number; trains: number; capex: number; opex: number; tkm: number;
}

export function analyzeLine(L: Line, region: Region): LineResult {
  const M = MODES[L.mode], segs: Segment[] = [];
  for (let i = 0; i < L.st.length - 1; i++) segs.push(seg(L.st[i], L.st[i + 1], L.mode, region));
  const len = segs.reduce((s, x) => s + x.len, 0), time = segs.reduce((s, x) => s + x.time, 0);
  const tunnel = segs.reduce((s, x) => s + x.tunnel, 0);
  const rt = 2 * time + 12, fleet = L.st.length > 1 ? Math.ceil((rt / L.hw) * 1.1) : 0;
  const civil = segs.reduce((s, x) => s + x.cost, 0), stations = L.st.length * M.st, trains = fleet * M.train;
  const tkm = 2 * len * ((L.hours * 60) / L.hw) * 365, opex = (tkm * M.tkm) / 1e6;
  return { segs, len, time, tunnel, rt, fleet, civil, stations, trains, capex: civil + stations + trains, opex, tkm };
}

// ---------- SIM-009 to SIM-015 Network ----------

export const skey = (s: Station): string => s.id || s.lon.toFixed(3) + ',' + s.lat.toFixed(3);

export interface Pair { a: Station; b: Station; T: number; tRail: number; tCar: number; share: number }
export interface NetworkResult {
  A: LineResult[]; lineRiders: number[]; total: number; capex: number; opex: number; revY: number;
  recovery: number; co2: number; perTrip: number; pairs: Pair[];
}

/** Minimal binary heap for Dijkstra. Ties pop in insertion order, so results are deterministic (SIM-016). */
class Heap {
  private h: [string, number, number][] = [];
  private n = 0;
  get size() { return this.h.length; }
  push(k: string, d: number) {
    const h = this.h; h.push([k, d, this.n++]);
    let i = h.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (!less(h[i], h[p])) break; [h[i], h[p]] = [h[p], h[i]]; i = p; }
  }
  pop(): [string, number] {
    const h = this.h, top = h[0], last = h.pop()!;
    if (h.length) {
      h[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < h.length && less(h[l], h[m])) m = l;
        if (r < h.length && less(h[r], h[m])) m = r;
        if (m === i) break;
        [h[i], h[m]] = [h[m], h[i]]; i = m;
      }
    }
    return [top[0], top[1]];
  }
}
const less = (a: [string, number, number], b: [string, number, number]) => a[1] < b[1] || (a[1] === b[1] && a[2] < b[2]);

export function network(lines: Line[], opt: NetworkOptions, region: Region): NetworkResult {
  const A = lines.map((l) => analyzeLine(l, region));
  // SIM-009: expanded graph. "in:k" is the platform before boarding, "k|li" is on line li, "out:k" after alighting.
  const nodes = new Set<string>(), adj = new Map<string, [string, number][]>(), info = new Map<string, Station>();
  const add = (u: string, v: string, w: number) => { let a = adj.get(u); if (!a) adj.set(u, (a = [])); a.push([v, w]); };
  lines.forEach((L, li) => {
    if (L.st.length < 2) return;
    L.st.forEach((s, i) => {
      const k = skey(s), n = k + '|' + li;
      info.set(k, s);
      add('in:' + k, n, L.hw / 2);
      add(n, 'out:' + k, 0);
      nodes.add(k);
      if (i > 0) {
        const w = A[li].segs[i - 1].time, p = skey(L.st[i - 1]) + '|' + li;
        add(p, n, w); add(n, p, w);
      }
    });
  });
  for (const k of nodes) add('out:' + k, 'in:' + k, 5); // transfer penalty
  const keys = [...nodes], lineRiders = lines.map(() => 0), pairs: Pair[] = [];
  let total = 0, rev = 0, carKm = 0;
  for (const a of keys) {
    const dist = new Map<string, number>([['in:' + a, 0]]), prev = new Map<string, string>(), done = new Set<string>();
    const q = new Heap(); q.push('in:' + a, 0);
    while (q.size) {
      const [u, du] = q.pop();
      if (done.has(u)) continue;
      done.add(u);
      for (const [v, w] of adj.get(u) || []) {
        const nd = du + w;
        if (nd < (dist.get(v) ?? 1e9)) { dist.set(v, nd); prev.set(v, u); q.push(v, nd); }
      }
    }
    for (const b of keys) {
      if (b <= a) continue;
      const tr = dist.get('out:' + b);
      if (tr == null) continue;
      const sa = info.get(a)!, sb = info.get(b)!, d = km(sa, sb);
      if (d < 6) continue;
      // SIM-010 car time
      let m = 0;
      for (let i = 0; i <= 8; i++) { const f = i / 8; m += region.terrain(sa.lon + (sb.lon - sa.lon) * f, sa.lat + (sb.lat - sa.lat) * f) / 9; }
      const dCar = d * (1.2 + 0.3 * m), vCar = 100 - 35 * m;
      let tCar = (dCar / vCar) * 60 + 10;
      if (opt.ski && m > 0.15) tCar *= 1.35;
      // SIM-011 ridership
      const tRail = tr + 8, share = 0.5 / (1 + Math.exp((tRail - tCar) / 25));
      const T = (0.012 * Math.pow(stationPop(sa, region), 0.75) * Math.pow(stationPop(sb, region), 0.75)) / Math.pow(Math.max(d, 5), 1.4) * share;
      if (T < 1) continue;
      const used = new Set<number>();
      let u = 'out:' + b;
      while (prev.has(u)) { const p = u.split('|'); if (p.length > 1) used.add(+p[1]); u = prev.get(u)!; }
      const hsr = [...used].some((i) => lines[i].mode === 'hsr');
      if ([...used].every((i) => lines[i].mode === 'tram') && d < 15) continue;
      used.forEach((i) => (lineRiders[i] += 2 * T));
      total += 2 * T;
      rev += 2 * T * (2.5 + 0.12 * d) * (hsr ? 1.5 : 1); // SIM-014
      carKm += 2 * T * dCar * 0.6;
      pairs.push({ a: sa, b: sb, T: 2 * T, tRail, tCar, share });
    }
  }
  // SIM-013 tram local riders
  lines.forEach((L, li) => {
    if (L.mode !== 'tram' || L.st.length < 2) return;
    const f = Math.sqrt(10 / L.hw) * Math.min(1, L.hours / 18);
    let r = 0;
    L.st.forEach((s) => { r += 900 * Math.pow(Math.min(4, urbanPop(s, region) / 100000), 0.7) * f; });
    lineRiders[li] += r; total += r; rev += r * 2.5; carKm += r * 4 * 0.4;
  });
  // SIM-015 scorecard
  const capex = A.reduce((s, x) => s + x.capex, 0), opex = A.reduce((s, x) => s + x.opex, 0), revY = (rev * 340) / 1e6;
  const life = ((capex + 30 * (opex - revY)) / (Math.max(total, 1) * 340 * 30)) * 1e6;
  return { A, lineRiders, total, capex, opex, revY, recovery: opex ? revY / opex : 0, co2: (carKm * 340 * 0.17) / 1000, perTrip: life, pairs };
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

/** SHR-003: validate and limit a proposal from someone else. Town ids are kept only if the region knows them. */
export function sanitizeProposal(input: unknown, region?: Region): Proposal {
  const p = input as Record<string, any> | null;
  if (!p || !Array.isArray(p.lines)) throw new Error('Not a proposal');
  const str = (v: unknown, d: string, n: number) => String(v == null || v === '' ? d : v).slice(0, n);
  return {
    name: str(p.name, 'Imported', 80),
    author: str(p.author, '', 40),
    scen: typeof p.scen === 'string' && /^[a-z0-9]{1,20}$/.test(p.scen) ? p.scen : 'sandbox',
    lines: p.lines.slice(0, 50)
      .filter((l: any) => l && Object.hasOwn(MODES, l.mode) && Array.isArray(l.st))
      .map((l: any) => ({
        name: str(l.name, 'Line', 60),
        mode: l.mode as ModeId,
        hw: Math.min(240, Math.max(2, +l.hw || 30)),
        hours: Math.min(24, Math.max(1, +l.hours || 18)),
        color: typeof l.color === 'string' && /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : '',
        st: l.st.slice(0, 100)
          .filter((s: any) => s && Number.isFinite(+s.lon) && Number.isFinite(+s.lat) && Math.abs(+s.lat) <= 90 && Math.abs(+s.lon) <= 180)
          .map((s: any) => ({ id: region && place(region, s.id) ? String(s.id) : undefined, name: str(s.name, 'Stop', 60), lon: +s.lon, lat: +s.lat })),
      })),
    comments: (Array.isArray(p.comments) ? p.comments : []).slice(0, 200)
      .map((c: any) => ({ who: str(c && c.who, '', 40), at: str(c && c.at, 'General', 80), text: str(c && c.text, '', 1000) })),
  };
}

export { COLORADO, RANGES as COLORADO_RANGES } from './regions/colorado.ts';
