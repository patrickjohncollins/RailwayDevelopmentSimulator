// WEB-002, WEB-018: where the basemap's vector tiles and the terrain come from (decisions 0067 and 0068). DOM-free, so the tests import it.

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

/** WEB-018: AWS Terrain Tiles (terrarium PNG, 256 px, zoom 0 to 15, worldwide), read straight from the public bucket (decision 0068). */
export const HOSTED_TERRAIN = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png';
export const HOSTED_TERRAIN_MAXZOOM = 15;

/**
 * WEB-018: where hillshade and 3D terrain come from. AWS Terrain Tiles unless the build sets VITE_TERRAIN_SOURCE=region,
 * which falls back to the region's own `terrain.pmtiles` (the same AWS data, cut and stored at build time).
 */
export function terrainTiles(setting: string | undefined, localPmtiles: string): { url: string } | { tiles: string[]; maxzoom: number } {
  return setting?.trim() === 'region' ? { url: 'pmtiles://' + localPmtiles } : { tiles: [HOSTED_TERRAIN], maxzoom: HOSTED_TERRAIN_MAXZOOM };
}

/** The terrain setting the build was given in VITE_TERRAIN_SOURCE, if any. */
export const TERRAIN_SOURCE: string | undefined = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_TERRAIN_SOURCE;
