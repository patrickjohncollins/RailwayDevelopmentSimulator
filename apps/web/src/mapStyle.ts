// MapLibre style: Protomaps basemap, hosted or the region's own (WEB-002), OSM railways and stations (WEB-005, WEB-006), population spikes (WEB-017).
import type { StyleSpecification, LayerSpecification, ExpressionSpecification } from 'maplibre-gl';
import { layers, namedFlavor } from '@protomaps/basemaps';

export const OSM_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';
const PROTOMAPS_ATTRIBUTION = '<a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a>';

import { TOWN_RADIUS } from './lib/declutter.ts';
import { RAIL_COLORS, mapColors, railColors, townColors, type RailColors } from './lib/colors.ts';
import { DATA_DIR, WORLD } from './lib/dataFiles.ts';
import { basemapUrl, baseLayers, PROTOMAPS_KEY, terrainTiles, TERRAIN_SOURCE, WORLD_RAIL_MINZOOM } from './lib/basemap.ts';
export { RAIL_COLORS };

/** WEB-017, UI-022: population spike colours for the light or dark map. */
export const spikeColors = (dark: boolean) => { const M = mapColors(dark); return { counted: M.spikeCounted, est: M.spikeEst }; };

// WEB-020: OSM railways in tunnels are drawn by their own dashed, faded layer, so the others leave them out.
const tunnel: ExpressionSpecification = ['all', ['has', 'tunnel'], ['!=', ['get', 'tunnel'], 'no']];
const kind = (...k: string[]): ExpressionSpecification => ['all', ['!', tunnel], ['in', ['get', 'kind'], ['literal', k]]];
const width = (z6: number, z14: number): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], 6, z6, 14, z14];

function railLayers(RAIL_COLORS: RailColors, dark: boolean): LayerSpecification[] {
  // WLD-003, WLD-016: on the Earth, branch, heritage, disused and urban lines wait for the zoom their tiles start at
  const later = (id: string, minzoom: number) => (WORLD ? Math.max(minzoom, WORLD_RAIL_MINZOOM[id.replace('rail-', '')] ?? 0) : minzoom);
  const line = (id: string, filter: ExpressionSpecification, paint: Record<string, unknown>, minzoom = 0): LayerSpecification =>
    ({ id, type: 'line', source: 'rail', 'source-layer': 'rail', minzoom: later(id, minzoom), filter, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint } as LayerSpecification);
  return [
    line('rail-abandoned', kind('abandoned'), { 'line-color': RAIL_COLORS.abandoned, 'line-width': width(0.8, 1.6), 'line-opacity': 0.55, 'line-dasharray': [0.5, 2.5] }, 9),
    // SVC-014: lines being built in OSM, from zoom 6. Proposed lines (railway=proposed) are not drawn (decision 0056).
    line('rail-construction', kind('construction'), { 'line-color': RAIL_COLORS.construction, 'line-width': width(1.6, 4), 'line-dasharray': [2, 1] }),
    line('rail-other', ['all', ['!', tunnel], ['!', ['in', ['get', 'kind'], ['literal', ['main', 'branch', 'siding', 'urban', 'disused', 'abandoned', 'heritage', 'construction', 'proposed']]]]], { 'line-color': RAIL_COLORS.other, 'line-width': width(0.8, 2), 'line-dasharray': [3, 2] }, 10),
    line('rail-siding', kind('siding'), { 'line-color': RAIL_COLORS.branch, 'line-width': width(0.5, 1.2), 'line-opacity': 0.7 }, 12),
    line('rail-disused', kind('disused'), { 'line-color': RAIL_COLORS.disused, 'line-width': width(1, 2.5), 'line-dasharray': [3, 2] }),
    line('rail-heritage', kind('heritage'), { 'line-color': RAIL_COLORS.heritage, 'line-width': width(1, 2.5), 'line-dasharray': [1, 1.5] }),
    line('rail-branch', kind('branch'), { 'line-color': RAIL_COLORS.branch, 'line-width': width(1, 2.5) }),
    line('rail-main', kind('main'), { 'line-color': RAIL_COLORS.main, 'line-width': width(1.6, 4) }),
    line('rail-tunnel', ['all', tunnel, ['!=', ['get', 'kind'], 'siding']], {
      'line-color': ['match', ['get', 'kind'], 'urban', RAIL_COLORS.light_rail, 'disused', RAIL_COLORS.disused, 'abandoned', RAIL_COLORS.abandoned, 'heritage', RAIL_COLORS.heritage, RAIL_COLORS.main],
      'line-width': width(1.2, 3), 'line-opacity': 0.45, 'line-dasharray': [2, 1.5],
    }),
    line('rail-urban', kind('urban'), {
      'line-color': ['match', ['get', 'railway'], 'tram', RAIL_COLORS.tram, 'subway', RAIL_COLORS.subway, RAIL_COLORS.light_rail],
      'line-width': width(1.2, 3.5),
    }),
    {
      id: 'stations', type: 'circle', source: 'rail', 'source-layer': 'stations', minzoom: 9,
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2.5, 14, 5], 'circle-color': mapColors(dark).surface, 'circle-stroke-color': RAIL_COLORS.main, 'circle-stroke-width': 1.5 },
    },
    {
      id: 'station-labels', type: 'symbol', source: 'rail', 'source-layer': 'stations', minzoom: 11,
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1], 'text-anchor': 'top', 'text-optional': true },
      paint: { 'text-color': RAIL_COLORS.main, 'text-halo-color': mapColors(dark).surface, 'text-halo-width': 1.5 },
    },
  ];
}

