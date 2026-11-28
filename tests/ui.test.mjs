// Tests for spec 008: the map tools (UI-001), the cursor preview (UI-002) and limit warnings (UI-003).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../packages/engine/src/index.ts';
import { previewSegment, lineWarnings, toolForKey, TOOLS, MIN_SPACING_KM } from '../apps/web/src/lib/preview.ts';
import { removeStation } from '../apps/web/src/lib/bends.ts';

const R = E.COLORADO;
const at = (n) => { const p = R.places.find((x) => x.n === n); return { id: p.id, name: n, lon: p.lon, lat: p.lat }; };
const line = (mode, st) => ({ name: 'Test', mode, hw: 30, hours: 18, st });

test('UI-001 every tool has a key, and keys pick tools', () => {
  assert.deepEqual(TOOLS.map((t) => t.id), ['select', 'hsr', 'reg', 'tram', 'station', 'bend', 'remove']);
  assert.equal(toolForKey('2'), 'reg');
  assert.equal(toolForKey('v'), 'select');
  assert.equal(toolForKey('S'), 'station');
  assert.equal(toolForKey('Delete'), 'remove');
  assert.equal(toolForKey('x'), null);
});

test('UI-001 removing a middle station joins the bend points either side of it', () => {
  const a = { name: 'a', lon: 0, lat: 0, via: [[0.1, 0]] }, b = { name: 'b', lon: 0.2, lat: 0, via: [[0.3, 0]] }, c = { name: 'c', lon: 0.4, lat: 0 };
  assert.deepEqual(removeStation(line('reg', [a, b, c]), 1).st, [{ name: 'a', lon: 0, lat: 0, via: [[0.1, 0], [0.3, 0]] }, c]);
  assert.deepEqual(removeStation(line('reg', [a, b, c]), 0).st, [b, c]);
  assert.deepEqual(removeStation(line('reg', [a, b, c]), 2).st, [a, { name: 'b', lon: 0.2, lat: 0 }]);
});

test('UI-002 the preview matches what the line detail shows after the click, and changes nothing', () => {
  const L = line('reg', [at('Denver')]), before = structuredClone(L), cursor = at('Boulder');
  const p = previewSegment(L, cursor, R);
  assert.deepEqual(L, before, 'the line is not changed');
  const after = E.analyzeLine({ ...L, st: [...L.st, cursor] }, R);
  assert.equal(p.seg.cost, after.segs[0].cost);
  assert.equal(p.seg.len, after.segs[0].len);
  assert.equal(p.seg.time, after.segs[0].time);
  assert.equal(p.total, after.capex);
  assert.equal(previewSegment(line('reg', []), cursor, R), null, 'no preview before the first station');
});

test('UI-003 warnings name the value and the limit, and stay on the committed line', () => {
  const steep = previewSegment(line('reg', [at('Idaho Springs')]), at('Georgetown'), R);
  assert.equal(steep.warnings.length, 1);
  assert.match(steep.warnings[0], /^Grade \d+\.\d%, regional limit 3\.0%: needs \d+\.\d km of tunnel$/);
  const d = at('Denver'), near = { name: 'Near', lon: d.lon + 0.05, lat: d.lat };
  const close = previewSegment(line('hsr', [d]), near, R);
  assert.match(close.warnings[0], /^Stations \d+\.\d km apart, high speed minimum 15\.0 km$/);
  assert.equal(MIN_SPACING_KM.hsr, 15);
  const flat = previewSegment(line('reg', [at('Denver')]), at('Boulder'), R);
  assert.deepEqual(flat.warnings, []);
  const L = line('reg', [at('Idaho Springs'), at('Georgetown')]);
  const w = lineWarnings(L, E.analyzeLine(L, R).segs);
  assert.deepEqual(w.map((x) => [x.from, x.to]), [['Idaho Springs', 'Georgetown']]);
});

import { catchment, circle, stationCard, CATCHMENT_KM } from '../apps/web/src/lib/cards.ts';

test('UI-006 the catchment counts towns whose centre is inside the mode radius', () => {
  assert.deepEqual(CATCHMENT_KM, { tram: 1, reg: 3, hsr: 10 });
  const d = at('Denver'), place = R.places.find((p) => p.n === 'Denver');
  const c = catchment(d, 'hsr', R);
  const expect = R.places.filter((t) => E.km(d, t) <= 10);
  assert.equal(c.radius, 10);
  assert.equal(c.towns, expect.length);
  assert.equal(c.covered, expect.reduce((s, t) => s + t.pop, 0));
  assert.ok(c.covered >= place.pop);
  assert.equal(c.model, E.stationPop(d, R), 'the model population is SIM-012');
  assert.ok(catchment(d, 'tram', R).covered <= c.covered);
  const ring = circle(d, 10);
  assert.equal(ring.length, 65);
  assert.deepEqual(ring[0], ring[64]);
  assert.ok(Math.abs(E.km(d, { lon: ring[16][0], lat: ring[16][1] }) - 10) < 0.05);
});

test('UI-004 the station card lists the lines that call, transfers, trips and cost', () => {
  const den = at('Denver'), bou = at('Boulder'), gol = at('Golden');
  const p = { name: 'T', author: '', scen: 'sandbox', comments: [{ who: 'A', at: 'Denver', text: 'Hub' }], lines: [line('reg', [den, bou]), { ...line('tram', [gol, den]), name: 'Tram' }] };
  const R2 = E.network(p.lines, {}, R), c = stationCard(E.skey(den), p, R2, R);
  assert.deepEqual(c.lines.map((l) => l.li), [0, 1]);
  assert.equal(c.transfers, true);
  assert.equal(c.cost, E.MODES.reg.st + E.MODES.tram.st);
  assert.equal(c.trips, R2.pairs.filter((x) => E.skey(x.a) === E.skey(den) || E.skey(x.b) === E.skey(den)).reduce((s, x) => s + x.T, 0));
  assert.equal(c.catchment.radius, 3, 'the widest-reaching mode that calls');
  assert.deepEqual(c.comments.map((m) => m.text), ['Hub']);
  assert.equal(stationCard(E.skey(bou), p, R2, R).transfers, false);
  assert.equal(stationCard('nowhere', p, R2, R), null);
});
