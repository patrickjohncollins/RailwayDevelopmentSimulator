// Tests for spec 008's layout requirements: grouped legend (UI-015), today against the proposal (UI-016),
// busiest trips split (UI-017), grouped grade warnings (UI-021) and the catchment wording helpers (UI-006).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../packages/engine/src/index.ts';
import { beforeAfter, busiest, proposalChanges, tripChanges, GRADE_BANDS } from '../apps/web/src/lib/results.ts';
import { legendGroups, shortName } from '../apps/web/src/lib/legend.ts';
import { warningSummary, lineWarnings } from '../apps/web/src/lib/preview.ts';
import { RAIL_COLORS, RAIL_COLORS_DARK, mapColors, railColors, townColors } from '../apps/web/src/lib/colors.ts';

const R = E.COLORADO;
const at = (n) => { const p = R.places.find((x) => x.n === n); return { id: p.id, name: n, lon: p.lon, lat: p.lat }; };
const line = (mode, st, name = 'Test') => ({ name, mode, hw: 30, hours: 18, st });

test('UI-016 today, with the proposal and the change add up, and match the change the strip shows', () => {
  const today = [line('reg', [at('Denver'), at('Boulder')], 'Today')], mine = [line('reg', [at('Denver'), at('Fort Collins')], 'Mine')];
  const B = E.network(today, {}, R), Rn = E.network([...today, ...mine], {}, R), b = beforeAfter(Rn, B);
  assert.equal(b.today, B.total);
  assert.equal(b.withProposal, Rn.total);
  assert.equal(b.change, Rn.total - B.total);
  assert.equal(beforeAfter(Rn, null), null, 'without today\'s services there is nothing to compare');
  assert.deepEqual(proposalChanges(mine), [{ kind: 'new', li: 0, text: 'Mine: new regional line, 2 stations' }]);
  assert.deepEqual(GRADE_BANDS.map(([g]) => g), ['A', 'B', 'C', 'D', 'F']);
  assert.equal(E.grade(7.99), 'A'); assert.equal(E.grade(8), 'B'); assert.equal(E.grade(59.9), 'D'); assert.equal(E.grade(60), 'F');
});

test('UI-017 your changes leave out trips the proposal does not add; whole network keeps them', () => {
  const today = [line('reg', [at('Denver'), at('Boulder')], 'Today')], mine = [line('reg', [at('Golden'), at('Idaho Springs')], 'Mine')];
  const B = E.network(today, {}, R), Rn = E.network([...today, ...mine], {}, R);
  const changes = tripChanges(Rn, B), names = changes.map((x) => [x.a, x.b].sort().join('|'));
  assert.ok(!names.includes('Boulder|Denver'), 'a pair the proposal does not change is not a change');
  assert.ok(names.includes('Golden|Idaho Springs'));
  assert.ok(changes.every((x, i) => x.added > 0 && (i === 0 || changes[i - 1].added >= x.added)), 'sorted by trips added');
  const all = busiest(Rn).map((x) => [x.a.name, x.b.name].sort().join('|'));
  assert.ok(all.includes('Boulder|Denver'), 'the whole-network view includes today\'s trips');
  // Pairs match in either direction (SIM-009 keys).
  const rev = E.network([line('reg', [at('Boulder'), at('Denver')])], {}, R);
  assert.deepEqual(tripChanges(rev, E.network([line('reg', [at('Denver'), at('Boulder')])], {}, R)), []);
  // Without today's services, every trip is the proposal's own.
  assert.equal(tripChanges(Rn, null).length, Math.min(6, Rn.pairs.length));
});

