// Tests for the OpenStreetMap converter and Census places: specs/004-osm-data-pipeline DATA-009 to DATA-014, WEB-006.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isRailStation, classifyRailway, parsePopulation, parseEle, fillElevations, simplify, convert, mergeOfficialPlaces, normName } from '../data/scripts/osm-to-region.mjs';
import { parseCensusName, parseGazetteer, censusPlaces } from '../data/scripts/census-places.mjs';
import { writeFileSync } from 'node:fs';
import * as E from '../packages/engine/src/index.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const COLORADO_BBOX = [-109.06, 36.99, -102.04, 41.0];

test('DATA-009 railways are classified by railway, usage and service tags', () => {
  const cases = [
    [{ railway: 'rail', usage: 'main' }, 'main'],
    [{ railway: 'rail', usage: 'main', service: 'siding' }, 'siding'],
    [{ railway: 'rail', service: 'yard' }, 'siding'],
    [{ railway: 'rail', service: 'spur' }, 'siding'],
    [{ railway: 'rail', service: 'crossover' }, 'siding'],
    [{ railway: 'rail', usage: 'branch' }, 'branch'],
    [{ railway: 'rail', usage: 'industrial' }, 'branch'],
    [{ railway: 'rail' }, 'branch'],
    [{ railway: 'narrow_gauge', usage: 'main' }, 'main'],
    [{ railway: 'narrow_gauge', usage: 'tourism' }, 'heritage'],
    [{ railway: 'rail', usage: 'tourism' }, 'heritage'],
    [{ railway: 'preserved' }, 'heritage'],
    [{ railway: 'light_rail' }, 'urban'],
    [{ railway: 'tram' }, 'urban'],
    [{ railway: 'subway' }, 'urban'],
    [{ railway: 'monorail' }, 'urban'],
    [{ railway: 'disused' }, 'disused'],
    [{ railway: 'abandoned' }, 'abandoned'],
    [{ railway: 'construction' }, null],
    [{ railway: 'proposed' }, null],
    [{ railway: 'razed' }, null],
    [{ railway: 'platform' }, null],
  ];
  for (const [tags, kind] of cases) assert.equal(classifyRailway(tags), kind, JSON.stringify(tags));
});

test('DATA-010 WEB-006 population tags are parsed, with placeholders flagged as estimates', () => {
  assert.equal(parsePopulation('715,522'), 715522);
  assert.equal(parsePopulation('5 078'), 5078);
  assert.equal(parsePopulation('108250'), 108250);
  assert.equal(parsePopulation('unknown'), null);
  assert.equal(parsePopulation('about 300'), null);
  assert.equal(parsePopulation(undefined), null);
  const { region } = convert(readFixture(), { id: 't', name: 'T', bbox: COLORADO_BBOX, curated: { visitors: { Breckenridge: 4 } } });
  const by = Object.fromEntries(region.places.map((p) => [p.n, p]));
  assert.equal(by.Denver.pop, 715522);
  assert.equal(by.Denver.est, undefined);
  assert.equal(by.Frisco.pop, 5000);
  assert.equal(by.Frisco.est, true);
  assert.equal(by.Nowhere.pop, 500);
  assert.equal(by.Nowhere.est, true);
  assert.equal(by.Breckenridge.vis, 4);
  assert.equal(by.Denver.vis, 0);
  assert.equal(by['Outside Box'], undefined, 'places outside the bounding box are dropped');
});

test('DATA-011 elevations are read in metres or feet, and missing ones are estimated from neighbours', () => {
  assert.equal(parseEle('1609'), 1609);
  assert.equal(parseEle('1655 m'), 1655);
  assert.equal(parseEle('2925.5m'), 2925.5);
  assert.ok(Math.abs(parseEle('9600 ft') - 2926.08) < 1e-9);
  assert.ok(Math.abs(parseEle("9600'") - 2926.08) < 1e-9);
  assert.equal(parseEle('high'), null);
  const places = fillElevations([
    { lon: 0, lat: 0, el: 1000 }, { lon: 0.2, lat: 0, el: 2000 }, { lon: 0.1, lat: 0, el: null },
  ]);
  assert.equal(places[2].el, 1500, 'equidistant neighbours average evenly');
  assert.equal(places[2].eleEst, true);
  assert.equal(places[0].eleEst, undefined);
});

