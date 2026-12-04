// Loads a region file built by data/scripts/osm-to-region.mjs into the engine's Region (SIM-019).
import type { Currency } from './money.ts';
import { rangesTerrain, type Place, type Railway, type Region, type TerrainRange } from '@rds/engine';

export interface OsmStation { id?: string; name: string; lon: number; lat: number; type: string }
export interface RegionPlace extends Place { kind?: string; est?: boolean; eleEst?: boolean; popSrc?: string }
export interface LoadedRegion extends Region {
  bbox: [number, number, number, number];
  osmDate: string | null;
  attribution: string;
  popSources: Record<string, string>;
  places: RegionPlace[];
  stations: OsmStation[];
  ranges: TerrainRange[];
  /** CAL-008: where fitted seasonal profiles came from, when the data build fitted them. */
  profileSource?: { source: string; year: number | null; counters: number };
}

export interface RegionFile {
  id: string; name: string; bbox: [number, number, number, number]; osmDate: string | null; attribution: string;
  ranges: TerrainRange[]; popSources?: Record<string, string>; places: RegionPlace[]; railways: Railway[]; stations: OsmStation[];
  profiles?: Region['profiles']; profileSource?: LoadedRegion['profileSource'];
  /** WEB-030: the region's currency, from its manifest (DATA-017). Absent means US dollars. */
  currency?: Currency;
}

export function toRegion(f: RegionFile): LoadedRegion {
  return { ...f, popSources: f.popSources || {}, terrain: rangesTerrain(f.ranges || []) };
}

/** First place with this exact name, preferring the largest population (places are sorted by population). */
export function placeByName(region: Region, name: string): Place | undefined {
  return region.places.find((p) => p.n === name);
}

/** Tooltip lines for a place: population with its source or an estimate flag (WEB-006, WEB-017), elevation, visitors, workers coming in and parking (SIM-038, SIM-039). */
export function placeLines(p: RegionPlace, popSources: Record<string, string>): string[] {
  const src = p.est ? ' (estimated)' : p.popSrc && popSources[p.popSrc] ? ` (${popSources[p.popSrc]})` : ' (OpenStreetMap)';
  return [
    `Population ${p.pop.toLocaleString('en-US')}${src}`,
    `Elevation ${Math.round(p.el).toLocaleString('en-US')} m${p.eleEst ? ' (estimated)' : ''}`,
    ...(p.vis ? [`Visitors add ${Math.round(p.vis * 100)}% to demand`] : []),
    ...(p.jobsIn ? [`${p.jobsIn.toLocaleString('en-US')} workers come in each day`] : []), // SIM-038
    ...(p.park ? [`Parking adds ${p.park} minutes by car`] : []), // SIM-039
  ];
}
