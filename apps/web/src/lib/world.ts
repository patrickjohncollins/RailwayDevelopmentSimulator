// Spec 011 One Earth, stage A: the engine tiles and hosted terrain the app loads for the whole Earth. DOM-free, so tests import it.
import type { ElevationSampler, Railway, RailKind } from '@rds/engine';
import type { LoadedRegion, OsmStation } from './region.ts';

/** WLD-003: the zoom of the engine tiles, as `world.json` gives it. */
export const TILE_ZOOM = 8;
/** WLD-005: the zoom of the Mapterhorn tiles read for grades, about 38 m a pixel at the equator. */
export const TERRAIN_ZOOM = 12;
/** WLD-005: coarse terrain tiles that cover a whole line, for stretches beyond the detailed tiles' cap. */
export const COARSE_TERRAIN_ZOOM = 8;
/** WLD-005: at most this many detailed terrain tiles are held, about 0.5 MB each (a placeholder). */
export const MAX_TERRAIN_TILES = 200;
/** WLD-008: how far from a station railways can change a figure: SIM-041's widest corridor distance, plus a margin. */
export const RAIL_REACH_KM = 5;
const MAX_LAT = 85.0511287798066;

/** WLD-003: the Web Mercator tile at zoom z that holds a point, as [x, y]. The same rule as data/scripts/world-rail.mjs. */
export function tileOf(lon: number, lat: number, z = TILE_ZOOM): [number, number] {
  const n = 2 ** z, la = (Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI) / 180;
  const x = Math.floor(((lon + 180) / 360) * n), y = Math.floor(((1 - Math.asinh(Math.tan(la)) / Math.PI) / 2) * n);
  return [Math.min(n - 1, Math.max(0, x)), Math.min(n - 1, Math.max(0, y))];
}

/** The west, south, east and north edges of a tile, in degrees. */
export function tileBounds(x: number, y: number, z: number): [number, number, number, number] {
  const n = 2 ** z, lat = (t: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * t) / n))) * 180) / Math.PI;
  return [(x / n) * 360 - 180, lat(y + 1), ((x + 1) / n) * 360 - 180, lat(y)];
}

/** WLD-008: every tile within `km` of any of the points, as "x/y" keys in a fixed order. */
export function tilesNear(points: { lon: number; lat: number }[], km: number, z = TILE_ZOOM): string[] {
  const keys = new Set<string>();
  for (const p of points) {
    const dLat = km / 111.32, dLon = km / Math.max(1, 111.32 * Math.cos((p.lat * Math.PI) / 180));
    const [x0, y0] = tileOf(p.lon - dLon, p.lat + dLat, z), [x1, y1] = tileOf(p.lon + dLon, p.lat - dLat, z);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) keys.add(`${x}/${y}`);
  }
  return [...keys].sort();
}

/** WLD-008: points along a line's path, one every `stepKm` or closer, so tiles along the whole path are loaded, not only at its stations. */
export function pathPoints(st: { lon: number; lat: number; via?: [number, number][] }[], stepKm = 20): { lon: number; lat: number }[] {
  const path = st.flatMap((s, i) => (i + 1 < st.length ? [s, ...(s.via ?? []).map(([lon, lat]) => ({ lon, lat }))] : [s]));
  if (path.length < 2) return path.map((p) => ({ lon: p.lon, lat: p.lat }));
  const out: { lon: number; lat: number }[] = [];
  for (let k = 0; k + 1 < path.length; k++) {
    const a = path[k], b = path[k + 1];
    const d = Math.hypot((b.lon - a.lon) * 111.32 * Math.cos((a.lat * Math.PI) / 180), (b.lat - a.lat) * 111.32);
    const n = Math.max(1, Math.ceil(d / stepKm));
    for (let j = k ? 1 : 0; j <= n; j++) out.push({ lon: a.lon + ((b.lon - a.lon) * j) / n, lat: a.lat + ((b.lat - a.lat) * j) / n });
  }
  return out;
}

/** WLD-003: one engine tile as the build writes it. */
export interface EngineTile {
  v: number; z: number; x: number; y: number;
  railways: { id: string; n: string; k: RailKind; p: [number, number][] }[];
  stations: OsmStation[];
}

/**
 * WLD-008, SIM-016: joins tiles into one list of railways and stations, in id order and then position, whatever order
 * the tiles arrived in. A piece that two tiles both hold, because its segment crosses their edge, is kept once.
 */
