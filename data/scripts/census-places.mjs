// Builds an official places file (spec 004, DATA-013) from the US Census Bureau's 2020 redistricting data
// (PL 94-171): the geographic header file of each state's release, which holds every geography's name,
// internal point and total population (POP100, the same count as table P1_001N). No API key is needed.
// Census data is in the public domain.
//
// Usage: node data/scripts/census-places.mjs <cogeo2020.pl> [<another state's geo file> ...] -o <out.json>
// The file comes from
//   https://www2.census.gov/programs-surveys/decennial/2020/data/01-Redistricting_File--PL_94-171/Colorado/co2020.pl.zip
import { readFileSync, writeFileSync } from 'node:fs';

// Legal suffixes the Census appends to place names, longest first. DATA-013
const SUFFIXES = [
  ['city and borough', 'city'], ['consolidated government (balance)', 'city'], ['metropolitan government (balance)', 'city'],
  ['metro government (balance)', 'city'], ['unified government (balance)', 'city'], ['urban county', 'city'],
  ['zona urbana', 'place'], ['comunidad', 'place'], ['municipality', 'place'], ['borough', 'place'],
  ['village', 'village'], ['city', 'city'], ['town', 'town'], ['CDP', 'cdp'],
];

/** Splits a Census NAME such as "Cañon City city" or "Cañon City city, Colorado" into { n, kind }. DATA-013 */
export function parseCensusName(name) {
  const base = String(name).replace(/,[^,]*$/, '').trim();
  for (const [suffix, kind] of SUFFIXES) {
    if (base.endsWith(' ' + suffix)) return { n: base.slice(0, -suffix.length - 1).trim(), kind };
  }
  return { n: base, kind: 'place' };
}

// 2020 PL geographic header: pipe-separated, no header row. SUMLEV, GEOCOMP and GEOID are fields 3, 5 and 9;
// the record ends with ... NAME, FUNCSTAT, GCUNI, POP100, HU100, INTPTLAT, INTPTLON, LSADC, PARTFLAG, UGA.
const PLACE_SUMLEV = '160';
const FROM_END = { NAME: 10, POP100: 7, INTPTLAT: 5, INTPTLON: 4 };

/** Reads place rows (summary level 160, whole geography) from 2020 PL geographic header text. DATA-013 */
export function parsePlGeo(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const f = line.split('|');
    if (f[2] !== PLACE_SUMLEV || f[4] !== '00') continue;
    const at = (k) => f[f.length - FROM_END[k]];
    const m = /US(\d{7})$/.exec(f[8]), pop = Number(at('POP100')), lat = Number(at('INTPTLAT')), lon = Number(at('INTPTLON'));
    if (!m || !Number.isInteger(pop) || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) {
      throw new Error(`Unexpected 2020 PL geographic header layout: ${line.slice(0, 300)}`);
    }
    out.push({ geoid: m[1], name: at('NAME'), pop, lon, lat });
  }
  return out;
}

/** Turns PL place rows into a DATA-013 official places file, sorted by falling population. */
export function censusPlaces(rows) {
  const places = [];
  for (const r of rows) {
    if (!(r.pop > 0)) continue; // DATA-013: no population
    const { n, kind } = parseCensusName(r.name);
    places.push({ id: `census/${r.geoid}`, n, kind, lon: Math.round(r.lon * 1e5) / 1e5, lat: Math.round(r.lat * 1e5) / 1e5, pop: r.pop });
  }
  places.sort((a, b) => b.pop - a.pop || a.n.localeCompare(b.n));
  return {
    source: 'census2020', label: 'US Census 2020', vintage: '2020',
    license: 'Public domain (US Census Bureau)', variable: 'POP100 (P1_001N)', places,
  };
}

/** The geo files are UTF-8; fall back to Latin-1 if a file does not decode cleanly. */
function readText(path) {
  const buf = readFileSync(path), utf8 = buf.toString('utf8');
  return utf8.includes('�') ? buf.toString('latin1') : utf8;
}

function main(argv) {
  const o = argv.indexOf('-o');
  const out = o >= 0 ? argv[o + 1] : null;
  const files = argv.filter((_, i) => i !== o && i !== o + 1);
  if (!out || !files.length) {
    console.error('Usage: census-places.mjs <xxgeo2020.pl> [...] -o <out.json>');
    process.exit(2);
  }
  const result = censusPlaces(files.flatMap((f) => parsePlGeo(readText(f))));
  if (!result.places.length) throw new Error('No places found in the 2020 PL geographic header files');
  writeFileSync(out, JSON.stringify(result));
  const kinds = {};
  for (const p of result.places) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
  console.log(`${result.places.length} Census places: ${Object.entries(kinds).map(([k, v]) => `${v} ${k}`).join(', ')}`);
  console.log(`Largest: ${result.places.slice(0, 5).map((p) => `${p.n} ${p.pop.toLocaleString('en-US')}`).join(', ')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