test('DATA-012 railway geometry is simplified at 50 m, keeps its ends, and leaves out sidings', () => {
  const wiggle = Array.from({ length: 101 }, (_, i) => [i * 0.001, (i % 2) * 0.0001]); // about 11 m zigzag
  const s = simplify(wiggle, 50);
  assert.equal(s.length, 2);
  assert.deepEqual([s[0], s[1]], [wiggle[0], wiggle[100]]);
  const bend = [[0, 0], [0.01, 0.01], [0.02, 0]]; // about 1.1 km off the straight line
  assert.equal(simplify(bend, 50).length, 3);
  const { region } = convert(readFixture(), { id: 't', name: 'T', bbox: COLORADO_BBOX });
  const kinds = region.railways.map((r) => r.k).sort();
  assert.deepEqual(kinds, ['abandoned', 'branch', 'heritage', 'main', 'urban']);
  for (const r of region.railways) for (const [x, y] of r.p) {
    assert.equal(x, Math.round(x * 1e5) / 1e5);
    assert.equal(y, Math.round(y * 1e5) / 1e5);
  }
});

test('DATA-002 ski lifts, gondolas and buses are not rail stations', () => {
  assert.equal(isRailStation({ railway: 'station' }), true);
  assert.equal(isRailStation({ railway: 'halt' }), true);
  assert.equal(isRailStation({ railway: 'tram_stop' }), true);
  assert.equal(isRailStation({ public_transport: 'station', train: 'yes' }), true);
  assert.equal(isRailStation({ public_transport: 'station', light_rail: 'yes' }), true);
  assert.equal(isRailStation({ aerialway: 'station', public_transport: 'station' }), false);
  assert.equal(isRailStation({ railway: 'station', station: 'aerialway' }), false);
  assert.equal(isRailStation({ public_transport: 'station', bus: 'yes' }), false);
  assert.equal(isRailStation({ public_transport: 'station', name: 'Peak 8 Station' }), false);
});

test('DATA-002 named stations go to the region file; all stations go to tiles', () => {
  const { region, stationTiles } = convert(readFixture(), { id: 't', name: 'T', bbox: COLORADO_BBOX });
  assert.deepEqual(region.stations.map((s) => s.name), ['Union Station']);
  assert.equal(region.stations[0].id, 'node/7');
  assert.equal(stationTiles.length, 2);
});

