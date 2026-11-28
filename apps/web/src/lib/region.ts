// Loads a region file built by data/scripts/osm-to-region.mjs into the engine's Region (SIM-019).
import { rangesTerrain, type Place, type Railway, type Region, type TerrainRange } from '@rds/engine';

export interface OsmStation { id?: string; name: string; lon: number; lat: number; type: string }
export interface RegionPlace extends Place { kind?: string; est?: boolean; eleEst?: boolean }
export interface LoadedRegion extends Region {
  bbox: [number, number, number, number];
  osmDate: string | null;
  attribution: string;
  places: RegionPlace[];
  stations: OsmStation[];
  ranges: TerrainRange[];
}

export interface RegionFile {
  id: string; name: string; bbox: [number, number, number, number]; osmDate: string | null; attribution: string;
  ranges: TerrainRange[]; places: RegionPlace[]; railways: Railway[]; stations: OsmStation[];
}

export function toRegion(f: RegionFile): LoadedRegion {
  return { ...f, terrain: rangesTerrain(f.ranges || []) };
}

/** First place with this exact name, preferring the largest population (places are sorted by population). */
export function placeByName(region: Region, name: string): Place | undefined {
  return region.places.find((p) => p.n === name);
}
