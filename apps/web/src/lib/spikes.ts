// Population spikes (WEB-016): one six-sided column per place, sized in screen pixels at the zoom where they are built.
// The pixel sizes are display choices, not model parameters.
import type { Feature, FeatureCollection, Polygon } from 'geojson';

/** Screen height, in pixels, of a column for 1,000,000 people. WEB-016 */
export const SPIKE_PX_PER_MILLION = 240;
/** Base radius of a column in screen pixels. WEB-016 */
export const SPIKE_RADIUS_PX = 2.5;
/** Map pitch while spikes are shown, in degrees. WEB-016 */
export const SPIKE_PITCH = 50;

const EARTH_CIRCUMFERENCE_M = 40075016.686;

/** Metres per screen pixel for MapLibre's 512-pixel tiles at a zoom and latitude. */
export function metresPerPixel(zoom: number, lat: number): number {
  return (EARTH_CIRCUMFERENCE_M * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
}

export interface SpikePlace { id: string; n: string; lon: number; lat: number; pop: number; est?: boolean }

/** Builds the columns for every place at this zoom, measured at the latitude of the map's centre. WEB-016 */
export function spikeFeatures(places: SpikePlace[], zoom: number, centreLat: number): FeatureCollection<Polygon> {
  const mpp = metresPerPixel(zoom, centreLat);
  const r = SPIKE_RADIUS_PX * mpp, perPerson = (SPIKE_PX_PER_MILLION * mpp) / 1e6;
  const features: Feature<Polygon>[] = places.map((p) => {
    const kx = 111320 * Math.cos((p.lat * Math.PI) / 180), ky = 110540;
    const ring: [number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      const a = ((i % 6) * Math.PI) / 3;
      ring.push([p.lon + (r * Math.cos(a)) / kx, p.lat + (r * Math.sin(a)) / ky]);
    }
    return {
      type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] },
      properties: { id: p.id, name: p.n, pop: p.pop, est: !!p.est, h: Math.round(p.pop * perPerson) },
    };
  });
  // Tallest last, so they draw over shorter neighbours when the bases overlap.
  features.sort((a, b) => a.properties!.pop - b.properties!.pop);
  return { type: 'FeatureCollection', features };
}
