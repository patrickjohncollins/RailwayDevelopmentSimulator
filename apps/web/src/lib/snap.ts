// WEB-007: where a click lands when drawing. Pure, so it can be tested without a map.
import type { Station } from '@rds/engine';

export interface Candidate { station: Station; x: number; y: number }
export interface SnapInput {
  click: { x: number; y: number; lon: number; lat: number };
  osmStations: Candidate[];
  towns: Candidate[];
  proposalStations: Candidate[];
  /** Nearest place to name a free stop after, and how many free stops already exist. */
  nearestPlaceName: string;
  freeStopCount: number;
  tolerancePx?: number;
}
export type SnapKind = 'osm-station' | 'town' | 'proposal' | 'free';

function nearest(cands: Candidate[], x: number, y: number, tol: number): Candidate | undefined {
  let best: Candidate | undefined, bd = tol;
  for (const c of cands) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (d <= bd) { bd = d; best = c; }
  }
  return best;
}

/** Snaps first to an OSM station, then a town, then a station already in the proposal, else makes a free stop. */
export function snap(input: SnapInput): { station: Station; kind: SnapKind } {
  const { click, tolerancePx = 14 } = input;
  const order: [Candidate[], SnapKind][] = [[input.osmStations, 'osm-station'], [input.towns, 'town'], [input.proposalStations, 'proposal']];
  for (const [cands, kind] of order) {
    const hit = nearest(cands, click.x, click.y, tolerancePx);
    if (hit) return { station: { ...hit.station }, kind };
  }
  return {
    station: { name: `${input.nearestPlaceName} stop ${input.freeStopCount + 1}`, lon: Math.round(click.lon * 1e5) / 1e5, lat: Math.round(click.lat * 1e5) / 1e5 },
    kind: 'free',
  };
}