test('UI-015 SVC-014 the legend groups proposal, today\'s services, under construction and OSM, with tram and subway and no repeated swatch', () => {
  const existing = [{ name: 'W Union Station to Golden', color: '#009daa' }, { name: 'E Union Station to RidgeGate', color: '#552683' }, { name: 'H Union Station to Nine Mile', color: '#552683' }, { name: 'California Zephyr', color: '#cae4f1' }];
  const g = legendGroups({ existing, planned: true, dark: false });
  assert.deepEqual(g.map((x) => x.title), ['Your proposal', "Today's services", 'Under construction', 'Railway map (OpenStreetMap)']);
  assert.ok(!g[2].items.some((i) => /proposed|planned/i.test(i.label)), 'no planned or proposed entries');
  const osm = g[3].items.map((i) => i.label);
  for (const k of ['Mainline', 'Branch', 'Light rail', 'Tram', 'Subway', 'Disused', 'Heritage']) assert.ok(osm.includes(k), k);
  assert.deepEqual(g[1].items.map((i) => i.label), ['W Line', 'E, H Lines', 'California Zephyr']);
  const sw = g.flatMap((x) => x.items.map((i) => i.swatch)).filter((s) => s !== 'none');
  assert.equal(new Set(sw).size, sw.length, 'no two entries share a swatch');
  assert.deepEqual(legendGroups({ existing: [], planned: false, dark: true }).map((x) => x.title), ['Your proposal', 'Railway map (OpenStreetMap)']);
  assert.ok(legendGroups({ existing: [], planned: false, dark: true })[1].items[0].swatch.includes(RAIL_COLORS_DARK.main));
  assert.notEqual(RAIL_COLORS_DARK.main, RAIL_COLORS.main);
  const many = Array.from({ length: 15 }, (_, i) => ({ name: `L${i} Somewhere`, color: '#0000' + String(i).padStart(2, '0') }));
  const rows = legendGroups({ existing: many, planned: false, dark: false })[1].items;
  assert.equal(rows.length, 13);
  assert.equal(rows.at(-1).label, 'and 3 more');
  assert.equal(shortName('Southwest Chief'), 'Southwest Chief');
});

test('UI-021 grade warnings become one sentence; spacing warnings stay one by one', () => {
  const L = line('reg', [at('Denver'), at('Golden'), at('Idaho Springs'), at('Georgetown')]);
  const segs = E.analyzeLine(L, R).segs, w = warningSummary(L, segs), all = lineWarnings(L, segs);
  const steep = all.filter((x) => !x.text.startsWith('Stations '));
  assert.equal(w.steep, steep.length);
  assert.ok(w.steep >= 1);
  assert.match(w.text, new RegExp(`^${w.steep} segments? too steep for the regional limit of 3\\.0%: needs \\d+\\.\\d km of tunnel`));
  const d = at('Denver'), near = { name: 'Near', lon: d.lon + 0.05, lat: d.lat };
  const H = line('hsr', [d, near]), hw = warningSummary(H, E.analyzeLine(H, R).segs);
  assert.equal(hw.spacing.length, 1);
  assert.match(hw.spacing[0].text, /^Stations .* apart, high speed minimum 15\.0 km$/);
  const flat = line('reg', [at('Denver'), at('Boulder')]);
  assert.equal(warningSummary(flat, E.analyzeLine(flat, R).segs).text, null);
});

test('UI-022 map labels keep AA contrast in both themes, and dark map surfaces are dark', () => {
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const dark of [false, true]) {
    const T = townColors(dark), M = mapColors(dark), C = railColors(dark);
    assert.ok(ratio(T.text, T.halo) >= 4.5, `town labels (${dark ? 'dark' : 'light'})`);
    assert.ok(ratio(C.main, M.surface) >= 4.5, `station labels (${dark ? 'dark' : 'light'})`);
    assert.ok(ratio(M.spikeCounted, M.sky) >= 3, `counted spikes stand out (${dark ? 'dark' : 'light'})`);
  }
  const D = mapColors(true);
  for (const k of ['surface', 'sky', 'shadow', 'accent']) assert.ok(lum(D[k]) < 0.05, `${k} is dark in the dark theme`);
  assert.ok(lum(D.highlight) < 0.2, 'dark hillshade highlights are dimmed');
});
