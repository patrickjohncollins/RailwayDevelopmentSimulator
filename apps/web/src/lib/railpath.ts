// UI-027: bend points that follow the region's railways between two stations. Pure, so the tests can import it.
import { km, type Line, type LngLat, type Railway, type Region } from '@rds/engine';

type Pt = { lon: number; lat: number };

/** UI-027: placeholders. */
export const RAIL_PATH = {
  /** A station may be this far from the railway point the path starts or ends at, km. */
  snapKm: 2,
  /** A railway's end joins any railway within this distance, km. */
  touchKm: 0.1,
  /** Gaps between railway ends up to this long are bridged, km... */
  gapKm: 15,
  /** ...at this many times their length. */
  gapCost: 3,
  /** A path longer than this many times the straight distance is not kept. */
  maxDetour: 1.5,
  /** Bend points per segment (SIM-021). */
  maxBends: 20,
};

const KINDS = new Set(['main', 'branch', 'urban', 'disused', 'abandoned']);
const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
const P = (c: LngLat): Pt => ({ lon: c[0], lat: c[1] });

/** Distance from p to segment ab in km, and the point on it nearest p. */
function project(p: Pt, a: LngLat, b: LngLat): { d: number; q: LngLat } {
  const k = Math.cos((p.lat * Math.PI) / 180);
  const ax = a[0] * k, bx = b[0] * k, px = p.lon * k, dx = bx - ax, dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (p.lat - a[1]) * dy) / L)) : 0;
  const q: LngLat = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  return { d: km(p, P(q)), q };
}

interface Graph { V: LngLat[]; E: [number, number][][] }
const graphs = new WeakMap<Railway[], Graph>();

/** UI-027: the railway graph: polyline vertices, with ends joined to touching railways and gaps bridged. */
function graph(railways: Railway[]): Graph {
  const hit = graphs.get(railways);
  if (hit) return hit;
  const V: LngLat[] = [], E: [number, number][][] = [], id = new Map<string, number>();
  const vid = (c: LngLat) => {
    const k = c[0].toFixed(5) + ',' + c[1].toFixed(5);
    let i = id.get(k);
    if (i === undefined) { id.set(k, (i = V.length)); V.push(c); E.push([]); }
    return i;
  };
  const link = (a: number, b: number, w: number) => { E[a].push([b, w]); E[b].push([a, w]); };
  const lines = railways.filter((r) => KINDS.has(r.k) && r.p.length > 1);
  const segs: [number, number][] = [], ends: number[] = [];
  for (const r of lines) {
    let prev = vid(r.p[0]);
    ends.push(prev);
    for (let i = 1; i < r.p.length; i++) { const v = vid(r.p[i]); if (v !== prev) { link(prev, v, km(P(V[prev]), P(V[v]))); segs.push([prev, v]); } prev = v; }
    ends.push(prev);
  }
  // A grid of segments, 0.02° cells, so each end only checks nearby ones.
  const C = 0.02, grid = new Map<string, number[]>();
  segs.forEach(([a, b], s) => {
    for (let x = Math.floor(Math.min(V[a][0], V[b][0]) / C) - 1; x <= Math.floor(Math.max(V[a][0], V[b][0]) / C) + 1; x++)
      for (let y = Math.floor(Math.min(V[a][1], V[b][1]) / C) - 1; y <= Math.floor(Math.max(V[a][1], V[b][1]) / C) + 1; y++) {
        const k = x + ',' + y; let c = grid.get(k); if (!c) grid.set(k, (c = [])); c.push(s);
      }
  });
  for (const e of ends) { // touching railways: join through the nearest point of the nearest segment
    const p = P(V[e]);
    let best = -1, bd = RAIL_PATH.touchKm;
    for (const s of grid.get(Math.floor(p.lon / C) + ',' + Math.floor(p.lat / C)) ?? []) {
      const [a, b] = segs[s];
      if (a === e || b === e) continue;
      const { d } = project(p, V[a], V[b]);
      if (d < bd) { bd = d; best = s; }
    }
    if (best >= 0) for (const w of segs[best]) link(e, w, bd + km(p, P(V[w])));
  }
  // Gaps: railway ends within gapKm of each other, at gapCost times the distance.
  const EC = RAIL_PATH.gapKm / 80, egrid = new Map<string, number[]>();
  for (const e of ends) { const k = Math.floor(V[e][0] / EC) + ',' + Math.floor(V[e][1] / EC); let c = egrid.get(k); if (!c) egrid.set(k, (c = [])); if (!c.includes(e)) c.push(e); }
  for (const e of new Set(ends)) {
    const x = Math.floor(V[e][0] / EC), y = Math.floor(V[e][1] / EC);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const f of egrid.get(x + dx + ',' + (y + dy)) ?? []) {
      if (f <= e) continue;
      const d = km(P(V[e]), P(V[f]));
      if (d > RAIL_PATH.touchKm && d <= RAIL_PATH.gapKm) link(e, f, d * RAIL_PATH.gapCost);
    }
  }
  const g = { V, E };
  graphs.set(railways, g);
  return g;
}

