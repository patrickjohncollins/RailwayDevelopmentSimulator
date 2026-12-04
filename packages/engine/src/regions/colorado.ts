// Colorado demo region. Hand-entered approximations, not OpenStreetMap data (see docs/data-sources.md).
// Populations, elevations (m) and visitor multipliers are placeholders.
import { rangesTerrain, type Place, type Railway, type Region, type TerrainRange } from '../index.ts';

const PLACES: Place[] = ([
  ['den', 'Denver', -104.99, 39.74, 715000, 1609, 0.3], ['dia', 'Denver Airport', -104.67, 39.86, 60000, 1650, 0],
  ['aur', 'Aurora', -104.83, 39.73, 390000, 1650, 0], ['lak', 'Lakewood', -105.08, 39.70, 156000, 1660, 0],
  ['gol', 'Golden', -105.22, 39.76, 20000, 1730, 0.3], ['bou', 'Boulder', -105.27, 40.01, 105000, 1655, 0.3],
  ['lon', 'Longmont', -105.10, 40.17, 100000, 1520, 0], ['lov', 'Loveland', -105.07, 40.40, 76000, 1530, 0],
  ['foc', 'Fort Collins', -105.08, 40.59, 170000, 1525, 0.1], ['gre', 'Greeley', -104.71, 40.42, 108000, 1430, 0],
  ['cas', 'Castle Rock', -104.86, 39.37, 75000, 1890, 0], ['cos', 'Colorado Springs', -104.82, 38.83, 480000, 1840, 0.2],
  ['pue', 'Pueblo', -104.61, 38.25, 111000, 1430, 0], ['wop', 'Woodland Park', -105.06, 38.99, 8000, 2580, 0.5],
  ['can', 'Cañon City', -105.24, 38.44, 17000, 1630, 0.5], ['ids', 'Idaho Springs', -105.51, 39.74, 1800, 2300, 2],
  ['geo', 'Georgetown', -105.70, 39.71, 1100, 2600, 1.5], ['sil', 'Silverthorne', -106.07, 39.63, 5000, 2650, 2],
  ['key', 'Keystone', -105.97, 39.60, 1300, 2830, 4], ['fri', 'Frisco', -106.10, 39.57, 3000, 2770, 2],
  ['bre', 'Breckenridge', -106.04, 39.48, 5100, 2925, 4], ['cop', 'Copper Mountain', -106.15, 39.50, 400, 2960, 6],
  ['vai', 'Vail', -106.37, 39.64, 4900, 2500, 4], ['avo', 'Avon', -106.52, 39.63, 6000, 2280, 2.5],
  ['eag', 'Eagle', -106.83, 39.66, 7000, 1990, 0.5], ['gws', 'Glenwood Springs', -107.32, 39.55, 10000, 1760, 2],
  ['rif', 'Rifle', -107.78, 39.53, 10000, 1630, 0.2], ['asp', 'Aspen', -106.82, 39.19, 7000, 2410, 4],
  ['lea', 'Leadville', -106.29, 39.25, 2600, 3094, 1], ['fai', 'Fairplay', -106.00, 39.22, 700, 3030, 1],
  ['bvi', 'Buena Vista', -106.13, 38.84, 2900, 2430, 1.5], ['sal', 'Salida', -105.99, 38.53, 5700, 2140, 1.5],
  ['wip', 'Winter Park', -105.78, 39.89, 1000, 2740, 4], ['gra', 'Granby', -105.94, 40.09, 2100, 2430, 1.5],
  ['kre', 'Kremmling', -106.39, 40.06, 1500, 2240, 0.5], ['ste', 'Steamboat Springs', -106.83, 40.48, 13000, 2050, 2.5],
  ['est', 'Estes Park', -105.52, 40.38, 5900, 2290, 3],
] as const).map(([id, n, lon, lat, pop, el, vis]) => ({ id, n, lon, lat, pop, el, vis }));

