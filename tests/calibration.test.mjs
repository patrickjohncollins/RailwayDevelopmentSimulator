// Tests for specs/007-ridership-calibration.
// Each test names the requirement IDs it verifies; tests/traceability.test.mjs checks the links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../packages/engine/src/index.ts';

const R = engine.COLORADO;
const { DAY_TYPES, PROFILES, seasonalFactors } = engine;
const TOWN = Object.fromEntries(R.places.map((p) => [p.id, p]));
const T = (id) => ({ id, name: TOWN[id].n, lon: TOWN[id].lon, lat: TOWN[id].lat });
const line = (mode, ids, hw = 30) => ({ name: 'L', mode, hw, hours: 18, st: ids.map(T) });
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);
const allDays = DAY_TYPES.reduce((s, d) => s + d.days, 0);
const idx = (id) => DAY_TYPES.findIndex((d) => d.id === id);
const withPlaces = (f) => ({ ...R, places: R.places.map((p) => f({ ...p })) });

test('CAL-003 built-in profiles average 1 over the year; resort peaks in winter; no profile is flat', () => {
  for (const id of Object.keys(PROFILES)) {
    const f = seasonalFactors({ ...TOWN.den, prof: id }, R);
    close(DAY_TYPES.reduce((s, d, i) => s + d.days * f[i], 0) / allDays, 1, 1e-12, id);
  }
  const resort = seasonalFactors({ ...TOWN.bre, prof: 'resort' }, R);
  assert.ok(resort[idx('winterWeekend')] > resort[idx('shoulderWeekday')]);
  assert.deepEqual(seasonalFactors({ ...TOWN.bre, prof: undefined }, R), DAY_TYPES.map(() => 1));
  assert.deepEqual(seasonalFactors({ ...TOWN.bre, prof: 'no-such-profile' }, R), DAY_TYPES.map(() => 1));
  assert.deepEqual(seasonalFactors(undefined, R), DAY_TYPES.map(() => 1), 'free stops are flat');
});

test('CAL-003 a region profile overrides the built-in one with the same id', () => {
  const region = { ...R, profiles: { resort: { winterWeekend: 1, winterWeekday: 1, summerWeekend: 1, summerWeekday: 1, shoulderWeekday: 1 } } };
  assert.deepEqual(seasonalFactors({ ...TOWN.bre, prof: 'resort' }, region), DAY_TYPES.map(() => 1));
});

test('CAL-004 day counts sum to 340 and only winter weekends carry ski traffic', () => {
  assert.equal(allDays, 340);
  assert.deepEqual(DAY_TYPES.filter((d) => d.ski).map((d) => d.id), ['winterWeekend']);
});

test('CAL-004 flat profiles without ski traffic give the same annual riders as one average day', () => {
  const flat = withPlaces((p) => ({ ...p, prof: undefined }));
  const lines = [line('reg', ['den', 'bou', 'lon']), line('reg', ['den', 'cos', 'pue'])];
  const off = engine.network(lines, { ski: false }, flat);
  const saved = DAY_TYPES.map((d) => d.ski);
  DAY_TYPES.forEach((d) => (d.ski = false));
  try {
    const on = engine.network(lines, { seasons: true }, flat);
    close(on.total, off.total, 1e-6 * off.total);
    close(on.revY, off.revY, 1e-6 * off.revY);
    on.days.forEach((d) => close(d.riders, off.total, 1e-6 * off.total, d.id));
  } finally {
    DAY_TYPES.forEach((d, i) => (d.ski = saved[i]));
  }
});

test('CAL-004 a resort line is busiest on winter weekends, and annual riders sum the day types', () => {
  const r = engine.network([line('reg', ['den', 'gol', 'ids', 'sil', 'fri', 'bre'])], { seasons: true }, R);
  const by = Object.fromEntries(r.days.map((d) => [d.id, d.riders]));
  assert.ok(by.winterWeekend > by.shoulderWeekday, `${by.winterWeekend} vs ${by.shoulderWeekday}`);
  assert.equal(r.peak.id, 'winterWeekend');
  close(r.total * 340, r.days.reduce((s, d) => s + d.riders * d.days, 0), 1e-6 * r.total * 340);
});

test('CAL-004 with seasons off the result has one 340-day average day', () => {
  const r = engine.network([line('reg', ['den', 'bou'])], {}, R);
  assert.deepEqual(r.days.map((d) => [d.id, d.days]), [['average', 340]]);
  assert.equal(r.days[0].riders, r.total);
  assert.equal(r.peak.riders, r.total);
});
