// Tests for region manifests, outlines, size guards and R2 pruning: specs/004-osm-data-pipeline DATA-017 and DATA-019, specs/005-web-app WEB-027.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkManifest, buildEnv, parsePoly, outline, areaKm2, basemapMaxZoom } from '../data/scripts/region-manifest.mjs';
import { prunePlan } from '../data/scripts/prune-r2.mjs';
import { regionFiles, REGION_ID } from '../apps/web/src/lib/dataFiles.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const manifests = readdirSync(join(root, 'data/regions')).filter((f) => f.endsWith('.json'));
const read = (f) => JSON.parse(readFileSync(join(root, 'data/regions', f), 'utf8'));

test('DATA-017 every region manifest is valid, named after its id, and its areas\' curated files exist', () => {
  assert.ok(manifests.length > 0);
  for (const f of manifests) {
    const m = read(f);
    assert.deepEqual(checkManifest(m), [], f);
    assert.equal(f, `${m.id}.json`);
    for (const a of m.areas) if (a.curated) JSON.parse(readFileSync(join(root, 'data/curated', `${a.curated}.json`), 'utf8'));
  }
});

test('DATA-017 the areas\' curated files are joined, feeds once and the first area winning', async () => {
  const { mergeCurated } = await import('../data/scripts/merge-curated.mjs');
  const co = JSON.parse(readFileSync(join(root, 'data/curated/colorado.json'), 'utf8'));
  const wy = JSON.parse(readFileSync(join(root, 'data/curated/wyoming.json'), 'utf8'));
  const { curated, clashes } = mergeCurated('colorado-neighbours', [co, wy, { gtfs: [co.gtfs[0]], visitors: { Denver: 9 } }]);
  assert.equal(curated.region, 'colorado-neighbours');
  assert.equal(curated.gtfs.length, co.gtfs.length);
  assert.equal(curated.projects.length, co.projects.length + wy.projects.length);
  assert.equal(curated.visitors.Denver, co.visitors.Denver);
  assert.equal(curated.visitors.Jackson, 4);
  assert.equal(curated.ranges.length, co.ranges.length + wy.ranges.length);
  assert.deepEqual(clashes, ['visitors.Denver']);
  // DATA-010: SIM-038 commuters and SIM-039 parking minutes survive the merge
  assert.deepEqual(curated.commuters.Aspen, co.commuters.Aspen);
  assert.equal(curated.parking.Aspen, co.parking.Aspen);
  const workflow = readFileSync(join(root, '.github/workflows/data-region.yml'), 'utf8');
  assert.doesNotMatch(workflow, /data\/curated\/\$REGION/);
  assert.match(workflow, /merge-curated\.mjs "\$REGION" build\/curated\.json \$CURATED_FILES/);
});

