// Terrain helpers for the map (DATA-006, WEB-020, WEB-021). DOM-free, so the tests can import them.
import { DEM_HEADER_BYTES, km, parseElevationGrid, readElevationHeader, type ElevationGrid, type LngLat, type Run, type RunKind, type Segment, type Station } from '@rds/engine';
import { segmentPath } from './bends.ts';

type Pt = { lon: number; lat: number };

/** DATA-006: reads an elevation file, given a zlib inflater (DecompressionStream in the browser, node:zlib in tests). */
export async function decodeElevationFile(file: Uint8Array, inflate: (b: Uint8Array) => Promise<Uint8Array>): Promise<ElevationGrid> {
  const header = readElevationHeader(file);
  return parseElevationGrid(header, await inflate(file.subarray(DEM_HEADER_BYTES)));
}

/** The point at fraction f (0 to 1) of a path's length, with the index of the piece it falls on. */
function pointAt(path: Pt[], cum: number[], f: number): { p: LngLat; k: number } {
  const total = cum[cum.length - 1], t = f * total;
  let k = 0;
  while (k < path.length - 2 && cum[k + 1] < t) k++;
  const len = cum[k + 1] - cum[k], u = len > 0 ? Math.min(1, Math.max(0, (t - cum[k]) / len)) : 0;
  const a = path[k], b = path[k + 1];
  return { p: [a.lon + (b.lon - a.lon) * u, a.lat + (b.lat - a.lat) * u], k };
}

/** WEB-020: cuts a segment's path into the runs of SIM-022, each a list of coordinates. */
export function pathSlices(path: Pt[], runs: Run[]): { kind: RunKind; coords: LngLat[] }[] {
  const cum = [0];
  for (let k = 1; k < path.length; k++) cum.push(cum[k - 1] + km(path[k - 1], path[k]));
  return runs.map((r) => {
    const a = pointAt(path, cum, r.from), b = pointAt(path, cum, r.to), coords: LngLat[] = [a.p];
    for (let k = a.k + 1; k <= b.k; k++) coords.push([path[k].lon, path[k].lat]); // bend points inside the run
    coords.push(b.p);
    return { kind: r.kind, coords };
  });
}

/** WEB-020: every run of every segment of a line, with its path. Empty when SIM-022 does not apply. */
export function lineSlices(st: Station[], segs: Segment[]): { si: number; kind: RunKind; coords: LngLat[] }[] {
  return segs.flatMap((s, si) => (s.runs ? pathSlices(segmentPath(st[si], st[si + 1]), s.runs).map((x) => ({ si, ...x })) : []));
}

export interface LineProfile {
  /** Track distance from the first station (km), ground and track height (m), and the kind of track at each point. */
  x: number[]; ground: number[]; track: number[]; kind: RunKind[];
  stations: { x: number; name: string }[];
  maxGrade: number;
}

/** WEB-021: one profile for a whole line from its segments' SIM-022 profiles, thinned to at most maxPoints points. */
export function lineProfile(st: Station[], segs: Segment[], maxPoints = 600): LineProfile | null {
  if (!segs.length || segs.some((s) => !s.profile || !s.runs)) return null;
  const total = segs.reduce((n, s) => n + s.profile!.s.length, 0), step = Math.max(1, Math.ceil(total / maxPoints));
  const out: LineProfile = { x: [], ground: [], track: [], kind: [], stations: [{ x: 0, name: st[0].name }], maxGrade: 0 };
  let x0 = 0;
  segs.forEach((s, si) => {
    const p = s.profile!, n = p.s.length - 1;
    for (let i = si === 0 ? 0 : 1; i <= n; i++) {
      if (i % step && i !== n) continue;
      const f = n ? i / n : 0, run = s.runs!.find((r) => f > r.from && f <= r.to) ?? s.runs![0];
      out.x.push(x0 + p.s[i]); out.ground.push(p.ground[i]); out.track.push(p.track[i]); out.kind.push(i === 0 ? 'surface' : run.kind);
    }
    x0 += p.s[n];
    out.stations.push({ x: x0, name: st[si + 1].name });
    out.maxGrade = Math.max(out.maxGrade, s.grade);
  });
  return out;
}

export const ROTATE_STEP = 15, TILT_STEP = 10, MAX_TILT = 60;
/** WEB-026: the 3D view a key moves to, or null when the key does not rotate or tilt the map. */
export function viewForKey(key: string, shift: boolean, v: { bearing: number; pitch: number }): { bearing: number; pitch: number } | null {
  if (!shift && (key === 'n' || key === 'N')) return { bearing: 0, pitch: v.pitch };
  if (!shift) return null;
  const turn = key === 'ArrowLeft' ? -ROTATE_STEP : key === 'ArrowRight' ? ROTATE_STEP : 0;
  const tilt = key === 'ArrowUp' ? TILT_STEP : key === 'ArrowDown' ? -TILT_STEP : 0;
  if (!turn && !tilt) return null;
  const bearing = ((v.bearing + turn + 540) % 360) - 180; // keep within -180..180, as MapLibre does
  return { bearing, pitch: Math.min(MAX_TILT, Math.max(0, v.pitch + tilt)) };
}
