// Tests for SIM-019 (region data as input), WEB-008 (corridor weights), WEB-009 (engine package), WEB-013 (engine speed) and SIM-042 (dense baselines).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../packages/engine/src/index.ts';

const golden = JSON.parse(readFileSync(new URL('./fixtures/prototype-golden.json', import.meta.url), 'utf8'));
// SIM-020 leaves kernel terms under e^-15 out of the urban kernel, which moves Colorado results by under 1e-7
// (relative). The spec allows 0.01%; the tighter bound here keeps this test useful as a regression check.
const close = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(b)), `${msg}: expected ${b}, got ${a}`);

// WEB-013 timing: the median of several runs, so one slow run on a busy machine does not fail the test.
// The 50 ms budget is for a mid-range laptop. Shared CI runners (CI=true) are slower and noisier, so
// there the test allows twice the budget; a real slowdown of 2x or more still fails.
const BUDGET_MS = process.env.CI ? 100 : 50;
function medianMs(fn, runs = 11) {
  fn(); fn(); // warm up and build the region indexes
  const times = [];
  for (let i = 0; i < runs; i++) { const t0 = performance.now(); fn(); times.push(performance.now() - t0); }
  return times.sort((a, b) => a - b)[runs >> 1];
}
const withinBudget = (ms) => assert.ok(ms < BUDGET_MS, `median ${ms.toFixed(1)} ms, budget ${BUDGET_MS} ms`);

