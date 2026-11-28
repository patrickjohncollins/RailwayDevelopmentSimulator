// Population spikes (WEB-017): one six-sided column per place in view, scaled so the most populous place on screen
// stands 240 screen pixels tall. The pixel sizes and the 400 ms change are display choices, not model parameters.
import type { Feature, FeatureCollection, Polygon } from 'geojson';

/** Screen height, in pixels, of the column for the most populous place in view. WEB-017 */
export const SPIKE_TALLEST_PX = 240;
/** Base radius of a column in screen pixels. WEB-017 */
export const SPIKE_RADIUS_PX = 2.5;
/** Map pitch while spikes are shown, in degrees. WEB-017 */
export const SPIKE_PITCH = 50;
/** Duration of the smooth change between scales, in milliseconds. WEB-017 */
export const SPIKE_CHANGE_MS = 400;

const EARTH_CIRCUMFERENCE_M = 40075016.686;

/** Metres per screen pixel for MapLibre's 512-pixel tiles at a zoom and latitude. */
export function metresPerPixel(zoom: number, lat: number): number {
  return (EARTH_CIRCUMFERENCE_M * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
}

export interface SpikePlace { id: string; n: string; lon: number; lat: number; pop: number; est?: boolean }
/** Whether a place's position is on screen. The map projects it; a tilted view's bounding box is wider than the screen. */
export type InView = (p: SpikePlace) => boolean;

/**
 * The area a flat (untilted) map of this canvas size would show at this zoom and centre, as a test. On a tilted map
 * it leaves out the far places near the horizon, which are on screen but tiny. WEB-017
 */
export function flatFootprint(centre: { lon: number; lat: number }, zoom: number, widthPx: number, heightPx: number): InView {
  const mpp = metresPerPixel(zoom, centre.lat);
  const dLon = (widthPx / 2) * mpp / (111320 * Math.cos((centre.lat * Math.PI) / 180)), dLat = (heightPx / 2) * mpp / 110540;
  return (p) => Math.abs(p.lon - centre.lon) <= dLon && Math.abs(p.lat - centre.lat) <= dLat;
}

/** The most populous place on screen, which sets the scale (WEB-017), or null if none is in view. */
export function scalePlace<P extends SpikePlace>(places: P[], inView: InView): P | null {
  let best: P | null = null;
  for (const p of places) if ((!best || p.pop > best.pop) && inView(p)) best = p;
  return best;
}

/**
 * Target column heights in screen pixels, by place id: only places in view, the most populous at 240 px. WEB-017
 * Returns null when no place is in view, so the caller keeps the columns as they are.
 */
export function spikeHeights(places: SpikePlace[], inView: InView): Map<string, number> | null {
  const top = scalePlace(places, inView);
  if (!top) return null;
  const perPerson = SPIKE_TALLEST_PX / top.pop;
  const out = new Map<string, number>();
  for (const p of places) if (inView(p)) out.set(p.id, p.pop * perPerson);
  return out;
}

/** Heights part way (t from 0 to 1, eased) between two sets; a place missing from one side counts as 0. WEB-017 */
export function blendHeights(from: Map<string, number>, to: Map<string, number>, t: number): Map<string, number> {
  const k = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); // smoothstep
  const out = new Map<string, number>();
  for (const id of new Set([...from.keys(), ...to.keys()])) {
    const h = (from.get(id) ?? 0) * (1 - k) + (to.get(id) ?? 0) * k;
    if (h > 0) out.set(id, h);
  }
  return out;
}

/**
 * Builds the columns for the places that have a height (in screen pixels), converted to metres at this zoom and
 * latitude, with a base radius of 2.5 px. WEB-017
 */
export function spikeFeatures(places: SpikePlace[], heightsPx: Map<string, number>, zoom: number, centreLat: number): FeatureCollection<Polygon> {
  const mpp = metresPerPixel(zoom, centreLat), r = SPIKE_RADIUS_PX * mpp;
  const features: Feature<Polygon>[] = [];
  for (const p of places) {
    const px = heightsPx.get(p.id);
    if (!px) continue;
    const kx = 111320 * Math.cos((p.lat * Math.PI) / 180), ky = 110540;
    const ring: [number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      const a = ((i % 6) * Math.PI) / 3;
      ring.push([p.lon + (r * Math.cos(a)) / kx, p.lat + (r * Math.sin(a)) / ky]);
    }
    features.push({
      type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] },
      properties: { id: p.id, name: p.n, pop: p.pop, est: !!p.est, h: Math.round(px * mpp) },
    });
  }
  // Tallest last, so they draw over shorter neighbours when the bases overlap.
  features.sort((a, b) => a.properties!.h - b.properties!.h);
  return { type: 'FeatureCollection', features };
}
