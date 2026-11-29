// DATA-017: the served region's data file names, from its id in apps/web/data-release.json, so no file name in the app names a place.
import release from '../../data-release.json' with { type: 'json' };

export const REGION_ID: string = release.region;

/** File names of a region's data release (WEB-010). */
export function regionFiles(id: string = REGION_ID) {
  return { region: `region-${id}.json`, services: `services-${id}.json`, elevation: `elevation-${id}.dem` };
}