export function joinTiles(tiles: EngineTile[]): { railways: Railway[]; stations: OsmStation[] } {
  const seen = new Set<string>(), pieces: { id: string; r: Railway; key: string }[] = [], st = new Map<string, OsmStation>();
  for (const t of tiles) {
    for (const r of t.railways) {
      const key = r.id + ':' + r.p.map((c) => c.join(',')).join(';');
      if (seen.has(key)) continue;
      seen.add(key);
      pieces.push({ id: r.id, r: { n: r.n, k: r.k, p: r.p }, key });
    }
    for (const s of t.stations) if (s.id && !st.has(s.id)) st.set(s.id, s);
  }
  pieces.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return { railways: pieces.map((x) => x.r), stations: [...st.values()].sort((a, b) => ((a.id ?? '') < (b.id ?? '') ? -1 : 1)) };
}

/** WLD-005: a height from a terrarium pixel, in metres. */
export const terrarium = (r: number, g: number, b: number): number => r * 256 + g + b / 256 - 32768;

/** WLD-005: one decoded terrain tile: heights in whole metres, row by row from the north-west corner. */
export interface TerrainTile { size: number; h: Int16Array }
/** WLD-005: the decoded tiles of one zoom, by "x/y". */
export interface TerrainLevel { z: number; tiles: Map<string, TerrainTile> }

/** WLD-005: decodes a terrarium image's pixels (RGBA, as a canvas gives them) into heights. */
export function decodeTerrarium(rgba: Uint8ClampedArray | Uint8Array, size: number): TerrainTile {
  const h = new Int16Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = Math.round(terrarium(rgba[4 * i], rgba[4 * i + 1], rgba[4 * i + 2]));
  return { size, h };
}

/**
 * WLD-005: reads heights from the decoded Mapterhorn tiles the app holds, interpolating between pixels. Levels are tried
 * in order, so detailed tiles near the line come first and coarse tiles cover the rest. A point in no loaded tile reads
 * `fallback`, so a line can be drawn while its terrain arrives.
 */
export function terrainSampler(levels: TerrainLevel[], fallback = 0): ElevationSampler {
  return {
    at(lon: number, lat: number) {
      const la = (Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI) / 180;
      const u = (lon + 180) / 360, v = (1 - Math.asinh(Math.tan(la)) / Math.PI) / 2;
      for (const { z, tiles } of levels) {
        const n = 2 ** z, fx = u * n, fy = v * n, x = Math.min(n - 1, Math.floor(fx)), y = Math.min(n - 1, Math.floor(fy));
        const t = tiles.get(`${x}/${y}`);
        if (!t) continue;
        const s = t.size, px = Math.min(s - 1.001, Math.max(0, (fx - x) * s - 0.5)), py = Math.min(s - 1.001, Math.max(0, (fy - y) * s - 0.5));
        const x0 = Math.floor(px), y0 = Math.floor(py), tx = px - x0, ty = py - y0, h = t.h, i = y0 * s + x0;
        const a = h[i] + (h[i + 1] - h[i]) * tx, b = h[i + s] + (h[i + s + 1] - h[i + s]) * tx;
        return a + (b - a) * ty;
      }
      return fallback;
    },
  };
}

/**
 * WLD-005: SIM-006's terrain index (0 flat to 1 high mountains) from the ground height alone: 0 below 500 m and 1 from
 * 3,000 m. A placeholder until the build works out local relief, since a high plateau is not mountainous.
 */
export function heightTerrain(sampler: ElevationSampler) {
  return (lon: number, lat: number) => Math.max(0, Math.min(1, (sampler.at(lon, lat) - 500) / 2500));
}

/** WLD-001: the map's starting view, the whole inhabited Earth. */
export const EARTH_BBOX: [number, number, number, number] = [-170, -56, 180, 72];

/** WLD-001, stage A: the engine's input for the whole Earth from the tiles and terrain loaded so far. No places until stage B. */
export function earthRegion(tiles: EngineTile[], terrain: TerrainLevel[], osmDate: string | null): LoadedRegion {
  const { railways, stations } = joinTiles(tiles);
  const elevation = terrainSampler(terrain);
  return {
    id: 'earth', name: 'the Earth', bbox: EARTH_BBOX, osmDate, attribution: '© OpenStreetMap contributors', popSources: {},
    places: [], railways, stations, ranges: [], terrain: heightTerrain(elevation), elevation,
  };
}

/** WLD-016: the box around every station and bend of the lines, with a margin of a tenth of its size, or null with no stations. */
export function proposalBounds(lines: { st: { lon: number; lat: number; via?: [number, number][] }[] }[]): [number, number, number, number] | null {
  const pts = lines.flatMap((l) => l.st.flatMap((s) => [[s.lon, s.lat] as [number, number], ...(s.via ?? [])]));
  if (!pts.length) return null;
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [x, y] of pts) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
  const mx = Math.max(0.01, (e - w) / 10), my = Math.max(0.01, (n - s) / 10);
  return [w - mx, Math.max(-85, s - my), e + mx, Math.min(85, n + my)];
}
