// Builds an official places file (spec 004, DATA-013) from the US Census Bureau's 2020 decennial census:
//   positions from the 2020 Gazetteer place file (tab-separated, one row per incorporated place or CDP),
//   populations from the 2020 redistricting data API (variable P1_001N), joined by the 7-digit GEOID.
// Census data is in the public domain.
//
// Usage: node data/scripts/census-places.mjs <2020_Gaz_place_national.txt> <pl-state.json> [<pl-state2.json> ...] -o <out.json>
// The API file is the JSON from
//   https://api.census.gov/data/2020/dec/pl?get=NAME,P1_001N&for=place:*&in=state:08
import { readFileSync, writeFileSync } from 'node:fs';

// Legal suffixes the Census appends to place names, longest first. DATA-013
const SUFFIXES = [
  ['city and borough', 'city'], ['consolidated government (balance)', 'city'], ['metropolitan government (balance)', 'city'],
  ['metro government (balance)', 'city'], ['unified government (balance)', 'city'], ['urban county', 'city'],
  ['zona urbana', 'place'], ['comunidad', 'place'], ['municipality', 'place'], ['borough', 'place'],
  ['village', 'village'], ['city', 'city'], ['town', 'town'], ['CDP', 'cdp'],
];

/** Splits a Census NAME such as "Cañon City city, Colorado" into { n: "Cañon City", kind: "city" }. DATA-013 */
export function parseCensusName(name) {
  const base = String(name).replace(/,[^,]*$/, '').trim();
  for (const [suffix, kind] of SUFFIXES) {
    if (base.endsWith(' ' + suffix)) return { n: base.slice(0, -suffix.length - 1).trim(), kind };
  }
  return { n: base, kind: 'place' };
}

/** Reads the Gazetteer's tab-separated text into a map of GEOID → [lon, lat]. Columns are found by header name. */
export function parseGazetteer(text) {
  const rows = text.split(/\r?\n/).filter((l) => l.trim());
  const head = rows[0].split('\t').map((h) => h.trim().toUpperCase());
  const iId = head.indexOf('GEOID'), iLat = head.indexOf('INTPTLAT'), iLon = head.indexOf('INTPTLONG');
  if (iId < 0 || iLat < 0 || iLon < 0) throw new Error('Gazetteer file needs GEOID, INTPTLAT and INTPTLONG columns');
  const out = new Map();
  for (const r of rows.slice(1)) {
    const c = r.split('\t');
    const lon = parseFloat(c[iLon]), lat = parseFloat(c[iLat]);
    if (Number.isFinite(lon) && Number.isFinite(lat)) out.set(c[iId].trim(), [lon, lat]);
  }
  return out;
}

/** Joins Gazetteer positions with API populations into DATA-013 places, sorted by falling population. */
export function censusPlaces(gazetteer, apiTables) {
  const places = [];
  for (const table of apiTables) {
    const [head, ...rows] = table;
    const iName = head.indexOf('NAME'), iPop = head.indexOf('P1_001N'), iState = head.indexOf('state'), iPlace = head.indexOf('place');
    if (iName < 0 || iPop < 0 || iState < 0 || iPlace < 0) throw new Error('API table needs NAME, P1_001N, state and place columns');
    for (const r of rows) {
      const geoid = String(r[iState]).padStart(2, '0') + String(r[iPlace]).padStart(5, '0');
      const pos = gazetteer.get(geoid), pop = parseInt(r[iPop], 10);
      if (!pos || !(pop > 0)) continue; // DATA-013: missing from either file, or no population
      const { n, kind } = parseCensusName(r[iName]);
      places.push({ id: `census/${geoid}`, n, kind, lon: Math.round(pos[0] * 1e5) / 1e5, lat: Math.round(pos[1] * 1e5) / 1e5, pop });
    }
  }
  places.sort((a, b) => b.pop - a.pop || a.n.localeCompare(b.n));
  return {
    source: 'census2020', label: 'US Census 2020', vintage: '2020',
    license: 'Public domain (US Census Bureau)', variable: 'P1_001N', places,
  };
}

function main(argv) {
  const o = argv.indexOf('-o');
  const out = o >= 0 ? argv[o + 1] : null;
  const files = argv.filter((_, i) => i !== o && i !== o + 1);
  if (!out || files.length < 2) {
    console.error('Usage: census-places.mjs <gazetteer.txt> <pl-state.json> [...] -o <out.json>');
    process.exit(2);
  }
  const gaz = parseGazetteer(readFileSync(files[0], 'latin1'));
  const tables = files.slice(1).map((f) => {
    const text = readFileSync(f, 'utf8');
    try { return JSON.parse(text); } catch { throw new Error(`${f} is not JSON. It starts: ${text.slice(0, 600)}`); }
  });
  const result = censusPlaces(gaz, tables);
  writeFileSync(out, JSON.stringify(result));
  const kinds = {};
  for (const p of result.places) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
  console.log(`${result.places.length} Census places: ${Object.entries(kinds).map(([k, v]) => `${v} ${k}`).join(', ')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
