// Tests for the funicular and cable car mode (SIM-043).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../packages/engine/src/index.ts';

// A small made-up region: a valley town and a mountain village 1 km apart and 600 m higher.
const R = {
  id: 'fixture', name: 'Fixture', railways: [], terrain: () => 0.5,
  places: [{ id: 'v', n: 'Valley', lon: 8, lat: 46, pop: 20000, el: 500, vis: 0 }, { id: 'm', n: 'Summit', lon: 8.013, lat: 46, pop: 2000, el: 1100, vis: 1 }],
};
const steepPair = () => R.places;
const st = (p) => ({ id: p.id, name: p.n, lon: p.lon, lat: p.lat });

test('SIM-043 the cable mode has its placeholder parameters and can be drawn', () => {
  const m = E.MODES.cable;
  assert.deepEqual([m.vmax, m.grade, m.newC, m.upgC, m.st, m.train, m.tkm, m.stop, m.dwell, m.curv, m.hw], [30, Infinity, 30, 30, 10, 3, 10, 0.5, 1, 1, 10]);
  assert.ok(E.DRAWABLE.includes('cable'));
  assert.equal(E.isUrban('cable'), false, 'not an urban mode');
});

test('SIM-043 a cable segment runs straight along the slope, with no tunnel or terrain cost', () => {
  const [a, b] = steepPair();
  const s = E.seg(st(a), { ...st(b) }, 'cable', R), d = E.km(a, b);
  const len = Math.sqrt(d * d + (s.climb / 1000) ** 2);
  assert.equal(s.climb, 600);
  assert.equal(s.len, len);
  assert.equal(s.cost, len * 30);
  assert.equal(s.time, (len / 30) * 60 + 0.5 + 1);
  assert.equal(s.tunnel, 0);
  assert.equal(s.ex, 0);
  assert.ok(E.seg(st(a), st(b), 'reg', R).tunnel > 0, 'the same climb needs a tunnel as regional rail');
  // Bend points are ignored: the rope is straight.
  const bent = E.seg({ ...st(a), via: [[a.lon + 0.05, a.lat + 0.05]] }, st(b), 'cable', R);
  assert.equal(bent.len, s.len);
});

test('SIM-043 a cable line is costed and scored, and survives export and import', () => {
  const [a, b] = steepPair();
  const L = { name: 'Rope', mode: 'cable', hw: 10, hours: 16, st: [st(a), st(b)] };
  const A = E.analyzeLine(L, R);
  assert.equal(A.stations, 2 * 10);
  assert.equal(A.capex, A.civil + A.stations + A.trains);
  assert.ok(Number.isFinite(E.network([L], {}, R).total));
  const back = E.sanitizeProposal(E.decodeProposal(E.encodeProposal({ name: 'P', lines: [L] })), R);
  assert.equal(back.lines[0].mode, 'cable');
});
