// Population spikes (WEB-017): each place is a cluster of six-sided columns, one column per 20,000 people, on a fixed
// scale, so a city reads as a wider cluster rather than one column towering over the map. The people per column, the
// pixel sizes and the cap are display choices, not model parameters.
import type { Feature, FeatureCollection, Polygon } from 'geojson';

/** People shown by one full column. WEB-017 */
export const SPIKE_PEOPLE = 20000;
/** Screen height, in pixels, of a full column (20,000 people), so 2.5 px per 1,000 people. WEB-017 */
export const SPIKE_FULL_PX = 50;
/** Base radius of a column in screen pixels. WEB-017 */
export const SPIKE_RADIUS_PX = 2.5;
/** Distance between the centres of neighbouring columns in a cluster, in screen pixels. WEB-017 */
export const SPIKE_GAP_PX = 6;
/** Most columns in one cluster: a hexagon four rings out from the centre. WEB-017 */
export const SPIKE_MAX = 61;
/** Map pitch while spikes are shown, in degrees. WEB-017 */
export const SPIKE_PITCH = 50;

const EARTH_CIRCUMFERENCE_M = 40075016.686;

/** Metres per screen pixel for MapLibre's 512-pixel tiles at this zoom and latitude. */
export function metresPerPixel(zoom: number, lat: number): number {
  return (EARTH_CIRCUMFERENCE_M * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
}

export interface SpikePlace { id: string; n: string; lon: number; lat: number; pop: number; est?: boolean }

/**
 * Column heights, in screen pixels, for one place (WEB-017): one full column per 20,000 people and one shorter column
 * for the rest, centre first. Above 61 columns each column stands for more people, so heights stay proportional to
 * population across the cluster. A place with people always has at least one column.
 */
export function clusterHeights(pop: number): number[] {
  if (!(pop > 0)) return [];
  const n = Math.min(SPIKE_MAX, Math.ceil(pop / SPIKE_PEOPLE));
  const per = Math.max(SPIKE_PEOPLE, pop / n), pxPerPerson = SPIKE_FULL_PX / SPIKE_PEOPLE;
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(Math.min(per, pop - i * per) * pxPerPerson);
  return out;
}

/** The first n positions of a hexagonal grid, in units of the column spacing, centre first then ring by ring. WEB-017 */
export function hexOffsets(n: number): [number, number][] {
  const out: [number, number][] = [[0, 0]];
  // Axial directions, walked round each ring.
  const dirs: [number, number][] = [[-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0], [0, 1]];
  for (let k = 1; out.length < n; k++) {
    let q = k, r = 0;
    for (const [dq, dr] of dirs) for (let s = 0; s < k; s++) { out.push([q + r / 2, (r * Math.sqrt(3)) / 2]); q += dq; r += dr; }
  }
  return out.slice(0, n);
}

/**
 * Builds the column clusters for every place at this zoom, measured at the latitude of the map's centre: columns 2.5 px
 * in radius, 6 px apart, heights converted from screen pixels to metres. WEB-017
 */
export function spikeFeatures(places: SpikePlace[], zoom: number, centreLat: number): FeatureCollection<Polygon> {
  const mpp = metresPerPixel(zoom, centreLat), r = SPIKE_RADIUS_PX * mpp, gap = SPIKE_GAP_PX * mpp;
  const features: Feature<Polygon>[] = [];
  for (const p of places) {
    const hs = clusterHeights(p.pop), offs = hexOffsets(hs.length);
    const kx = 111320 * Math.cos((p.lat * Math.PI) / 180), ky = 110540;
    hs.forEach((px, i) => {
      const cx = p.lon + (offs[i][0] * gap) / kx, cy = p.lat + (offs[i][1] * gap) / ky;
      const ring: [number, number][] = [];
      for (let j = 0; j <= 6; j++) {
        const a = ((j % 6) * Math.PI) / 3;
        ring.push([cx + (r * Math.cos(a)) / kx, cy + (r * Math.sin(a)) / ky]);
      }
      features.push({
        type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] },
        properties: { id: p.id, name: p.n, pop: p.pop, est: !!p.est, h: Math.round(px * mpp) },
      });
    });
  }
  // Tallest last, so they draw over shorter neighbours when the bases overlap.
  features.sort((a, b) => a.properties!.h - b.properties!.h);
  return { type: 'FeatureCollection', features };
}
