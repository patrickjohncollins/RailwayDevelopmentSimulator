// Builds an official places file (spec 004, DATA-013) for Switzerland: every current municipality with its
// BFS number, position and latest population, as Wikidata holds them. Wikidata's Swiss municipal populations
// come from the Federal Statistical Office (BFS); Wikidata itself is CC0. Decision 0066.
//
// Usage: node data/scripts/swiss-places.mjs query                prints the SPARQL query
//        node data/scripts/swiss-places.mjs <results.json> -o <out.json>
// The results come from https://query.wikidata.org/sparql with Accept: application/sparql-results+json.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** DATA-013: current Swiss municipalities (Q70208, not dissolved) with BFS number, coordinates, populations, their names and official name (P1448). */
export const QUERY = `SELECT ?item ?bfs ?coord ?pop ?date ?label ?official WHERE {
  ?item wdt:P31 wd:Q70208; wdt:P771 ?bfs; wdt:P625 ?coord; p:P1082 ?ps.
  FILTER NOT EXISTS { ?item wdt:P576 [] }
  ?ps ps:P1082 ?pop.
  OPTIONAL { ?ps pq:P585 ?date }
  OPTIONAL { ?item rdfs:label ?label. FILTER(LANG(?label) IN ("de", "fr", "it", "rm")) }
  OPTIONAL { ?item wdt:P1448 ?official }
}`;

/** DATA-013: the names a municipality may go by in OSM: each label, and each without a canton suffix such as " (SG)" or split at "/". */
export function nameVariants(labels) {
  const out = [];
  const add = (n) => { const t = n.trim(); if (t && !out.includes(t)) out.push(t); };
  for (const l of labels) {
    add(l);
    const bare = l.replace(/\s*\([^)]*\)\s*$/, '');
    add(bare);
    if (bare.includes('/')) bare.split('/').forEach(add);
  }
  return out;
}

/** DATA-013: one place per BFS number, with the population of the latest dated statement (undated ones only if none is dated). */
export function swissPlaces(results) {
  const by = new Map();
  for (const b of results?.results?.bindings ?? []) {
    const bfs = b.bfs?.value, m = /^Point\(([-\d.eE]+) ([-\d.eE]+)\)$/.exec(b.coord?.value ?? ''), pop = Number(b.pop?.value);
    if (!bfs || !/^\d{1,4}$/.test(bfs) || !m || !Number.isFinite(pop)) continue;
    let p = by.get(bfs);
    if (!p) by.set(bfs, (p = { bfs, lon: +m[1], lat: +m[2], pop: null, date: '', labels: [], official: [] }));
    const date = b.date?.value ?? '';
    if (p.pop === null || date > p.date) { p.pop = Math.round(pop); p.date = date; }
    const l = b.label?.value;
    if (l && !p.labels.includes(l)) p.labels.push(l);
    const o = b.official?.value;
    if (o && !p.official.includes(o)) p.official.push(o);
  }
  const places = [];
  let vintage = '';
  for (const p of by.values()) {
    if (!(p.pop > 0) || !p.labels.length) continue;
    const names = nameVariants([...p.official.sort(), ...p.labels]); // the official name first, so an added place shows it
    places.push({ id: `bfs/${p.bfs}`, n: names[0], ...(names.length > 1 ? { alt: names.slice(1) } : {}), kind: 'municipality',
      lon: Math.round(p.lon * 1e5) / 1e5, lat: Math.round(p.lat * 1e5) / 1e5, pop: p.pop });
    if (p.date.slice(0, 4) > vintage) vintage = p.date.slice(0, 4);
  }
  places.sort((a, b) => b.pop - a.pop || a.n.localeCompare(b.n));
  return {
    source: 'bfs', label: 'Swiss Federal Statistical Office (BFS), via Wikidata', vintage,
    license: 'CC0 (Wikidata); BFS figures, free use with the source named', variable: 'P1082 population, latest dated value', places,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv[0] === 'query') { console.log(QUERY); process.exit(0); }
  const o = argv.indexOf('-o');
  if (o < 0 || !argv[0] || argv[0] === '-o') { console.error('Usage: swiss-places.mjs query | <results.json> -o <out.json>'); process.exit(2); }
  const result = swissPlaces(JSON.parse(readFileSync(argv[0], 'utf8')));
  if (result.places.length < 1000) throw new Error(`Only ${result.places.length} Swiss municipalities found; expected about 2,100`);
  writeFileSync(argv[o + 1], JSON.stringify(result));
  console.log(`${result.places.length} Swiss municipalities, populations up to ${result.vintage}`);
  console.log(`Largest: ${result.places.slice(0, 5).map((p) => `${p.n} ${p.pop.toLocaleString('en-US')}`).join(', ')}`);
}