test('SIM-019 SIM-020 the Colorado region reproduces the original prototype results', () => {
  for (const [name, { lines, opt, result }] of Object.entries(golden)) {
    const r = E.network(lines, { ...opt, catchments: 'each' }, E.COLORADO); // SIM-034 off: the prototype's own rule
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

test('WEB-008 SIM-041 a railway counts within 200 m, or within 3 km when the line declares it uses the railway', () => {
  const r = flat(null);
  r.railways = [{ n: 'Far', k: 'main', p: [[0, 0.04], [0.45, 0.04]] }]; // about 4.5 km north
  assert.equal(E.seg(at(r, 'a'), at(r, 'b'), 'reg', r, undefined, 'rail').ex, 0, 'beyond 3 km nothing counts');
  const r2 = flat(null);
  r2.railways = [{ n: 'Near', k: 'main', p: [[0, 0.02], [0.45, 0.02]] }]; // about 2.2 km north
  assert.equal(E.seg(at(r2, 'a'), at(r2, 'b'), 'reg', r2).ex, 0, '2.2 km away is not on the track');
  assert.equal(E.seg(at(r2, 'a'), at(r2, 'b'), 'reg', r2, undefined, 'rail').ex, 1, 'unless the line declares it');
  const r3 = flat(null);
  r3.railways = [{ n: 'On', k: 'main', p: [[0, 0.001], [0.45, 0.001]] }]; // about 110 m north
  assert.equal(E.seg(at(r3, 'a'), at(r3, 'b'), 'reg', r3).ex, 1, 'within 200 m counts');
  assert.equal(E.seg(at(r3, 'a'), at(r3, 'b'), 'reg', r3, undefined, 'new').ex, 0, 'row new never reuses');
  const road = E.seg(at(r, 'a'), at(r, 'b'), 'reg', r, undefined, 'road'), auto = E.seg(at(r, 'a'), at(r, 'b'), 'reg', r);
  assert.equal(road.ex, 0);
  assert.ok(Math.abs(road.cost / auto.cost - E.CORRIDOR.roadFactor) < 1e-9, 'beside a road, new build costs 0.85 as much');
  assert.equal(E.seg(at(r, 'a'), at(r, 'b'), 'brt', r, undefined, 'road').cost, E.seg(at(r, 'a'), at(r, 'b'), 'brt', r).cost, 'no change for BRT');
  assert.equal(E.COLORADO.corridorKm, 3, 'the sketch region keeps 3 km (SIM-019)');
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
  withinBudget(medianMs(() => E.network(lines, { ski: true }, E.COLORADO)));
});

// A deterministic synthetic region with many towns, for SIM-020. Coordinates are in a 20° by 15° box.
function synthetic(n, seed = 12345) {
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const places = Array.from({ length: n }, (_, i) => ({
    id: 't' + i, n: 'Town ' + i, lon: rnd() * 20, lat: 40 + rnd() * 15,
    pop: Math.round((3e6 / Math.pow(i + 1, 0.9)) * (0.5 + rnd()) + 500), el: Math.round(rnd() * 800), vis: rnd() < 0.05 ? rnd() * 2 : 0,
  }));
  const railways = Array.from({ length: 200 }, (_, i) => {
    let x = rnd() * 20, y = 40 + rnd() * 15;
    return { n: 'R' + i, k: 'main', p: Array.from({ length: 6 }, () => [(x += (rnd() - 0.5) * 0.3), (y += (rnd() - 0.5) * 0.3)]) };
  });
  return { id: 'synthetic', name: 'Synthetic', places, railways, terrain: (lon, lat) => 0.3 * (1 + Math.sin(lon * 3) * Math.cos(lat * 2)) };
}
// The WEB-013 proposal shape: 10 lines of 10 stations, alternating towns and free stops.
function proposal(region) {
  const big = region.places.slice(0, 200);
  return Array.from({ length: 10 }, (_, i) => {
    const mode = ['hsr', 'reg', 'tram'][i % 3], step = mode === 'hsr' ? 0.6 : mode === 'reg' ? 0.15 : 0.015, o = big[i * 13];
    return {
      name: 'L' + i, mode, hw: 15, hours: 18,
      st: Array.from({ length: 10 }, (_, j) => {
        const p = big[(i * 13 + j * 7) % big.length];
        return j % 2 && mode !== 'tram' ? { id: p.id, name: p.n, lon: p.lon, lat: p.lat } : { name: 'stop', lon: o.lon + step * j, lat: o.lat + step * j * 0.5 };
      }),
    };
  });
}

test('SIM-020 the urban kernel sums exactly the towns within 15 kernel radii', () => {
  const r = synthetic(3000);
  for (const p of [{ lon: 3.3, lat: 47.1 }, { lon: 10, lat: 50 }, { lon: 19.99, lat: 40.01 }, { lon: 40, lat: 10 }]) {
    let s = 0;
    for (const t of r.places) {
      const rad = 1.5 + Math.sqrt(t.pop) / 160, d = E.km(p, t);
      if (d <= 15 * rad) s += t.pop * (1 + t.vis) * Math.exp(-d / rad);
    }
    assert.equal(E.urbanPop(p, r), s, `at ${p.lon}, ${p.lat}`);
  }
});

test('SIM-020 towns far from every station change no result', () => {
  const r = synthetic(2000), lines = proposal(r);
  const far = synthetic(10000, 999);
  // Shift the extra towns 60° east, more than 500 km from every station.
  const more = { ...r, places: [...r.places, ...far.places.map((t) => ({ ...t, id: 'far' + t.id, lon: t.lon + 60 }))] };
  const a = E.network(lines, {}, r), b = E.network(lines, {}, more);
  assert.deepEqual(b, a);
});

test('SIM-020 WEB-013 scorecard for 10 lines and 100 stations in a 20,000-town region computes in under 50 ms', () => {
  const r = synthetic(20000), lines = proposal(r);
  withinBudget(medianMs(() => E.network(lines, {}, r)));
});

test('SIM-022 WEB-013 scorecard with an elevation grid for 10 lines and 100 stations in a 20,000-town region computes in under 50 ms', () => {
  const w = 801, h = 601, data = new Int16Array(w * h); // every 1/40°; sampling cost does not depend on grid spacing
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) data[r * w + c] = Math.round(800 + 600 * Math.sin(c / 9) * Math.cos(r / 7));
  const reg = { ...synthetic(20000), elevation: { west: 0, south: 40, east: 20, north: 55, w, h, data } }, lines = proposal(reg);
  const first = E.network(lines, {}, reg); // warm up and build the region indexes
  assert.ok(first.A.some((a) => a.segs.some((s) => s.runs.length > 0)));
  withinBudget(medianMs(() => E.network(lines, {}, reg)));
});

test('WEB-009 the engine is a package with no runtime dependencies, and the built prototype inlines it', () => {
  const pkg = JSON.parse(readFileSync(new URL('../packages/engine/package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.name, '@rds/engine');
  assert.equal(pkg.dependencies, undefined);
  const src = readFileSync(new URL('../packages/engine/src/index.ts', import.meta.url), 'utf8');
  assert.deepEqual(src.match(/^import .* from ['"][^.][^'"]*['"]/gm) ?? [], []);
  const prototype = readFileSync(new URL('../prototype/index.html', import.meta.url), 'utf8');
  for (const fn of ['function network', 'function sanitizeProposal', 'function analyzeLine']) assert.ok(prototype.includes(fn), fn);
});

// SIM-042: a dense, Swiss-sized baseline: 120 lines of 20 stations in a 4° by 2° box of the synthetic region.
function dense(nLines, per, seed = 42) {
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: nLines }, (_, i) => {
    let lon = 8 + rnd() * 4, lat = 46 + rnd() * 2;
    const a = rnd() * 2 * Math.PI;
    return {
      name: 'B' + i, mode: ['reg', 'tram', 'reg', 'brt'][i % 4], hw: 15 + (i % 4) * 15, hours: 18,
      st: Array.from({ length: per }, (_, j) => {
        const s = { name: 'b' + i + '-' + j, lon: +lon.toFixed(4), lat: +lat.toFixed(4) };
        lon += Math.cos(a) * 0.03 + (rnd() - 0.5) * 0.01; lat += Math.sin(a) * 0.02 + (rnd() - 0.5) * 0.01;
        return s;
      }),
    };
  });
}

test('SIM-042 a 2,400-station baseline in a 20,000-town region scores in under 1.5 s', () => {
  const r = synthetic(20000), lines = dense(120, 20), budget = process.env.CI ? 3000 : 1500;
  const ms = medianMs(() => E.network(lines, {}, r), 3);
  assert.ok(ms < budget, `median ${ms.toFixed(0)} ms, budget ${budget} ms`);
});