/** Mountain ranges as Gaussian bumps: lon, lat, spread in degrees (x, y), height 0..1, label. Placeholders. */
export const RANGES: TerrainRange[] = [
  [-105.66, 39.95, 0.17, 0.62, 1, 'Front Range'], [-105.62, 39.45, 0.2, 0.3, 0.8, ''], [-106.2, 39.95, 0.13, 0.35, 0.8, 'Gore Range'],
  [-106.12, 39.33, 0.11, 0.32, 1, 'Tenmile and Mosquito'], [-106.42, 38.95, 0.12, 0.5, 1, 'Sawatch Range'], [-107.0, 39.1, 0.18, 0.25, 0.95, 'Elk Mountains'],
  [-107.25, 39.95, 0.28, 0.2, 0.6, 'Flat Tops'], [-105.05, 38.82, 0.1, 0.11, 0.9, 'Pikes Peak'], [-106.6, 40.55, 0.1, 0.35, 0.6, 'Park Range'],
  [-105.75, 40.4, 0.2, 0.18, 0.8, ''], [-105.3, 38.1, 0.1, 0.18, 0.6, 'Wet Mountains'],
];

const terrain = rangesTerrain(RANGES);

/** CAL-003: seasonal profile per town. Placeholder assignments; CAL-008 fits the profiles themselves, not which town uses which. */
export const PROFILE_OF: Record<string, string> = {
  den: 'commute', aur: 'commute', lak: 'commute', gol: 'commute', bou: 'commute', lon: 'commute', lov: 'commute', foc: 'commute',
  gre: 'commute', cas: 'commute', cos: 'commute', pue: 'commute', dia: 'intercity',
  ids: 'resort', geo: 'resort', sil: 'resort', key: 'resort', fri: 'resort', bre: 'resort', cop: 'resort', vai: 'resort', avo: 'resort',
  gws: 'resort', asp: 'resort', bvi: 'resort', sal: 'resort', wip: 'resort', gra: 'resort', ste: 'resort', est: 'resort',
};
for (const p of PLACES) p.prof = PROFILE_OF[p.id] ?? 'flat'; // every place gets one, so all places keep one object shape (WEB-013)

const byId = Object.fromEntries(PLACES.map((p) => [p.id, p]));
const P = (id: string): [number, number] => [byId[id].lon, byId[id].lat];

const RAILWAYS: Railway[] = [
  { n: 'BNSF Front Range (freight)', k: 'main', p: [P('foc'), P('lov'), P('lon'), [-105.05, 39.95], P('den')] },
  { n: 'Joint Line (freight)', k: 'main', p: [P('den'), [-104.92, 39.55], P('cas'), [-104.88, 39.1], P('cos'), [-104.7, 38.5], P('pue')] },
  { n: 'UP Greeley Sub (freight)', k: 'main', p: [P('gre'), [-104.78, 40.1], [-104.92, 39.85], P('den')] },
  { n: 'Moffat Route (California Zephyr)', k: 'main', p: [P('den'), [-105.18, 39.88], [-105.48, 39.93], [-105.64, 39.91], P('wip'), P('gra'), P('kre'), [-106.7, 39.87], [-107.07, 39.65], P('gws'), P('rif')] },
  { n: 'Craig Branch (freight)', k: 'main', p: [[-106.7, 39.87], [-106.82, 40.2], P('ste')] },
  { n: 'Tennessee Pass Line (dormant)', k: 'disused', p: [[-107.07, 39.65], P('eag'), P('avo'), [-106.43, 39.59], [-106.31, 39.36], P('lea'), P('bvi'), P('sal'), P('can'), P('pue')] },
  { n: 'Georgetown Loop (heritage)', k: 'heritage', p: [P('geo'), [-105.73, 39.70]] },
  { n: 'RTD A Line', k: 'urban', p: [P('den'), [-104.8, 39.79], P('dia')] },
  { n: 'RTD W Line', k: 'urban', p: [P('den'), P('lak'), [-105.16, 39.73], P('gol')] },
  { n: 'RTD B Line', k: 'urban', p: [P('den'), [-105.03, 39.86]] },
  { n: 'RTD R Line', k: 'urban', p: [[-104.88, 39.6], [-104.85, 39.68], P('aur'), [-104.79, 39.76]] },
  { n: 'RTD light rail south', k: 'urban', p: [P('den'), [-104.99, 39.66], [-104.92, 39.58], [-104.88, 39.55]] },
];

// SIM-041: the sketched railways here are approximate polylines, so the built-in region keeps SIM-003's original 3 km
export const COLORADO: Region = { id: 'colorado', name: 'Colorado', places: PLACES, railways: RAILWAYS, terrain, corridorKm: 3 };
