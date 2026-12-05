// WEB-002: where the basemap's vector tiles come from (decision 0067). DOM-free, so the tests import it.

/** The Protomaps hosted API's TileJSON for the v4 basemap schema that @protomaps/basemaps styles. */
export const HOSTED_TILEJSON = 'https://api.protomaps.com/tiles/v4.json';

/**
 * WEB-002: Protomaps' hosted, worldwide basemap when the build has a key, otherwise the region's own
 * `basemap.pmtiles`. The key is public by design: Protomaps limits it to the site's origins (CORS).
 */
export function basemapUrl(key: string | undefined, localPmtiles: string): string {
  const k = key?.trim();
  return k ? `${HOSTED_TILEJSON}?key=${encodeURIComponent(k)}` : 'pmtiles://' + localPmtiles;
}

/** The key the build was given in VITE_PROTOMAPS_KEY, if any (Cloudflare Pages variable, or .env.local for development). */
export const PROTOMAPS_KEY: string | undefined = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_PROTOMAPS_KEY;