test('SIM-019 DATA-009 the converted region runs in the engine', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rds-'));
  execFileSync(process.execPath, [join(root, 'data/scripts/osm-to-region.mjs'), join(root, 'tests/fixtures/osm-sample.geojsonseq'), dir,
    '--id', 'fixture', '--name', 'Fixture', '--bbox', COLORADO_BBOX.join(','), '--curated', join(root, 'data/curated/colorado.json')]);
  const data = JSON.parse(readFileSync(join(dir, 'region-fixture.json'), 'utf8'));
  assert.equal(data.attribution, '© OpenStreetMap contributors');
  const region = { ...data, terrain: E.rangesTerrain(data.ranges) };
  const den = data.places.find((p) => p.n === 'Denver'), bou = data.places.find((p) => p.n === 'Boulder');
  const st = (p) => ({ id: p.id, name: p.n, lon: p.lon, lat: p.lat });
  const r = E.network([{ name: 'L', mode: 'reg', hw: 30, hours: 18, st: [st(den), st(bou)] }], {}, region);
  assert.ok(r.total > 0);
  assert.ok(r.A[0].segs[0].ex > 0.9, 'the line follows the fixture main line');
  const tiles = readFileSync(join(dir, 'rail.geojsonseq'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(tiles.length, 7, 'every railway line, sidings and construction included, goes to the tiles');
  assert.equal(tiles.find((f) => f.properties.name === 'Main line').properties.maxspeed, '79 mph');
});

// A slice of the 2020 Gazetteer place file and the P1 API, in their real layouts (the last header has trailing spaces).
const GAZ = [
  'USPS\tGEOID\tANSICODE\tNAME\tLSAD\tFUNCSTAT\tALAND\tAWATER\tALAND_SQMI\tAWATER_SQMI\tINTPTLAT\tINTPTLONG                 ',
  'CO\t0820000\t02410324\tDenver city\t25\tA\t396286478\t4250883\t153.007\t1.641\t39.762\t-104.876            ',
  'CO\t0812045\t02409953\tCañon City city\t25\tA\t35000000\t100000\t13.5\t0.04\t38.443\t-105.223',
  'CO\t0828105\t02408225\tFrisco town\t43\tA\t5000000\t0\t2\t0\t39.578\t-106.093',
  'CO\t0836410\t02583251\tHighlands Ranch CDP\t57\tS\t62000000\t0\t24\t0\t39.552\t-104.969',
  'CO\t0899990\t00000000\tEmpty CDP\t57\tS\t1\t0\t0\t0\t39.0\t-105.0',
].join('\r\n');
const API = [['NAME', 'P1_001N', 'state', 'place'],
  ['Denver city, Colorado', '715522', '08', '20000'], ['Cañon City city, Colorado', '17141', '08', '12045'],
  ['Frisco town, Colorado', '2913', '08', '28105'], ['Highlands Ranch CDP, Colorado', '103444', '08', '36410'],
  ['Empty CDP, Colorado', '0', '08', '99990'], ['Not In Gazetteer CDP, Colorado', '50', '08', '77777']];

test('DATA-013 Census places join Gazetteer positions to 2020 P1 populations by GEOID', () => {
  assert.deepEqual(parseCensusName('Cañon City city, Colorado'), { n: 'Cañon City', kind: 'city' });
  assert.deepEqual(parseCensusName('Frisco town, Colorado'), { n: 'Frisco', kind: 'town' });
  assert.deepEqual(parseCensusName('Highlands Ranch CDP, Colorado'), { n: 'Highlands Ranch', kind: 'cdp' });
  assert.deepEqual(parseCensusName('Juneau city and borough, Alaska'), { n: 'Juneau', kind: 'city' });
  assert.deepEqual(parseCensusName('Nashville-Davidson metropolitan government (balance), Tennessee'), { n: 'Nashville-Davidson', kind: 'city' });
  assert.deepEqual(parseCensusName('Rio Grande village, Ohio'), { n: 'Rio Grande', kind: 'village' });
  const gaz = parseGazetteer(GAZ);
  assert.deepEqual(gaz.get('0820000'), [-104.876, 39.762]);
  const out = censusPlaces(gaz, [API]);
  assert.equal(out.source, 'census2020');
  assert.equal(out.label, 'US Census 2020');
  assert.deepEqual(out.places.map((p) => p.n), ['Denver', 'Highlands Ranch', 'Cañon City', 'Frisco'], 'zero and unjoined places are left out');
  assert.deepEqual(out.places[1], { id: 'census/0836410', n: 'Highlands Ranch', kind: 'cdp', lon: -104.969, lat: 39.552, pop: 103444 });
});

test('DATA-014 official places replace OSM populations for matches and add the rest', () => {
  assert.equal(normName('Cañon City'), normName('canon city'));
  assert.equal(normName("Lake George"), normName('Lake-George'));
  const official = censusPlaces(parseGazetteer(GAZ), [API]);
  const { region, merge } = convert(readFixture(), { id: 't', name: 'T', bbox: COLORADO_BBOX, curated: { visitors: { Frisco: 2 } }, official });
  assert.deepEqual([merge.matched, merge.added, merge.osmOnly], [2, 2, 3]);
  const by = Object.fromEntries(region.places.map((p) => [p.n, p]));
  // Denver: matched, keeps the OSM id, position and elevation, takes the Census population.
  assert.equal(by.Denver.id, 'node/1');
  assert.deepEqual([by.Denver.lon, by.Denver.lat, by.Denver.el], [-104.99, 39.74, 1609]);
  assert.equal(by.Denver.popSrc, 'census2020');
  // Frisco: had a placeholder, now counted.
  assert.equal(by.Frisco.pop, 2913);
  assert.equal(by.Frisco.est, undefined);
  assert.equal(by.Frisco.vis, 2);
  // Highlands Ranch and Cañon City: not in OSM, added with an estimated elevation.
  assert.equal(by['Highlands Ranch'].id, 'census/0836410');
  assert.equal(by['Highlands Ranch'].kind, 'cdp');
  assert.equal(by['Highlands Ranch'].eleEst, true);
  assert.ok(by['Highlands Ranch'].el > 1000);
  // Boulder: OSM only, unchanged.
  assert.equal(by.Boulder.pop, 108250);
  assert.equal(by.Boulder.popSrc, undefined);
  assert.deepEqual(region.popSources, { census2020: 'US Census 2020' });
  assert.deepEqual(region.places.map((p) => p.pop), [...region.places.map((p) => p.pop)].sort((a, b) => b - a), 'sorted by population');
  // Without an official file the region builds as before.
  const plain = convert(readFixture(), { id: 't', name: 'T', bbox: COLORADO_BBOX });
  assert.equal(plain.merge, null);
  assert.deepEqual(plain.region.popSources, {});
  assert.equal(plain.region.places.length, 5);
});

test('DATA-014 a match needs the same name within 20 km, and each OSM place matches once', () => {
  const osm = () => [
    { id: 'node/1', n: 'Springfield', lon: -105, lat: 39, pop: 500, est: true, el: 1500, vis: 0 },
    { id: 'node/2', n: 'Springfield', lon: -103, lat: 39, pop: 500, est: true, el: 1500, vis: 0 },
  ];
  const off = (places) => ({ source: 's', label: 'S', places });
  const near = { id: 'o/1', n: 'Springfield', kind: 'town', lon: -105.05, lat: 39, pop: 9000 };
  const far = { id: 'o/2', n: 'Springfield', kind: 'town', lon: -104, lat: 39, pop: 8000 };
  const a = mergeOfficialPlaces(osm(), off([near, far]), COLORADO_BBOX);
  assert.deepEqual([a.matched, a.added], [1, 1], 'the far one is about 85 km from either OSM place');
  assert.equal(a.places.find((p) => p.id === 'node/1').pop, 9000);
  const twice = mergeOfficialPlaces(osm(), off([near, { ...near, id: 'o/3', pop: 100 }]), COLORADO_BBOX);
  assert.deepEqual([twice.matched, twice.added], [1, 1], 'the second official place cannot reuse node/1');
  const out = mergeOfficialPlaces(osm(), off([{ ...near, lon: -100 }]), COLORADO_BBOX);
  assert.deepEqual([out.matched, out.added], [0, 0], 'official places outside the bounding box are ignored');
});

test('DATA-013 DATA-014 the command-line scripts write and read the official places file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rds-census-'));
  writeFileSync(join(dir, 'gaz.txt'), GAZ);
  writeFileSync(join(dir, 'pl.json'), JSON.stringify(API));
  execFileSync(process.execPath, [join(root, 'data/scripts/census-places.mjs'), join(dir, 'gaz.txt'), join(dir, 'pl.json'), '-o', join(dir, 'census.json')]);
  const census = JSON.parse(readFileSync(join(dir, 'census.json'), 'utf8'));
  assert.equal(census.places.length, 4);
  const log = execFileSync(process.execPath, [join(root, 'data/scripts/osm-to-region.mjs'), join(root, 'tests/fixtures/osm-sample.geojsonseq'), dir,
    '--id', 'fixture', '--bbox', COLORADO_BBOX.join(','), '--places', join(dir, 'census.json')], { encoding: 'utf8' });
  assert.match(log, /2 places matched to OSM, 2 added, 3 kept from OSM alone/);
  const data = JSON.parse(readFileSync(join(dir, 'region-fixture.json'), 'utf8'));
  assert.equal(data.places.length, 7);
});

function readFixture() {
  return readFileSync(new URL('./fixtures/osm-sample.geojsonseq', import.meta.url), 'utf8')
    .split('\n').map((l) => l.replace(/^\x1e/, '').trim()).filter(Boolean).map((l) => JSON.parse(l));
}
