// Tests for the OpenStreetMap converter: specs/004-osm-data-pipeline DATA-009 to DATA-012, WEB-006.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isRailStation, classifyRailway, parsePopulation, parseEle, fillElevations, simplify, convert } from '../data/scripts/osm-to-region.mjs';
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

function readFixture() {
  return readFileSync(new URL('./fixtures/osm-sample.geojsonseq', import.meta.url), 'utf8')
    .split('\n').map((l) => l.replace(/^\x1e/, '').trim()).filter(Boolean).map((l) => JSON.parse(l));
}
