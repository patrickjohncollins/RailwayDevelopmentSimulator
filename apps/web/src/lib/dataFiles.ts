// DATA-017, WEB-029: the served regions' data file names and folders, from apps/web/data-release.json, so no file name in the app names a place.
import type { Line } from '@rds/engine';
import release from '../../data-release.json' with { type: 'json' };
import { defaultRegion, type DataRelease, type ServedRegion } from './release.ts';

const RELEASE: DataRelease = release;
/** WEB-029: the regions the site serves, for the region picker. */
export const REGIONS: ServedRegion[] = RELEASE.regions;
export const DEFAULT_REGION: string = defaultRegion(RELEASE).id;

/** WEB-029: the region named in the address (`?region=<id>`) if the site serves it, otherwise the default region. */
export function pickRegion(search: string): string {
  const id = new URLSearchParams(search).get('region');
  return id && REGIONS.some((r) => r.id === id) ? id : DEFAULT_REGION;
}

/** WEB-029: the folder a region's files are served from: `data/` for the default region, so static hosts and `npm run dev` keep working, and `data/<id>/` for the others. */
export const dataDir = (id: string): string => (id === DEFAULT_REGION ? 'data/' : `data/${id}/`);

/** WEB-029: the address that opens another region, keeping the rest of the address, including a proposal in the fragment. */
export function regionHref(href: string, id: string): string {
  const u = new URL(href);
  if (id === DEFAULT_REGION) u.searchParams.delete('region'); else u.searchParams.set('region', id);
  return u.href;
}

/** WEB-029: how many of a proposal's stations lie outside a region's bounding box. They are kept and scored, not dropped. */
export function outsideRegion(lines: Line[], bbox: [number, number, number, number]): number {
  const [w, s, e, n] = bbox;
  return lines.reduce((k, l) => k + l.st.filter((p) => p.lon < w || p.lon > e || p.lat < s || p.lat > n).length, 0);
}

/** WLD-001, WLD-016: the home page (index.html) sets this before the app loads; it reads the world release instead of a region. */
export const WORLD: boolean = typeof window !== 'undefined' && (window as { RDS_WORLD?: boolean }).RDS_WORLD === true;
/** WLD-003: the folder the world release's files are served from. */
export const WORLD_DIR = 'data/world/';
/** WLD-017: today's services on the Earth, built into the site from apps/web/public/services until WLD-006. */
export const WORLD_SERVICES_DIR = 'services/';

/** The region this page shows (WEB-029), chosen once when the app loads. */
export const REGION_ID: string = pickRegion(typeof location === 'undefined' ? '' : location.search);
export const DATA_DIR: string = WORLD ? WORLD_DIR : dataDir(REGION_ID);

/** File names of a region's data release (WEB-010). */
export function regionFiles(id: string = REGION_ID) {
  return { region: `region-${id}.json`, services: `services-${id}.json`, elevation: `elevation-${id}.dem` };
}