test('DATA-017 SVC-001 SVC-021 the neighbouring states region joins all seven neighbours, with a curated Cheyenne link and local feeds in place of hand-entered lines', () => {
  const m = read('colorado-neighbours.json');
  assert.deepEqual(m.areas.map((a) => a.name), ['Colorado', 'Wyoming', 'Utah', 'New Mexico', 'Arizona', 'Kansas', 'Nebraska', 'Oklahoma']);
  assert.equal(buildEnv(m).CENSUS_STATES, 'Colorado:co,Wyoming:wy,Utah:ut,New_Mexico:nm,Arizona:az,Kansas:ks,Nebraska:ne,Oklahoma:ok');
  // SVC-001, decision 0061: the local feeds are used, and no hand-entered line duplicates them (SVC-021).
  const ids = [];
  for (const slug of ['utah', 'new-mexico', 'arizona', 'kansas', 'nebraska', 'oklahoma']) {
    const c = JSON.parse(readFileSync(join(root, 'data/curated', `${slug}.json`), 'utf8'));
    for (const f of c.gtfs) { assert.notEqual(f.publishDerived, false, f.id); assert.match(f.terms, /^https?:\/\//); assert.match(f.url, /^https:\/\//); ids.push(f.id); }
    if (c.gtfs.length) assert.ok(!(c.projects ?? []).some((p) => p.status === 'existing'), `${slug} still has hand-entered lines`);
  }
  assert.deepEqual(ids.sort(), ['riometro', 'suntran', 'uta', 'valleymetro']);
  const wy = JSON.parse(readFileSync(join(root, 'data/curated/wyoming.json'), 'utf8'));
  assert.deepEqual(wy.gtfs, []);
  assert.ok(wy.projects.some((p) => p.stops.includes('Cheyenne') && p.stops.includes('Fort Collins')));
});

test('DATA-017 a bad manifest is refused before any download', () => {
  const good = read('colorado.json');
  assert.deepEqual(checkManifest({ ...good, id: 'Colorado!' }), ['id must be lowercase letters, digits and hyphens']);
  assert.deepEqual(checkManifest({ ...good, areas: [] }), ['areas must list at least one area']);
  const bad = { ...good, areas: [{ ...good.areas[0], extract: 'https://x.org/a.pbf; rm -rf /', census: 'co', tmas: { fips: '8', code: 'CO' } }] };
  assert.equal(checkManifest(bad).length, 3);
});

test('DATA-017 the build settings come from the manifest, joining every area', () => {
  const co = read('colorado.json');
  assert.deepEqual(buildEnv(co), {
    REGION: 'colorado', REGION_NAME: 'Colorado', EXTRACT_URLS: co.areas[0].extract, OUTLINE_URLS: co.areas[0].outline,
    CURATED_FILES: 'data/curated/colorado.json', CENSUS_STATES: 'Colorado:co', TMAS_STATES: '08:CO', TMAS_YEAR: '2025', CURRENCY: '', SWISS_PLACES: '',
  });
  const two = { ...co, id: 'two', name: 'Two', areas: [co.areas[0], { name: 'Wyoming', extract: 'https://e.org/wyoming-latest.osm.pbf', outline: 'https://e.org/wyoming.poly', census: 'Wyoming:wy' }] };
  const env = buildEnv(two);
  assert.equal(env.EXTRACT_URLS.split(' ').length, 2);
  assert.equal(env.CENSUS_STATES, 'Colorado:co,Wyoming:wy');
  const workflow = readFileSync(join(root, '.github/workflows/data-region.yml'), 'utf8');
  assert.match(workflow, /region-manifest\.mjs env "\$MANIFEST"/);
  assert.match(workflow, /osmium merge \$PBFS/);
  assert.match(workflow, /pmtiles extract [^\n]*\n\s*--region=build\/outline\.geojson/);
});

const POLY = `colorado
1
   -109.1 36.9
   -102.0 36.9
   -102.0 41.1
   -109.1 41.1
END
!2
   -105 39
   -104 39
   -104 40
END
END
`;

test('DATA-017 outlines are read from Geofabrik .poly files and joined, with a bounding box', () => {
  const p = parsePoly(POLY);
  assert.equal(p.length, 1);
  assert.equal(p[0].outer.length, 5); // closed
  assert.equal(p[0].holes.length, 1);
  const wy = parsePoly('wy\n1\n -111 41\n -104 41\n -104 45\n -111 45\n -111 41\nEND\nEND\n');
  const o = outline([p, wy]);
  assert.equal(o.geojson.geometry.type, 'MultiPolygon');
  assert.equal(o.geojson.geometry.coordinates.length, 2);
  assert.deepEqual(o.bbox, [-111, 36.9, -102, 45]);
});

test('DATA-019 large regions get a basemap to zoom 14', () => {
  const co = outline([parsePoly(POLY)]);
  const km2 = areaKm2(co.geojson);
  // About 7.1° by 4.2° at 39°N, less a 1° by 1° hole: roughly 270,000 km², Colorado's size.
  assert.ok(km2 > 250_000 && km2 < 290_000, String(km2));
  assert.equal(basemapMaxZoom(km2), 15);
  assert.equal(basemapMaxZoom(1_900_000), 14);
  const workflow = readFileSync(join(root, '.github/workflows/data-region.yml'), 'utf8');
  assert.match(workflow, /-gt 1900000000/);
});

test('WEB-027 R2 keeps each region\'s newest two releases, the served one and the new upload', () => {
  const all = ['data-colorado-20261001', 'data-colorado-20261101', 'data-colorado-20261127', 'data-colorado-20261127-r12', 'data-colorado-20261203',
    'data-colorado-neighbours-20261129', 'data-colorado-neighbours-20261130-r6', 'data-colorado-neighbours-20261201', 'other'];
  // The served release is among the newest two, so the one before it goes.
  let plan = prunePlan(all, 'data-colorado-neighbours-20261201', 'data-colorado-neighbours-20261201');
  assert.deepEqual(plan.keep, ['data-colorado-20261127-r12', 'data-colorado-20261203', 'data-colorado-neighbours-20261130-r6', 'data-colorado-neighbours-20261201']);
  assert.deepEqual(plan.remove, ['data-colorado-20261001', 'data-colorado-20261101', 'data-colorado-20261127', 'data-colorado-neighbours-20261129']);
  // A served release older than the newest two is kept as well; a rebuild sorts after its tag.
  plan = prunePlan(all, 'data-colorado-20261101', 'data-colorado-20261127-r12');
  assert.ok(plan.keep.includes('data-colorado-20261101') && plan.keep.includes('data-colorado-20261127-r12'));
  assert.deepEqual(plan.remove.filter((p) => p.startsWith('data-colorado-2')), ['data-colorado-20261001', 'data-colorado-20261127']);
  // Never deletes the served prefix or the upload, and leaves prefixes that are not release tags alone.
  assert.deepEqual(prunePlan(['data-colorado-20261127', 'other'], 'data-colorado-20261127', 'data-colorado-20261127').remove, []);
  const workflow = readFileSync(join(root, '.github/workflows/data-region.yml'), 'utf8');
  assert.match(workflow, /prune-r2\.sh "\$SERVED" "\$PREFIX"/);
  assert.match(workflow, /git show FETCH_HEAD:apps\/web\/data-release\.json/);
});

test('DATA-017 the app takes its data file names from the served region id', () => {
  assert.equal(REGION_ID, 'colorado-neighbours');
  assert.ok(manifests.includes(`${REGION_ID}.json`));
  assert.deepEqual(regionFiles('two'), { region: 'region-two.json', services: 'services-two.json', elevation: 'elevation-two.dem' });
  const app = readFileSync(join(root, 'apps/web/src/App.tsx'), 'utf8');
  assert.doesNotMatch(app, /data\/[a-z]+-colorado\./);
});

test('WEB-028 large regions get a coarser elevation grid, so the file stays under 12 MB', async () => {
  const { gridPerDegree } = await import('../data/scripts/region-manifest.mjs');
  assert.equal(gridPerDegree([-109.06, 36.99, -102.04, 41.0]), 400); // Colorado keeps DATA-006's spacing
  assert.equal(gridPerDegree([-111.06, 36.99, -102.04, 45.01]), 300); // with Wyoming
  assert.equal(gridPerDegree([-114.82, 31.33, -94.43, 45.01]), 150); // with all seven neighbours
  for (const bbox of [[-109.06, 36.99, -102.04, 41.0], [-114.82, 31.33, -94.43, 45.01]]) {
    const k = gridPerDegree(bbox);
    assert.ok((Math.round((bbox[2] - bbox[0]) * k) + 1) * (Math.round((bbox[3] - bbox[1]) * k) + 1) <= 8_000_000);
  }
  const workflow = readFileSync(join(root, '.github/workflows/data-region.yml'), 'utf8');
  assert.match(workflow, /build-terrain\.py [^\n]*--grid-per-degree="\$GRID_PER_DEGREE"/);
});

test('WEB-028 DATA-006 the engine reads a coarser grid from its header', async () => {
  const E = await import('../packages/engine/src/index.ts');
  const w = 3, h = 2, pts = new Uint8Array(w * h * 2), v = new DataView(pts.buffer);
  [100, 10, 10, 200, 10, 10].forEach((d, i) => v.setInt16(i * 2, d, true)); // rows of first value then differences
  const g = E.parseElevationGrid({ west: -110, south: 30, east: -90, north: 45, w, h }, pts);
  assert.equal(E.elevationAt(g, -110, 45), 100);
  assert.equal(E.elevationAt(g, -90, 30), 220);
});

test('CAL-009 each state of a region gets its own fitted profiles, and a state without a fit keeps the built-in ones', async () => {
  const { placeStates, applyStateProfiles, convert } = await import('../data/scripts/osm-to-region.mjs');
  const E = await import('../packages/engine/src/index.ts');
  const official = { source: 'census2020', label: 'US Census 2020', places: [
    { id: 'census/0820000', n: 'Denver', lon: -104.99, lat: 39.74, pop: 715000 },
    { id: 'census/5613900', n: 'Cheyenne', lon: -104.82, lat: 41.14, pop: 65000 },
    { id: 'census/5640120', n: 'Jackson', lon: -110.76, lat: 43.48, pop: 10760 },
  ] };
  const places = [
    { n: 'Denver', lon: -104.99, lat: 39.74, prof: 'commute' },
    { n: 'Cheyenne', lon: -104.82, lat: 41.14, prof: 'commute' },
    { n: 'Jackson', lon: -110.76, lat: 43.48, prof: 'resort' },
    { n: 'Wellington', lon: -105.0, lat: 40.7 }, // nearest Census place is Denver's or Cheyenne's; no profile either way
  ];
  const states = placeStates(places, official);
  assert.deepEqual(places.map((p) => states.get(p)), ['08', '56', '56', '56']);
  const prof = (a, b, c, d, e) => ({ winterWeekend: a, winterWeekday: b, summerWeekend: c, summerWeekday: d, shoulderWeekday: e });
  const co = { state: '08', counters: 20, profiles: { commute: prof(0.8, 1, 0.8, 1, 1.05), resort: prof(2, 1.2, 1.4, 1, 0.6) } };
  const wy = { state: '56', counters: 8, profiles: { commute: prof(0.6, 0.9, 1.3, 1.2, 1) } };
  const profiles = applyStateProfiles(places, [co, wy], states);
  assert.deepEqual(Object.keys(profiles).sort(), ['commute.08', 'commute.56', 'resort.08']);
  assert.deepEqual(places.map((p) => p.prof), ['commute.08', 'commute.56', 'resort', undefined]);
  // Jackson keeps the built-in resort profile, since Wyoming's fit had none.
  const region = { places: [], railways: [], profiles };
  assert.deepEqual(E.seasonalFactors(places[2], region), E.seasonalFactors({ prof: 'resort' }, { places: [], railways: [] }));
  assert.notDeepEqual(E.seasonalFactors(places[1], region), E.seasonalFactors(places[0], region));
  // One fitted file keeps CAL-008's plain ids.
  const one = convert([], { id: 't', name: 'T', bbox: [-111, 36, -102, 45], fitted: [co] });
  assert.deepEqual(Object.keys(one.region.profiles), ['commute', 'resort']);
  assert.equal(buildEnv(read('colorado-neighbours.json')).TMAS_STATES, '08:CO 56:WY 49:UT 35:NM 04:AZ 20:KS 31:NE 40:OK');
  const workflow = readFileSync(join(root, '.github/workflows/data-region.yml'), 'utf8');
  assert.match(workflow, /for ENTRY in \$TMAS_STATES/);
});

test('DATA-013 DATA-014 Swiss municipalities come from Wikidata with their latest population and every name they go by', async () => {
  const { swissPlaces, nameVariants, QUERY } = await import('../data/scripts/swiss-places.mjs');
  const row = (bfs, lon, lat, pop, date, label) => ({ bfs: { value: bfs }, coord: { value: `Point(${lon} ${lat})` }, pop: { value: String(pop) }, ...(date ? { date: { value: date } } : {}), ...(label ? { label: { value: label } } : {}) });
  const r = swissPlaces({ results: { bindings: [
    row('371', 7.25, 47.14, 50000, '2020-12-31T00:00:00Z', 'Biel/Bienne'), row('371', 7.25, 47.14, 55000, '2023-12-31T00:00:00Z', 'Biel/Bienne'),
    row('3427', 9.05, 47.46, 24000, '2023-12-31T00:00:00Z', 'Wil (SG)'), row('3427', 9.05, 47.46, 24000, '2023-12-31T00:00:00Z', 'Wil'),
    row('6621', 6.14, 46.2, 203000, null, 'Ginevra'), row('6621', 6.14, 46.2, 203000, null, 'Genf'), { ...row('6621', 6.14, 46.2, 203000, null, 'Genève'), official: { value: 'Genève' } },
    row('x', 0, 0, 1, null, 'Bad'), row('1', 0, 0, 0, null, 'Empty'),
  ] } });
  assert.deepEqual(r.places.map((p) => [p.id, p.n, p.pop]), [['bfs/6621', 'Genève', 203000], ['bfs/371', 'Biel/Bienne', 55000], ['bfs/3427', 'Wil (SG)', 24000]]);
  assert.deepEqual(r.places[1].alt, ['Biel', 'Bienne'], 'a bilingual name is matched by either half');
  assert.deepEqual(r.places[0].alt, ['Ginevra', 'Genf'], 'the official name (P1448) comes first');
  assert.equal(r.vintage, '2023');
  assert.equal(r.source, 'bfs');
  assert.deepEqual(nameVariants(['Wil (SG)']), ['Wil (SG)', 'Wil']);
  assert.match(QUERY, /wd:Q70208/);
  // DATA-014: an official place matches an OSM place by any of its names.
  const { mergeOfficialPlaces } = await import('../data/scripts/osm-to-region.mjs');
  const osm = [{ id: 'n1', n: 'Wil', lon: 9.05, lat: 47.46, pop: 1000, est: true, el: 570, vis: 0 }, { id: 'n2', n: 'Biel', lon: 7.25, lat: 47.14, pop: 1, el: 430, vis: 0 }];
  const m = mergeOfficialPlaces(osm, r, [5.9, 45.8, 10.5, 47.8]);
  assert.equal(m.matched, 2);
  assert.equal(m.added, 1, 'Genève has no OSM place here, so it is added');
  assert.equal(osm[0].pop, 24000);
  assert.equal(osm[0].popSrc, 'bfs');
});

test('DATA-013 a Swiss manifest asks for BFS places, and other sources are refused', () => {
  const ch = read('switzerland.json');
  assert.deepEqual(checkManifest(ch), []);
  assert.equal(buildEnv(ch).SWISS_PLACES, '1');
  assert.equal(buildEnv(read('colorado.json')).SWISS_PLACES, '');
  assert.equal(checkManifest({ ...ch, areas: [{ ...ch.areas[0], places: 'somewhere' }] }).length, 1);
  const workflow = readFileSync(join(root, '.github/workflows/data-region.yml'), 'utf8');
  assert.match(workflow, /swiss-places\.mjs build\/swiss-results\.json -o build\/official-places\.json/);
});
