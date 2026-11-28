// WEB-016: editing bend points (SIM-021) on a line. Pure functions that return a new line.
import type { Line, LngLat, Station } from '@rds/engine';

type Pt = { lon: number; lat: number };
const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
const ll = (p: Pt): LngLat => [r5(p.lon), r5(p.lat)];

/** Squared distance in a local flat projection, good enough to pick the nearest piece of a path. */
function d2ToPiece(p: Pt, a: Pt, b: Pt): number {
  const k = Math.cos((p.lat * Math.PI) / 180), ax = a.lon * k, bx = b.lon * k, px = p.lon * k;
  const dx = bx - ax, dy = b.lat - a.lat, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (p.lat - a.lat) * dy) / L)) : 0;
  return (px - ax - t * dx) ** 2 + (p.lat - a.lat - t * dy) ** 2;
}

/** The path from station a to b through a's bend points. */
export function segmentPath(a: Station, b: Station): Pt[] {
  return [a, ...(a.via ?? []).map(([lon, lat]) => ({ lon, lat })), b];
}

/** Every coordinate of a line, bend points included. Bend points on the last station are ignored (SIM-021). */
export function linePath(st: Station[]): LngLat[] {
  return st.flatMap((s, i) => [[s.lon, s.lat] as LngLat, ...(i < st.length - 1 ? s.via ?? [] : [])]);
}

/** Which piece of segment si the point is nearest to; a bend point added there goes at this index of via. */
export function nearestPiece(line: Line, si: number, p: Pt): number {
  const path = segmentPath(line.st[si], line.st[si + 1]);
  let best = 0, bd = Infinity;
  for (let k = 0; k < path.length - 1; k++) {
    const d = d2ToPiece(p, path[k], path[k + 1]);
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

const withVia = (s: Station, via: LngLat[]): Station => {
  const out: Station = { ...s };
  delete out.via;
  if (via.length) out.via = via;
  return out;
};
const setStation = (line: Line, si: number, s: Station): Line => ({ ...line, st: line.st.map((x, i) => (i === si ? s : x)) });

/** Adds a bend point to segment si at p, on the piece nearest p. Returns the line and the new bend's index. */
export function addBend(line: Line, si: number, p: Pt): { line: Line; bi: number } {
  const s = line.st[si], via = [...(s.via ?? [])], bi = nearestPiece(line, si, p);
  via.splice(bi, 0, ll(p));
  return { line: setStation(line, si, withVia(s, via)), bi };
}

export function moveBend(line: Line, si: number, bi: number, p: Pt): Line {
  const s = line.st[si];
  return setStation(line, si, withVia(s, (s.via ?? []).map((q, i) => (i === bi ? ll(p) : q))));
}

export function removeBend(line: Line, si: number, bi: number): Line {
  const s = line.st[si];
  return setStation(line, si, withVia(s, (s.via ?? []).filter((_, i) => i !== bi)));
}

/** Moves station si to s and keeps the bend points that leave it. */
export function moveStation(line: Line, si: number, s: Station): Line {
  return setStation(line, si, withVia(s, line.st[si].via ?? []));
}

/** Inserts s after station `after`, splitting that segment's bend points at the new station. */
export function insertStation(line: Line, after: number, s: Station): Line {
  const a = line.st[after], via = a.via ?? [], k = line.st[after + 1] ? nearestPiece(line, after, s) : via.length;
  const st = [...line.st];
  st.splice(after, 1, withVia(a, via.slice(0, k)), withVia(s, via.slice(k)));
  return { ...line, st };
}

/** Removes the last station and the bend points that led to it. */
export function removeLastStation(line: Line): Line {
  const st = line.st.slice(0, -1);
  if (st.length) st[st.length - 1] = withVia(st[st.length - 1], []);
  return { ...line, st };
}

/** UI-008, UI-001 Remove tool: removes station si; the bend points either side of it join into one segment. */
export function removeStation(line: Line, si: number): Line {
  if (si === line.st.length - 1) return removeLastStation(line);
  const st = [...line.st];
  if (si === 0) { st.shift(); return { ...line, st }; }
  const prev = st[si - 1], via = [...(prev.via ?? []), ...(st[si].via ?? [])];
  st.splice(si - 1, 2, withVia(prev, via));
  return { ...line, st };
}

/** UI-008: a freehand path thinned so that kept points are at least minKm apart; the last point is the next station, so it is dropped. */
export function freehandVia(pts: Pt[], minKm: number, from: Pt): LngLat[] {
  const out: LngLat[] = [];
  let last = from;
  for (const p of pts.slice(0, -1)) {
    if (kmApprox(last, p) >= minKm) { out.push(ll(p)); last = p; }
  }
  const end = pts[pts.length - 1];
  if (end && out.length && kmApprox({ lon: out[out.length - 1][0], lat: out[out.length - 1][1] }, end) < minKm) out.pop();
  return out;
}
const kmApprox = (a: Pt, b: Pt) => {
  const k = Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180);
  return Math.hypot((a.lon - b.lon) * k, a.lat - b.lat) * 111.32;
};
