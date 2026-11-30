// UI-022: railway colours for the light and dark basemaps. DOM-free so tests can import it.
export type RailColors = Record<'main' | 'branch' | 'light_rail' | 'tram' | 'subway' | 'disused' | 'abandoned' | 'heritage' | 'other' | 'construction' | 'proposed', string>;

export const RAIL_COLORS: RailColors = {
  main: '#13242e', branch: '#4d5d66', light_rail: '#7a3fa0', tram: '#b0306a', subway: '#2a59a8',
  disused: '#a8551b', abandoned: '#a8551b', heritage: '#6b4a2b', other: '#8a8f93',
  construction: '#d97706', proposed: '#0e7490', // SVC-014
};
/** UI-022: the same roles, light enough to read on the dark basemap. */
export const RAIL_COLORS_DARK: RailColors = {
  main: '#d5e1e6', branch: '#93a6af', light_rail: '#c79be6', tram: '#f08cb8', subway: '#8fb3ef',
  disused: '#e0a070', abandoned: '#c98552', heritage: '#c9a27a', other: '#7f8b90',
  construction: '#f59e0b', proposed: '#38bdf8',
};
export const railColors = (dark: boolean): RailColors => (dark ? RAIL_COLORS_DARK : RAIL_COLORS);
/** UI-022: town circles and labels on each basemap. */
export const townColors = (dark: boolean) => dark
  ? { fill: '#0d1c24', stroke: '#d5e1e6', text: '#e4edf1', halo: '#0d1c24' }
  : { fill: '#ffffff', stroke: '#13242e', text: '#13242e', halo: '#fbfbf2' };
/** UI-022: the map's own surfaces in each theme: station fills and line casings, viaduct casings, bend handles,
 * planned-project casings, population spikes, hillshade and the 3D sky. Dark values match the app's --bg and --rule tokens;
 * the rest are placeholders chosen by eye, not calibrated against a source. */
export const mapColors = (dark: boolean) => dark
  ? {
    surface: '#0d1c24', viaduct: '#93a6af', bend: 'rgba(13,28,36,0.6)', funded: '#0d1c24', projectOther: '#22404d',
    spikeCounted: '#f0883e', spikeEst: '#7f8b90',
    shadow: '#000000', highlight: '#4a6470', accent: '#0b1418', shade: 0.3,
    sky: '#0d1c24', horizon: '#22404d',
  }
  : {
    surface: '#ffffff', viaduct: '#13242e', bend: 'rgba(255,255,255,0.6)', funded: '#ffffff', projectOther: '#e8eef0',
    spikeCounted: '#c2410c', spikeEst: '#9aa0a6',
    shadow: '#4d4a40', highlight: '#ffffff', accent: '#6b665a', shade: 0.35,
    sky: '#cfe0e8', horizon: '#fbfbf2',
  };
