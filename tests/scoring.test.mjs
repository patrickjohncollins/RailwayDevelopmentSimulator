// Tests for WEB-031 (scoring in the background): the worker's queue, without the Worker itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../packages/engine/src/index.ts';
import { RANGES } from '../packages/engine/src/regions/colorado.ts';
import { toRegion } from '../apps/web/src/lib/region.ts';
import { regionMessage, scoreQueue } from '../apps/web/src/lib/scoring.ts';

const msg = regionMessage({ ...E.COLORADO, ranges: RANGES, bbox: [-109, 37, -102, 41], osmDate: null, attribution: '', popSources: {}, stations: [] });
const region = toRegion(msg);
const st = (n) => { const p = E.COLORADO.places.find((x) => x.n === n); return { name: n, lon: p.lon, lat: p.lat }; };
const base = [{ name: 'Front Range', mode: 'reg', hw: 30, hours: 18, st: [st('Denver'), st('Boulder')] }];
const line = (to) => ({ name: 'Mine', mode: 'reg', hw: 30, hours: 18, st: [st('Denver'), st(to)] });
const opt = { seasons: true };
const plain = (x) => JSON.parse(JSON.stringify(x, (_, v) => (v instanceof Map ? [...v] : v)));

test('WEB-031 scoring in the worker gives the same result as network() on the page', () => {
  const q = scoreQueue();
  q.receive({ kind: 'region', region: structuredClone(msg) });
  q.receive({ kind: 'score', id: 1, baseVersion: 1, base: structuredClone(base), live: [line('Colorado Springs')], opt });
  const r = q.run();
  assert.equal(r.id, 1);
  assert.deepEqual(plain(r.B), plain(E.network(base, opt, region)));
  assert.deepEqual(plain(r.R), plain(E.network([...base, line('Colorado Springs')], opt, region)));
  assert.equal(r.off, 1);
  assert.equal(r.n, 1);
});

test('WEB-031 of several requests sent while the worker is busy, only the newest is scored', () => {
  const calls = [];
  const q = scoreQueue((lines, o, r) => { calls.push(lines.length); return E.network(lines, o, r); });
  q.receive({ kind: 'region', region: msg });
  q.receive({ kind: 'score', id: 1, baseVersion: 1, base, live: [line('Boulder')], opt });
  q.receive({ kind: 'score', id: 2, baseVersion: 1, live: [line('Fort Collins')], opt });
  q.receive({ kind: 'score', id: 3, baseVersion: 1, live: [line('Colorado Springs'), line('Pueblo')], opt });
  const r = q.run();
  assert.equal(r.id, 3);
  assert.equal(r.n, 2);
  assert.deepEqual(calls, [1, 3], 'the baseline once, then only the newest network');
  assert.equal(q.run(), null, 'nothing left to score');
  // The baseline is kept for later requests, and scored again only when it changes
  q.receive({ kind: 'score', id: 4, baseVersion: 1, live: [], opt });
  const r4 = q.run();
  assert.equal(r4.R, r4.B, 'with no proposal lines the network is the baseline');
  assert.deepEqual(calls, [1, 3]);
  q.receive({ kind: 'score', id: 5, baseVersion: 2, base: [...base, line('Boulder')], live: [], opt });
  q.run();
  assert.deepEqual(calls, [1, 3, 2]);
});

test('WEB-031 a request for a baseline the worker never received fails instead of scoring the wrong one', () => {
  const q = scoreQueue();
  q.receive({ kind: 'region', region: msg });
  q.receive({ kind: 'score', id: 1, baseVersion: 7, live: [], opt });
  assert.match(q.run().error, /never sent/);
});