/** The graph vertex nearest p, within snapKm, or -1. */
function nearest(g: Graph, p: Pt): number {
  let bi = -1, bd = RAIL_PATH.snapKm;
  g.V.forEach((c, i) => { const d = km(p, P(c)); if (d < bd) { bd = d; bi = i; } });
  return bi;
}

/** Douglas–Peucker, loosened until at most `max` interior points are left. */
function simplify(pts: LngLat[], max: number): LngLat[] {
  const dp = (a: number, b: number, tol: number, keep: Set<number>) => {
    let bi = -1, bd = tol;
    for (let i = a + 1; i < b; i++) { const { d } = project(P(pts[i]), pts[a], pts[b]); if (d > bd) { bd = d; bi = i; } }
    if (bi >= 0) { keep.add(bi); dp(a, bi, tol, keep); dp(bi, b, tol, keep); }
  };
  for (let tol = 0.05; ; tol *= 1.5) {
    const keep = new Set([0, pts.length - 1]);
    dp(0, pts.length - 1, tol, keep);
    if (keep.size <= max + 2) return [...keep].sort((x, y) => x - y).map((i) => pts[i]);
  }
}

/** UI-027: bend points along railways from a to b, or null when there is no path within the detour limit. */
export function railVia(region: Region, a: Pt, b: Pt): LngLat[] | null {
  const g = graph(region.railways), s = nearest(g, a), t = nearest(g, b);
  if (s < 0 || t < 0) return null;
  const n = g.V.length, D = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  const limit = RAIL_PATH.maxDetour * km(a, b);
  // Dijkstra with a binary heap; nodes farther than the detour limit are not expanded.
  const h: [number, number][] = [[0, s]];
  D[s] = 0;
  const push = (d: number, v: number) => { h.push([d, v]); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const pop = () => { const top = h[0], last = h.pop()!; if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
  while (h.length) {
    const [du, u] = pop();
    if (done[u]) continue;
    done[u] = 1;
    if (u === t || du > limit) break;
    for (const [v, w] of g.E[u]) if (du + w < D[v]) { D[v] = du + w; prev[v] = u; push(D[v], v); }
  }
  if (!Number.isFinite(D[t]) || D[t] > limit) return null;
  const pts: LngLat[] = [];
  for (let u = t; u >= 0; u = prev[u]) pts.unshift(g.V[u]);
  const path = simplify([[a.lon, a.lat], ...pts, [b.lon, b.lat]], RAIL_PATH.maxBends);
  return path.slice(1, -1).map(([x, y]) => [r5(x), r5(y)]);
}

/** UI-027: a copy of the line with every segment that has a railway path set to follow it, row `rail`, and the segments that had none. */
export function followRailways(line: Line, region: Region): { line: Line; missed: string[] } {
  const missed: string[] = [];
  const st = line.st.map((s, i) => {
    if (i === line.st.length - 1) return s;
    const via = railVia(region, s, line.st[i + 1]);
    if (!via) { missed.push(`${s.name} to ${line.st[i + 1].name}`); return s; }
    const { via: _old, ...rest } = s;
    return via.length ? { ...rest, via } : rest;
  });
  return { line: { ...line, st, row: 'rail' }, missed };
}
