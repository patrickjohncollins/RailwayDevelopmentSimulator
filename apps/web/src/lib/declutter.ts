// UI-025: thins places that would overlap on screen, keeping the most populous, so town circles and population spikes
// stay readable when the map is zoomed out. Pure and DOM-free: positions are measured in MapLibre's world pixels.
import { SPIKE_GAP_PX, SPIKE_RADIUS_PX, clusterHeights } from './spikes.ts';

/** Town circle radius in pixels at the smallest and largest square root of population. UI-025, mapStyle's `towns` layer */
export const TOWN_RADIUS = { sqrtMin: 20, pxMin: 2.5, sqrtMax: 850, pxMax: 10 } as const;
/** Space left between two marks, in pixels (placeholder). UI-025 */
export const PLACE_GAP_PX = 1;

interface Placed { lon: number; lat: number; pop: number }

/** MapLibre world pixels (512-pixel tiles) of a point at this zoom, Web Mercator. */
export function worldPx(lon: number, lat: number, zoom: number): [number, number] {
  const size = 512 * 2 ** zoom, s = Math.sin((Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180);
  return [((lon + 180) / 360) * size, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size];
}

/** Radius in pixels of a town's circle, matching the `towns` layer's paint. UI-025 */
export function townRadiusPx(pop: number): number {
  const { sqrtMin, pxMin, sqrtMax, pxMax } = TOWN_RADIUS, q = Math.sqrt(Math.max(0, pop));
  const t = Math.max(0, Math.min(1, (q - sqrtMin) / (sqrtMax - sqrtMin)));
  return pxMin + t * (pxMax - pxMin);
}

/** Share of a column's height that counts towards its mark, since on the tilted map a column hides what stands behind it (placeholder). UI-025 */
export const SPIKE_HEIGHT_SHARE = 0.5;

/**
 * Radius in pixels of a place's spike mark (UI-025, WEB-017): its outer ring of columns plus a column's radius, or half
 * its tallest column if that is more, so tall clusters keep room around them on the tilted map.
 */
export function spikeRadiusPx(pop: number): number {
  const hs = clusterHeights(pop), n = hs.length;
  let rings = 0;
  while (1 + 3 * rings * (rings + 1) < n) rings++;
  return Math.max(rings * SPIKE_GAP_PX + SPIKE_RADIUS_PX, SPIKE_HEIGHT_SHARE * Math.max(0, ...hs));
}

/**
 * The places to draw at this zoom (UI-025): most populous first, each kept only if its mark, of the given radius in
 * pixels, would not touch a mark already kept. Places keep their input order in the result.
 */
export function declutter<T extends Placed>(places: T[], zoom: number, radius: (pop: number) => number, gap = PLACE_GAP_PX): T[] {
  const order = places.map((_, i) => i).sort((a, b) => places[b].pop - places[a].pop || a - b);
  const r = places.map((p) => radius(p.pop)), maxR = Math.max(0, ...r), cell = 2 * maxR + gap || 1;
  const grid = new Map<string, number[]>(), xy: [number, number][] = places.map((p) => worldPx(p.lon, p.lat, zoom));
  const keep = new Set<number>();
  for (const i of order) {
    const [x, y] = xy[i], cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    let clear = true;
    for (let dx = -1; dx <= 1 && clear; dx++) for (let dy = -1; dy <= 1 && clear; dy++) {
      for (const j of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
        if (Math.hypot(x - xy[j][0], y - xy[j][1]) < r[i] + r[j] + gap) { clear = false; break; }
      }
    }
    if (!clear) continue;
    keep.add(i);
    const k = `${cx},${cy}`;
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(i);
  }
  return places.filter((_, i) => keep.has(i));
}