/** UI-018: below zoom 8, places under this many people are hidden (placeholder). */
export const SMALL_TOWN_POP = 5000;
const SMALL_TOWNS_LATER = (v: number): ExpressionSpecification => ['step', ['zoom'], ['case', ['>=', ['get', 'pop'], SMALL_TOWN_POP], v, 0], 8, v];

/** Every OSM railway layer, for hit testing. */
export const RAIL_LAYERS = ['rail-main', 'rail-branch', 'rail-urban', 'rail-tunnel', 'rail-disused', 'rail-heritage', 'rail-abandoned', 'rail-siding', 'rail-other'];

// WEB-018, DATA-016: terrain from Mapterhorn (or a fallback), credited while it is drawn.
export const TERRAIN_ATTRIBUTION = TERRAIN_SOURCE?.trim() === 'aws' || TERRAIN_SOURCE?.trim() === 'region'
  ? 'Terrain: <a href="https://registry.opendata.aws/terrain-tiles" target="_blank" rel="noopener">AWS Terrain Tiles</a> (3DEP data courtesy of the U.S. Geological Survey; <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">other sources</a>)'
  : 'Terrain: <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">© Mapterhorn and its sources</a>';
export const TERRAIN_EXAGGERATION = 1.5; // WEB-018: placeholder
// WEB-018, decision 0068: Mapterhorn, or AWS Terrain Tiles or the region's stored copy when the build asks for them
export const terrainSource = () => ({ type: 'raster-dem' as const, ...terrainTiles(TERRAIN_SOURCE, asset(DATA_DIR + 'terrain.pmtiles')), encoding: 'terrarium' as const, attribution: TERRAIN_ATTRIBUTION });
// MapLibre draws better when hillshade and 3D terrain read separate sources; both point at the same file.
// UI-022: dark hillshade keeps its shadows and dims its highlights, so ridges read without glare.
export const hillshadeLayer = (dark: boolean): LayerSpecification => {
  const M = mapColors(dark);
  return { id: 'hillshade', type: 'hillshade', source: 'terrain-hillshade',
    paint: { 'hillshade-exaggeration': M.shade, 'hillshade-shadow-color': M.shadow, 'hillshade-highlight-color': M.highlight, 'hillshade-accent-color': M.accent } };
};
/** UI-022: the sky above the tilted 3D map, in the theme's colours. */
export const skyFor = (dark: boolean) => { const M = mapColors(dark); return { 'sky-color': M.sky, 'horizon-color': M.horizon, 'fog-color': M.horizon }; };

