// Tests for SIM-019 (region data as input), WEB-008 (corridor weights) and WEB-013 (engine speed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../packages/engine/src/index.ts';

const golden = JSON.parse(readFileSync(new URL('./fixtures/prototype-golden.json', import.meta.url), 'utf8'));
const close = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${msg}: expected ${b}, got ${a}`);

test('SIM-019 the Colorado region reproduces the original prototype results exactly', () => {
  for (const [name, { lines, opt, result }] of Object.entries(golden)) {
    const r = E.network(lines, opt, E.COLORADO);
    for (const k of ['total', 'capex', 'opex', 'revY', 'co2', 'perTrip']) close(r[k], result[k], `${name} ${k}`);
    r.lineRiders.forEach((v, i) => close(v, result.lineRiders[i], `${name} line ${i} riders`));
    assert.equal(r.pairs.length, result.pairs, `${name} pairs`);
    r.A.forEach((a, i) => a.segs.forEach((s, j) => [s.cost, s.time, s.tunnel, s.ex].forEach((v, x) => close(v, result.segs[i][j][x], `${name} seg ${i}.${j}`))));
  }
});

// A small made-up region on the equator: flat, two towns 50 km apart, one railway between them.
const flat = (kind) => ({
  id: 'fixture', name: 'Fixture',
  places: [
    { id: 'a', n: 'Alpha', lon: 0, lat: 0, pop: 200000, el: 100, vis: 0 },
    { id: 'b', n: 'Beta', lon: 0.45, lat: 0, pop: 200000, el: 100, vis: 0 },
  ],
  railways: kind ? [{ n: 'Old line', k: kind, p: [[0, 0], [0.45, 0]] }] : [],
  terrain: () => 0,
});
const at = (r, id) => { const p = r.places.find((x) => x.id === id); return { id, name: p.n, lon: p.lon, lat: p.lat }; };
const shareFor = (kind) => { const r = flat(kind); return E.seg(at(r, 'a'), at(r, 'b'), 'reg', r).ex; };

test('SIM-019 the engine uses only the region it is given', () => {
  const r = flat(null);
  const res = E.network([{ name: 'L', mode: 'reg', hw: 30, hours: 18, st: [at(r, 'a'), at(r, 'b')] }], {}, r);
  assert.equal(res.pairs.length, 1);
  assert.equal(res.A[0].segs[0].m, 0, 'flat terrain function is used');
  assert.equal(E.stationPop(at(r, 'a'), r), 200000);
  assert.equal(E.place(E.COLORADO, 'a'), undefined, 'regions do not leak into each other');
});

test('WEB-008 corridor reuse weights: active and disused 1, abandoned 0.5, heritage and sidings 0', () => {
  assert.equal(shareFor('main'), 1);
  assert.equal(shareFor('branch'), 1);
  assert.equal(shareFor('urban'), 1);
  assert.equal(shareFor('disused'), 1);
  assert.equal(shareFor('abandoned'), 0.5);
  assert.equal(shareFor('heritage'), 0);
  assert.equal(shareFor('siding'), 0);
  assert.equal(shareFor(null), 0);
});

test('WEB-008 a railway more than 3 km away does not count', () => {
  const r = flat(null);
  r.railways = [{ n: 'Far', k: 'main', p: [[0, 0.04], [0.45, 0.04]] }]; // about 4.5 km north
  assert.equal(E.seg(at(r, 'a'), at(r, 'b'), 'reg', r).ex, 0);
  const r2 = flat(null);
  r2.railways = [{ n: 'Near', k: 'main', p: [[0, 0.02], [0.45, 0.02]] }]; // about 2.2 km north
  assert.equal(E.seg(at(r2, 'a'), at(r2, 'b'), 'reg', r2).ex, 1);
});

test('WEB-013 scorecard for 10 lines and 100 stations computes in under 50 ms', () => {
  const ids = E.COLORADO.places.map((p) => p.id);
  const lines = Array.from({ length: 10 }, (_, i) => ({
    name: 'L' + i, mode: ['hsr', 'reg', 'tram'][i % 3], hw: 15, hours: 18,
    st: Array.from({ length: 10 }, (_, j) => {
      const p = E.COLORADO.places.find((x) => x.id === ids[(i * 7 + j * 3) % ids.length]);
      return j % 2 ? { name: 'stop', lon: p.lon + 0.01 * j, lat: p.lat - 0.01 * i } : { id: p.id, name: p.n, lon: p.lon, lat: p.lat };
    }),
  }));
  E.network(lines, {}, E.COLORADO); // warm up
  const runs = 5, t0 = performance.now();
  for (let i = 0; i < runs; i++) E.network(lines, { ski: true }, E.COLORADO);
  const ms = (performance.now() - t0) / runs;
  assert.ok(ms < 50, `took ${ms.toFixed(1)} ms`);
});
