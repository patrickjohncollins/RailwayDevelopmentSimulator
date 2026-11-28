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
