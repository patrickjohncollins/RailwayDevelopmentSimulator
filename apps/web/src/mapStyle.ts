// MapLibre style: self-hosted Protomaps basemap (WEB-002), OSM railways and stations (WEB-005, WEB-006), population spikes (WEB-017).
import type { StyleSpecification, LayerSpecification, ExpressionSpecification } from 'maplibre-gl';
import { layers, namedFlavor } from '@protomaps/basemaps';

export const OSM_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';
const PROTOMAPS_ATTRIBUTION = '<a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a>';

export const RAIL_COLORS = {
  main: '#13242e', branch: '#4d5d66', light_rail: '#7a3fa0', tram: '#b0306a', subway: '#2a59a8',
  disused: '#a8551b', abandoned: '#a8551b', heritage: '#6b4a2b', other: '#8a8f93',
};

export const SPIKE_COLORS = { counted: '#c2410c', est: '#9aa0a6' };

const kind = (...k: string[]): ExpressionSpecification => ['in', ['get', 'kind'], ['literal', k]];
const width = (z6: number, z14: number): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], 6, z6, 14, z14];

function railLayers(): LayerSpecification[] {
  const line = (id: string, filter: ExpressionSpecification, paint: Record<string, unknown>, minzoom = 0): LayerSpecification =>
    ({ id, type: 'line', source: 'rail', 'source-layer': 'rail', minzoom, filter, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint } as LayerSpecification);
  return [
    line('rail-abandoned', kind('abandoned'), { 'line-color': RAIL_COLORS.abandoned, 'line-width': width(0.8, 1.6), 'line-opacity': 0.55, 'line-dasharray': [0.5, 2.5] }, 9),
    line('rail-other', ['!', kind('main', 'branch', 'siding', 'urban', 'disused', 'abandoned', 'heritage')], { 'line-color': RAIL_COLORS.other, 'line-width': width(0.8, 2), 'line-dasharray': [3, 2] }, 10),
    line('rail-siding', kind('siding'), { 'line-color': RAIL_COLORS.branch, 'line-width': width(0.5, 1.2), 'line-opacity': 0.7 }, 12),
    line('rail-disused', kind('disused'), { 'line-color': RAIL_COLORS.disused, 'line-width': width(1, 2.5), 'line-dasharray': [3, 2] }),
    line('rail-heritage', kind('heritage'), { 'line-color': RAIL_COLORS.heritage, 'line-width': width(1, 2.5), 'line-dasharray': [1, 1.5] }),
    line('rail-branch', kind('branch'), { 'line-color': RAIL_COLORS.branch, 'line-width': width(1, 2.5) }),
    line('rail-main', kind('main'), { 'line-color': RAIL_COLORS.main, 'line-width': width(1.6, 4) }),
    line('rail-urban', kind('urban'), {
      'line-color': ['match', ['get', 'railway'], 'tram', RAIL_COLORS.tram, 'subway', RAIL_COLORS.subway, RAIL_COLORS.light_rail],
      'line-width': width(1.2, 3.5),
    }),
    {
      id: 'stations', type: 'circle', source: 'rail', 'source-layer': 'stations', minzoom: 9,
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2.5, 14, 5], 'circle-color': '#ffffff', 'circle-stroke-color': RAIL_COLORS.main, 'circle-stroke-width': 1.5 },
    },
    {
      id: 'station-labels', type: 'symbol', source: 'rail', 'source-layer': 'stations', minzoom: 11,
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1], 'text-anchor': 'top', 'text-optional': true },
      paint: { 'text-color': RAIL_COLORS.main, 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 },
    },
  ];
}

/** Absolute URL for a file served next to the app, so it works from any GitHub Pages path. */
export const asset = (path: string) => new URL(path, document.baseURI).href;

export function buildStyle(): StyleSpecification {
  const base = layers('protomaps', namedFlavor('light'), { lang: 'en' }).filter((l) => !('layout' in l && l.layout && 'icon-image' in l.layout));
  return {
    version: 8,
    glyphs: asset('fonts/') + '{fontstack}/{range}.pbf',
    sources: {
      protomaps: { type: 'vector', url: 'pmtiles://' + asset('data/basemap.pmtiles'), attribution: `${PROTOMAPS_ATTRIBUTION} ${OSM_ATTRIBUTION}` },
      rail: { type: 'vector', url: 'pmtiles://' + asset('data/rail.pmtiles'), attribution: OSM_ATTRIBUTION },
      towns: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      spikes: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      proposal: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      preview: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      ...base,
      ...railLayers(),
      { id: 'towns', type: 'circle', source: 'towns', paint: { 'circle-radius': ['interpolate', ['linear'], ['sqrt', ['get', 'pop']], 20, 2.5, 850, 10], 'circle-color': '#ffffff', 'circle-stroke-color': '#13242e', 'circle-stroke-width': 1.2, 'circle-opacity': 0.9 } },
      { id: 'town-labels', type: 'symbol', source: 'towns', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Medium'], 'text-size': ['interpolate', ['linear'], ['get', 'pop'], 500, 11, 500000, 15], 'text-offset': [0.6, -0.6], 'text-anchor': 'bottom-left', 'symbol-sort-key': ['-', 0, ['get', 'pop']], 'text-optional': true }, paint: { 'text-color': '#13242e', 'text-halo-color': '#fbfbf2', 'text-halo-width': 1.8 } },
      // WEB-017: heights from the ground (base 0), so columns stand on terrain if it is added later.
      { id: 'spikes', type: 'fill-extrusion', source: 'spikes', layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': ['case', ['get', 'est'], SPIKE_COLORS.est, SPIKE_COLORS.counted], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.85 } },
      { id: 'proposal-casing', type: 'line', source: 'proposal', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': ['+', ['get', 'width'], 3] } },
      { id: 'proposal-lines', type: 'line', source: 'proposal', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-opacity': ['case', ['get', 'dim'], 0.5, 1] } },
      { id: 'preview', type: 'line', source: 'preview', paint: { 'line-color': ['get', 'color'], 'line-width': 4, 'line-dasharray': [1.5, 1.2], 'line-opacity': 0.85 } },
      // WEB-016: bend points, shown on the selected line only.
      { id: 'proposal-bends', type: 'circle', source: 'proposal', filter: ['==', ['get', 'kind'], 'bend'], paint: { 'circle-radius': 4, 'circle-color': 'rgba(255,255,255,0.6)', 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 1.5 } },
      { id: 'proposal-stations', type: 'circle', source: 'proposal', filter: ['==', ['get', 'kind'], 'station'], paint: { 'circle-radius': ['case', ['==', ['get', 'mode'], 'tram'], 4, 5.5], 'circle-color': '#ffffff', 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 2.5 } },
    ],
  };
}
