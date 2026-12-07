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

/** WEB-018: Mapterhorn's terrain (terrarium WebP, 512 px), worldwide to zoom 12 and to 16 or 17 where national lidar models exist (decision 0068). */
export const MAPTERHORN_TERRAIN = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp';
/** Zoom 14 is the deepest level every served region has (Switzerland and the US are covered to 16 or more); MapLibre overzooms beyond it. */
export const MAPTERHORN_MAXZOOM = 14;
/** AWS Terrain Tiles (terrarium PNG, 256 px, zoom 0 to 15, worldwide), the first fallback. */
export const AWS_TERRAIN = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png';

export type TerrainTiles = ({ url: string } | { tiles: string[]; maxzoom: number }) & { tileSize: number };

/**
 * WEB-018: where hillshade and 3D terrain come from. Mapterhorn by default; a build with VITE_TERRAIN_SOURCE=aws
 * uses AWS Terrain Tiles, and VITE_TERRAIN_SOURCE=region the region's own `terrain.pmtiles` (AWS data cut at build time).
 */
export function terrainTiles(setting: string | undefined, localPmtiles: string): TerrainTiles {
  const v = setting?.trim();
  if (v === 'region') return { url: 'pmtiles://' + localPmtiles, tileSize: 256 };
  if (v === 'aws') return { tiles: [AWS_TERRAIN], maxzoom: 15, tileSize: 256 };
  return { tiles: [MAPTERHORN_TERRAIN], maxzoom: MAPTERHORN_MAXZOOM, tileSize: 512 };
}

/** The terrain setting the build was given in VITE_TERRAIN_SOURCE, if any. */
export const TERRAIN_SOURCE: string | undefined = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_TERRAIN_SOURCE;

type BaseLayer = { id: string; layout?: Record<string, unknown>; minzoom?: number };
const ICON_KEYS = ['icon-image', 'icon-size', 'icon-padding'];

/**
 * WEB-002: the basemap layers to draw. Layers with symbols are dropped, since no sprite is loaded. On the Earth
 * (WLD-016) the town and city names are kept as text alone, since it has no towns of its own until stage B;
 * the region site draws its own towns, so it leaves them out.
 */
export function baseLayers<L extends BaseLayer>(all: L[], world: boolean): L[] {
  return all.flatMap((l) => {
    if (!l.layout || !('icon-image' in l.layout)) return [l];
    if (!world || l.id !== 'places_locality') return [];
    return [{ ...l, layout: Object.fromEntries(Object.entries(l.layout).filter(([k]) => !ICON_KEYS.includes(k))) }];
  });
}

/** WLD-003, WLD-016: on the Earth, the zoom from which the map draws each kind of railway, matching the release's tiles (placeholders). */
export const WORLD_RAIL_MINZOOM: Record<string, number> = { branch: 7, heritage: 8, disused: 8, urban: 9 };