/** Absolute URL for a file served next to the app, so it works from any path the site is served at. */
export const asset = (path: string) => new URL(path, document.baseURI).href;

/** WEB-002; UI-022: the light or dark basemap and overlays. MapView applies a new theme's paint in place when the theme changes. */
export function buildStyle(dark = false): StyleSpecification {
  const C = railColors(dark), T = townColors(dark), M = mapColors(dark), S = spikeColors(dark);
  const base = baseLayers(layers('protomaps', namedFlavor(dark ? 'dark' : 'light'), { lang: 'en' }), WORLD); // WEB-002, WLD-016
  return {
    version: 8,
    sky: skyFor(dark), // UI-022
    glyphs: asset('fonts/') + '{fontstack}/{range}.pbf',
    sources: {
      protomaps: { type: 'vector', url: basemapUrl(PROTOMAPS_KEY, asset(DATA_DIR + 'basemap.pmtiles')), attribution: `${PROTOMAPS_ATTRIBUTION} ${OSM_ATTRIBUTION}` }, // WEB-002, decision 0067
      rail: { type: 'vector', url: 'pmtiles://' + asset(DATA_DIR + 'rail.pmtiles'), attribution: OSM_ATTRIBUTION },
      towns: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      spikes: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      existing: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, // SVC-010
      projects: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, // SVC-016
      overlays: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, // UI-024
      proposal: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      preview: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      catchment: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, // UI-006
    },
    layers: [
      ...base,
      ...railLayers(C, dark),
      // SVC-016: curated projects, dashed in their mode colour over a casing coloured by status.
      { id: 'project-casing', type: 'line', source: 'projects', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'status'], 'construction', C.construction, 'existing', C.construction, 'funded', M.funded, M.projectOther], 'line-width': 7, 'line-opacity': 0.9 } },
      { id: 'project-lines', type: 'line', source: 'projects', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 3.5, 'line-dasharray': [2, 1.2] } },
      { id: 'project-stations', type: 'circle', source: 'projects', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 3.5, 'circle-color': T.fill, 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 2 } },
      // SVC-010: today's services, beneath the user's lines and thinner than them.
      { id: 'existing-lines', type: 'line', source: 'existing', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 2, 14, 4], 'line-opacity': 0.85 } },
      // UI-028: a cable line carries a dashed rope down its middle
      { id: 'existing-rope', type: 'line', source: 'existing', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'mode'], 'cable']], paint: { 'line-color': M.surface, 'line-width': 1, 'line-dasharray': [2, 2] } },
      { id: 'existing-stations', type: 'circle', source: 'existing', filter: ['==', ['geometry-type'], 'Point'], minzoom: 8, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 2, 14, 4], 'circle-color': M.surface, 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 1.5 } },
      // UI-024: other proposals shown beside the open one, in their list colours, beneath the open proposal.
      { id: 'overlay-casing', type: 'line', source: 'overlays', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': M.surface, 'line-width': 6, 'line-opacity': 0.8 } },
      { id: 'overlay-lines', type: 'line', source: 'overlays', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 3.5, 'line-opacity': 0.9 } },
      { id: 'overlay-stations', type: 'circle', source: 'overlays', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 3.5, 'circle-color': M.surface, 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 2 } },
      { id: 'towns', type: 'circle', source: 'towns', paint: { 'circle-radius': ['interpolate', ['linear'], ['sqrt', ['get', 'pop']], TOWN_RADIUS.sqrtMin, TOWN_RADIUS.pxMin, TOWN_RADIUS.sqrtMax, TOWN_RADIUS.pxMax], 'circle-color': T.fill, 'circle-stroke-color': T.stroke, 'circle-stroke-width': 1.2, 'circle-opacity': SMALL_TOWNS_LATER(0.9), 'circle-stroke-opacity': SMALL_TOWNS_LATER(1) } },
      { id: 'town-labels', type: 'symbol', source: 'towns', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Medium'], 'text-size': ['interpolate', ['linear'], ['get', 'pop'], 500, 11, 500000, 15], 'text-offset': [0.6, -0.6], 'text-anchor': 'bottom-left', 'symbol-sort-key': ['-', 0, ['get', 'pop']], 'text-optional': true }, paint: { 'text-color': T.text, 'text-halo-color': T.halo, 'text-halo-width': 1.8, 'text-opacity': SMALL_TOWNS_LATER(1) } },
      // WEB-017: heights from the ground (base 0), so columns stand on terrain if it is added later.
      { id: 'spikes', type: 'fill-extrusion', source: 'spikes', layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': ['case', ['get', 'est'], S.est, S.counted], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.85 } },
      // WEB-020: a segment is drawn as its runs; viaducts get a dark casing, tunnels a dashed, faded line of their own.
      { id: 'proposal-casing', type: 'line', source: 'proposal', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['!=', ['get', 'run'], 'tunnel']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['case', ['==', ['get', 'run'], 'viaduct'], M.viaduct, M.surface], 'line-width': ['+', ['get', 'width'], ['case', ['==', ['get', 'run'], 'viaduct'], 5, 3]] } },
      { id: 'proposal-tunnels', type: 'line', source: 'proposal', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'run'], 'tunnel']], paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-opacity': ['case', ['get', 'dim'], 0.25, 0.5], 'line-dasharray': [1.2, 0.8] } },
      { id: 'proposal-lines', type: 'line', source: 'proposal', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['!=', ['get', 'run'], 'tunnel']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-opacity': ['case', ['get', 'dim'], 0.5, 1] } },
      { id: 'proposal-rope', type: 'line', source: 'proposal', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'mode'], 'cable']], paint: { 'line-color': M.surface, 'line-width': 1.5, 'line-dasharray': [2, 2] } }, // UI-028
      // UI-018: high speed carries a light centre stripe, so modes differ by shape as well as colour.
      { id: 'proposal-hsr-stripe', type: 'line', source: 'proposal', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['!=', ['get', 'run'], 'tunnel'], ['==', ['get', 'mode'], 'hsr']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 1.6, 'line-opacity': ['case', ['get', 'dim'], 0.5, 0.95] } },
      // UI-006: catchment circle around the cursor while placing stations.
      { id: 'catchment-fill', type: 'fill', source: 'catchment', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.08 } },
      { id: 'catchment-edge', type: 'line', source: 'catchment', paint: { 'line-color': ['get', 'color'], 'line-width': 1.5, 'line-dasharray': [2, 2], 'line-opacity': 0.7 } },
      { id: 'preview', type: 'line', source: 'preview', paint: { 'line-color': ['get', 'color'], 'line-width': 4, 'line-dasharray': [1.5, 1.2], 'line-opacity': 0.85 } },
      // WEB-016, UI-018: bend points, on the selected line only, as small faint dots that read as handles, not stops.
      { id: 'proposal-bends', type: 'circle', source: 'proposal', filter: ['==', ['get', 'kind'], 'bend'], paint: { 'circle-radius': 2.5, 'circle-color': M.bend, 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 1, 'circle-stroke-opacity': 0.7 } },
      // UI-018: stations are the strongest point marks, wider than the line they sit on, with a thick ring in its colour.
      { id: 'proposal-stations', type: 'circle', source: 'proposal', filter: ['==', ['get', 'kind'], 'station'], paint: { 'circle-radius': ['case', ['in', ['get', 'mode'], ['literal', ['tram', 'brt', 'cable']]], 5, 7], 'circle-color': M.surface, 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 3 } },
    ],
  };
}
