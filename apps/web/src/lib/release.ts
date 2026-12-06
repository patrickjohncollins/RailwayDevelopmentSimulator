// WEB-029: the regions the site serves, as apps/web/data-release.json lists them. DOM-free and free of JSON imports,
// so the Pages Function, the data scripts and the tests can all use it.

/** One served region: its manifest id (DATA-017), display name and R2 prefix (WEB-023). */
export interface ServedRegion { id: string; name: string; prefix: string }
/** The served regions and the id of the default one, which `data/<file name>` serves, and the world release's R2 prefix (WLD-003). */
export interface DataRelease { region: string; regions: ServedRegion[]; world?: string }

/** WEB-029: the default region, or the first listed if the default is missing. */
export function defaultRegion(r: DataRelease): ServedRegion {
  return r.regions.find((x) => x.id === r.region) ?? r.regions[0];
}

/** WEB-027, WEB-029: every prefix the site serves, which pruning never deletes. */
export const servedPrefixes = (r: DataRelease): string[] => [...r.regions.map((x) => x.prefix), ...(r.world ? [r.world] : [])];

/**
 * WEB-029: the R2 prefix and file name for a request under data/. `data/<region id>/<file name>` reads that region's
 * release; anything else reads the default region's, so `data/<file name>` keeps working. The data route still
 * checks the file name, so a path it does not know is refused there.
 */
export function releaseTarget(r: DataRelease, path: string | string[] | undefined): { prefix: string; path: string } {
  const parts = Array.isArray(path) ? path : (path ?? '').split('/');
  if (parts.length === 2 && parts[0] === 'world' && r.world) return { prefix: r.world, path: parts[1] }; // WLD-003: data/world/<file name>
  const hit = parts.length === 2 ? r.regions.find((x) => x.id === parts[0]) : undefined;
  return hit ? { prefix: hit.prefix, path: parts[1] } : { prefix: defaultRegion(r).prefix, path: parts.join('/') };
}
