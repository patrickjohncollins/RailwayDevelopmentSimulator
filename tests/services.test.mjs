// Tests for spec 006: GTFS rail services (SVC-001 to SVC-006, SVC-015, SVC-023) and existing lines in the engine (SVC-008).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as G from '../data/scripts/gtfs-to-services.mjs';
import * as E from '../packages/engine/src/index.ts';
import { readServices, servicesAttribution } from '../apps/web/src/lib/services.ts';

// A tiny made-up feed: one light rail route (3 stations, every 15 min, 06:00 to 08:00) and one bus route.
const csv = (s) => G.parseCsv(s.trim() + '\n');
const tripsCsv = ['route_id,service_id,trip_id,direction_id', ...Array.from({ length: 9 }, (_, i) => `L,wk,L${i},0`), 'L,wk,R0,1', 'B,wk,B0,0', 'L,sat,S0,0'].join('\n');
const pad = (n) => String(n).padStart(2, '0');
const stopTimes = ['trip_id,arrival_time,departure_time,stop_id,stop_sequence'];
for (let i = 0; i < 9; i++) {
  const t0 = 6 * 60 + i * 15, at = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}:00`;
  stopTimes.push(`L${i},${at(t0)},${at(t0)},p1,1`, `L${i},${at(t0 + 6)},${at(t0 + 7)},s2,2`, `L${i},${at(t0 + 14)},${at(t0 + 14)},s3,3`);
}
stopTimes.push('R0,07:00:00,07:00:00,s3,1', 'R0,07:14:00,07:14:00,p1,3', 'B0,06:00:00,06:00:00,s2,1', 'B0,06:30:00,06:30:00,s3,2');
const feed = {
  agency: csv('agency_id,agency_name\nA,Test Transit'),
  routes: csv('route_id,agency_id,route_short_name,route_long_name,route_type,route_color\nL,A,X,Line,0,6E2C8C\nB,A,9,Bus,3,'),
  trips: csv(tripsCsv),
  stopTimes: csv(stopTimes.join('\n')),
  stops: csv('stop_id,stop_name,stop_lat,stop_lon,parent_station\nS1,Alpha Station,0.0000,0.0000,\np1,Alpha Station Platform 1,0.0001,0.0000,S1\ns2,Middle,0.0000,0.0500,\ns3,Far Away,0.0000,0.1000,'),
  calendar: csv('service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\nwk,1,1,1,1,1,0,0,20260101,20271231\nsat,0,0,0,0,0,1,0,20260101,20271231'),
  calendarDates: csv('service_id,date,exception_type\nwk,20261201,2'),
};
const osm = [{ id: 'n1', name: 'Alpha', lon: 0.0003, lat: 0, type: 'tram_stop' }, { id: 'n2', name: 'Middle Stop', lon: 0.0502, lat: 0.0001, type: 'tram_stop' }];

test('SVC-002 only rail route types are kept', () => {
  for (const t of [0, 1, 2, 12, 100, 117, 400, 900, 906]) assert.ok(G.isRailType(t), `type ${t}`);
  for (const t of [3, 4, 5, 7, 11, 200, 700, 1000]) assert.ok(!G.isRailType(t), `type ${t}`);
});

test('SVC-003 the representative day is the first Tuesday with service, skipping removed dates', () => {
  // 2026-11-28 is a Saturday; Tuesday 2026-12-01 is removed by calendar_dates, so the next Tuesday is chosen.
  assert.equal(G.representativeDay(feed, feed.trips, '2026-11-28'), '20261208');
  const satOnly = { ...feed, calendar: feed.calendar.filter((c) => c.service_id === 'sat') };
  assert.equal(G.representativeDay(satOnly, feed.trips, '2026-11-28'), '20261128', 'busiest day when no Tuesday has service');
});

test('SVC-004 stations match OSM by name within 300 m, otherwise nearest, otherwise not at all', () => {
  const a = G.matchStation({ name: 'Alpha Station', lon: 0, lat: 0 }, osm);
  assert.equal(a.method, 'name'); assert.equal(a.osm.id, 'n1'); assert.ok(a.d > 25 && a.d < 40);
  assert.equal(G.matchStation({ name: 'Something else', lon: 0.0501, lat: 0 }, osm).method, 'nearest');
  assert.equal(G.matchStation({ name: 'Alpha', lon: 0.0048, lat: 0 }, osm), null, '500 m away');
  assert.equal(G.normName('Union Station Stop'), 'union');
});

test('SVC-005 one line per route with headway, hours and median segment times', () => {
  const { lines, report } = G.deriveLines(feed, { feedId: 'test', bbox: [-1, -1, 1, 1], osmStations: osm, date: '20261208' });
  assert.equal(lines.length, 1, 'bus route left out');
  const l = lines[0];
  assert.equal(l.mode, 'tram');
  assert.equal(l.name, 'X Line');
  assert.equal(l.color, '#6e2c8c');
  assert.deepEqual(l.st, [{ id: 'n1' }, { id: 'n2' }, { name: 'Far Away', lon: 0.1, lat: 0 }], 'matched stations are written by OSM id alone (SVC-017)');
  assert.equal(l.trips, 9);
  assert.equal(l.hw, 15);
  assert.equal(l.hours, 2, '9 trips × 15 min ≈ 2 h');
  assert.deepEqual(l.base, { hw: 15, hours: 2, t: [7, 7] });
  assert.equal(report.find((x) => x.gtfs === 'Far Away').method, 'unmatched');
});

test('SVC-005 a line keeps its outer leg when most trips turn short, but not a rare variant', () => {
  // L0 to L5 turn back at Middle; L6 to L8 run to Far Away: 3 of 6 is over a quarter, so the longer pattern wins.
  const short = { ...feed, stopTimes: feed.stopTimes.filter((x) => !(x.stop_id === 's3' && /^L[0-5]$/.test(x.trip_id))) };
  const opts = { feedId: 'test', bbox: [-1, -1, 1, 1], osmStations: osm, date: '20261208' };
  const l = G.deriveLines(short, opts).lines.find((x) => x.mode === 'tram');
  assert.equal(l.st.length, 3, 'runs to Far Away');
  assert.equal(l.trips, 3, 'counts only the trips that run the whole line');
  // Only L8 runs the whole line: 1 of 8 is under a quarter, so the common short pattern wins.
  const rare = { ...feed, stopTimes: feed.stopTimes.filter((x) => !(x.stop_id === 's3' && /^L[0-7]$/.test(x.trip_id))) };
  assert.equal(G.deriveLines(rare, opts).lines.find((x) => x.mode === 'tram').st.length, 2);
});

test('SVC-022 routes listed in skipRoutes are left out, rail or not', () => {
  const opts = { feedId: 'test', bbox: [-1, -1, 1, 1], osmStations: osm, date: '20261208' };
  assert.equal(G.deriveLines(feed, { ...opts, meta: { skipRoutes: ['L'] } }).lines.length, 0, 'by route id');
  assert.equal(G.deriveLines(feed, { ...opts, meta: { skipRoutes: ['X'] } }).lines.length, 0, 'by short name');
  assert.equal(G.deriveLines(feed, { ...opts, meta: {} }).lines.length, 1);
  const az = JSON.parse(readFileSync(new URL('../data/curated/arizona.json', import.meta.url), 'utf8'));
  assert.deepEqual(az.gtfs.find((f) => f.id === 'valleymetro').skipRoutes, ['SKYT'], 'the PHX Sky Train');
});

test('SVC-005 stations outside the region are clipped, and a once-a-day train keeps one trip', () => {
  const one = { ...feed, trips: feed.trips.filter((t) => t.trip_id === 'L0') };
  const { lines } = G.deriveLines(one, { feedId: 'test', bbox: [-1, -1, 0.07, 1], osmStations: osm, date: '20261208' });
  assert.deepEqual(lines[0].st.map((s) => s.id), ['n1', 'n2']);
  assert.equal(lines[0].hw, 240);
  assert.equal(lines[0].hours * 60 / lines[0].hw, 1, 'one trip a day');
});

test('SVC-001 every listed feed is used unless its publishDerived is false', () => {
  assert.equal(G.usesFeed({ id: 'a' }), true, 'no flag');
  assert.equal(G.usesFeed({ id: 'a', publishDerived: true }), true);
  assert.equal(G.usesFeed({ id: 'a', publishDerived: false }), false, 'an agency objected');
  assert.equal(G.usesFeed(undefined), false, 'not listed');
  const workflow = readFileSync(new URL('../.github/workflows/data-region.yml', import.meta.url), 'utf8');
  assert.match(workflow, /f\.publishDerived !== false/);
});

test('SVC-001 SVC-015 the Colorado curated file lists feeds and projects', () => {
  const c = JSON.parse(readFileSync(new URL('../data/curated/colorado.json', import.meta.url), 'utf8'));
  for (const f of c.gtfs) { assert.ok(f.id && f.url && f.terms && f.label); assert.equal(typeof f.publishDerived, 'boolean'); }
  assert.ok(c.projects.length >= 1);
});

test('SVC-015 project stops resolve against places, unknown places are dropped and missing headways are placeholders', () => {
  const places = [{ id: 'a', n: 'Alpha', lon: 0, lat: 0 }, { id: 'b', n: 'Beta', lon: 1, lat: 0 }];
  const [p, q] = G.resolveProjects([
    { name: 'Test rail', status: 'funded', mode: 'reg', hw: 240, hours: 12, opens: '2029', source: 'https://example.org', stops: ['Alpha', 'Nowhere', 'Beta'] },
    { name: 'Idea', status: 'weird', stops: ['Alpha', ['Gamma', 2, 0]] },
  ], places);
  assert.deepEqual(p.st, [{ id: 'a' }, { id: 'b' }], 'resolved stops are written by place id alone (SVC-017)');
  assert.equal(p.placeholder, undefined);
  assert.equal(q.status, 'proposed');
  assert.equal(q.placeholder, true);
  assert.equal(q.st[1].name, 'Gamma');
});

test('SVC-015 a place name shared by several places resolves to the one nearest the line, not the largest', () => {
  // Places come sorted by population, so Farmington NM (46,624) is listed before Farmington UT (24,531).
  const places = [
    { id: 'slc', n: 'Salt Lake City', lon: -111.887, lat: 40.760, pop: 199723 },
    { id: 'fnm', n: 'Farmington', lon: -108.205, lat: 36.729, pop: 46624 },
    { id: 'lay', n: 'Layton', lon: -111.974, lat: 41.075, pop: 81773 },
    { id: 'fut', n: 'Farmington', lon: -111.887, lat: 40.980, pop: 24531 },
    { id: 'pnm', n: 'Pueblo', lon: -105.435, lat: 35.327, pop: 88 },
  ];
  const [fr, alone] = G.resolveProjects([
    { name: 'FrontRunner', status: 'existing', mode: 'reg', stops: ['Layton', 'Farmington', 'Salt Lake City'] },
    { name: 'Only shared names', status: 'proposed', mode: 'reg', stops: ['Farmington', 'Pueblo'] },
  ], places);
  assert.deepEqual(fr.st.map((s) => s.id), ['lay', 'fut', 'slc']);
  assert.deepEqual(alone.st.map((s) => s.id), ['fnm', 'pnm'], 'with no unambiguous stop, the largest place');
});

test('SVC-017 the services file holds no OSM names or positions, and the app joins them from the region file', () => {
  const { lines } = G.deriveLines(feed, { feedId: 'test', bbox: [-1, -1, 1, 1], osmStations: osm, date: '20261208' });
  const projects = G.resolveProjects([{ name: 'P', status: 'funded', mode: 'reg', stops: ['Alpha', 'Beta', 'Nowhere'] }], [{ id: 'a', n: 'Alpha', lon: 0, lat: 0 }, { id: 'b', n: 'Beta', lon: 1, lat: 0 }]);
  const file = JSON.parse(JSON.stringify({ region: 't', built: '2026-11-28', notice: G.SERVICES_NOTICE, feeds: [], lines, projects }));
  for (const s of [...file.lines.flatMap((l) => l.st), ...file.projects.flatMap((p) => p.st)]) {
    if (s.id) assert.deepEqual(Object.keys(s), ['id'], 'an OSM or place reference carries nothing else');
  }
  assert.match(file.notice, /no OpenStreetMap data/);
  const region = { stations: osm, places: [{ id: 'a', n: 'Alpha', lon: 0, lat: 0 }, { id: 'b', n: 'Beta', lon: 1, lat: 0 }] };
  const got = readServices(file, region);
  assert.deepEqual(got.lines[0].st.map((s) => s.name), ['Alpha', 'Middle Stop', 'Far Away']);
  assert.deepEqual(got.lines[0].st[1], { id: 'n2', name: 'Middle Stop', lon: 0.0502, lat: 0.0001 });
  assert.deepEqual(got.projects[0].st.map((s) => s.name), ['Alpha', 'Beta']);
  assert.equal(readServices(file, { ...region, stations: osm.slice(0, 1) }).lines.length, 0, 'a line with a station missing from the region is left out');
  const old = { lines: [{ ...lines[0], st: [{ id: 'n1', name: 'Alpha', lon: 0, lat: 0 }, { name: 'Far Away', lon: 0.1, lat: 0 }] }] };
  assert.equal(readServices(old, { stations: [], places: [] }).lines.length, 1, 'older files with names and positions still load');
  assert.match(G.REPORT_NOTICE, /ODbL/);
});

test('SVC-007 the map attribution names each agency\'s terms, says it is unofficial and escapes text', () => {
  assert.equal(servicesAttribution([]), '');
  const a = servicesAttribution([{ id: 'x', name: 'X <Rail>', label: 'Derived from X data', terms: 'https://example.org/t', url: '', day: null, downloaded: '', lines: 1 }]);
  assert.match(a, /<a href="https:\/\/example.org\/t"[^>]*>Derived from X data<\/a>/);
  assert.match(a, /not endorsed by X &#60;Rail&#62;/);
  assert.doesNotMatch(servicesAttribution([{ id: 'y', name: 'Y', label: 'L', terms: 'javascript:alert(1)', url: '', day: null, downloaded: '', lines: 1 }]), /href/);
});

// A flat made-up region for the engine checks.
const region = { id: 'f', name: 'F', places: [{ id: 'a', n: 'Alpha', lon: 0, lat: 0, pop: 300000, el: 100, vis: 0 }, { id: 'b', n: 'Beta', lon: 0.5, lat: 0, pop: 300000, el: 100, vis: 0 }], railways: [], terrain: () => 0 };
const st = [{ id: 'a', name: 'Alpha', lon: 0, lat: 0 }, { id: 'b', name: 'Beta', lon: 0.5, lat: 0 }];

test('SVC-008 an unchanged existing line adds no capital cost and uses scheduled times', () => {
  const L = { name: 'Today', mode: 'reg', hw: 30, hours: 18, st, base: { hw: 30, hours: 18, t: [42] } };
  const a = E.analyzeLine(L, region);
  assert.equal(a.capex, 0);
  assert.equal(a.segs[0].time, 42);
  assert.ok(a.opex > 0, 'operating cost still counts');
  const plain = E.analyzeLine({ ...L, base: undefined }, region);
  assert.ok(plain.capex > 0);
  assert.equal(a.opex, plain.opex);
});

test('SVC-008 halving an existing line\'s headway costs only the extra trains', () => {
  const base = { hw: 30, hours: 18, t: [42] };
  const now = E.analyzeLine({ name: 'Today', mode: 'reg', hw: 30, hours: 18, st, base }, region);
  const more = E.analyzeLine({ name: 'Today', mode: 'reg', hw: 15, hours: 18, st, base }, region);
  assert.equal(more.civil + more.stations, 0);
  assert.equal(more.trains, (more.fleet - now.fleet) * E.MODES.reg.train);
  assert.ok(more.trains > 0);
});

test('SVC-008 an imported proposal never keeps a base timetable', () => {
  const p = E.sanitizeProposal({ lines: [{ name: 'x', mode: 'reg', hw: 30, hours: 18, st, base: { hw: 30, hours: 18 } }] }, region);
  assert.equal(p.lines[0].base, undefined);
});

test('SVC-009 headline figures are the change against today\'s services', async () => {
  const { change, projectLine } = await import('../apps/web/src/lib/services.ts');
  const today = { name: 'Today', mode: 'reg', hw: 30, hours: 18, st, base: { hw: 30, hours: 18, t: [42] } };
  const base = E.network([today], {}, region);
  const added = { name: 'New', mode: 'reg', hw: 30, hours: 18, st: [st[1], { name: 'East', lon: 1, lat: 0 }] };
  const full = E.network([today, added], {}, region);
  const c = change(full, base);
  assert.ok(Math.abs(c.capex - E.analyzeLine(added, region).capex) < 1e-9, 'capital cost is the new line only');
  assert.ok(Math.abs(c.total - (full.total - base.total)) < 1e-9);
  assert.equal(change(full, null).total, full.total, 'with services off the figures are SIM-015');
  const p = projectLine({ name: 'P', status: 'proposed', mode: 'reg', hw: 60, hours: 18, source: '', st }, '#123456');
  assert.equal(p.base, undefined, 'SVC-016 an added project is fully costed');
});

test('SHR-005 a funded or proposed project opens as its own proposal; one under construction does not', async () => {
  const { isProposed, projectProposal } = await import('../apps/web/src/lib/services.ts');
  const pr = { name: 'Colorado Connector, Denver to Pueblo', status: 'proposed', mode: 'reg', hw: 60, hours: 18, placeholder: true, opens: '2032', note: 'Phase 2', source: 'https://example.org', st };
  assert.equal(isProposed(pr), true);
  assert.equal(isProposed({ ...pr, status: 'funded' }), true);
  assert.equal(isProposed({ ...pr, status: 'construction' }), false);
  const p = projectProposal(pr, '#1f5fbf');
  assert.equal(p.name, pr.name);
  assert.equal(p.lines.length, 1);
  assert.equal(p.lines[0].base, undefined, 'scored as new service, not as today\'s');
  assert.match(p.comments[0].text, /Proposed, expected 2032\. Phase 2\. .*placeholders.*Source: https:\/\/example\.org/);
  const back = E.sanitizeProposal(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(back.lines[0].st.map((s) => s.name), st.map((s) => s.name), 'it survives import like any proposal');
});

test('SVC-018 a project under construction joins the baseline at no capital cost; funded and proposed ones do not', async () => {
  const { baselineLines } = await import('../apps/web/src/lib/services.ts');
  const pr = (status) => ({ name: status, status, mode: 'brt', hw: 4, hours: 20, source: '', st });
  const f = { region: 'f', built: '', feeds: [], lines: [], projects: [pr('construction'), pr('funded'), pr('proposed')] };
  const b = baselineLines(f);
  assert.deepEqual(b.map((l) => l.name), ['construction']);
  assert.deepEqual(b[0].base, { hw: 4, hours: 20 });
  assert.equal(E.analyzeLine(b[0], region).capex, 0, 'already built in the model');
});

test('SVC-021 hand-entered existing lines join the baseline, are not offered as proposals, and say they are approximate', async () => {
  const { baselineLines, isProposed } = await import('../apps/web/src/lib/services.ts');
  const pr = (status) => ({ name: status, status, mode: 'tram', hw: 15, hours: 19, source: '', st });
  const f = { region: 'f', built: '', feeds: [], lines: [], projects: [pr('existing'), pr('proposed')] };
  assert.deepEqual(baselineLines(f).map((l) => l.name), ['existing']);
  assert.equal(isProposed(pr('existing')), false);
  assert.equal(isProposed(pr('proposed')), true);
  let n = 0;
  for (const file of ['utah', 'new-mexico', 'arizona', 'oklahoma']) {
    const c = JSON.parse(readFileSync(new URL(`../data/curated/${file}.json`, import.meta.url), 'utf8'));
    for (const p of (c.projects ?? []).filter((p) => p.status === 'existing')) {
      n++;
      assert.match(p.note, /hand-entered/i, p.name);
      assert.match(p.note, /approximate/i, p.name);
    }
  }
  assert.equal(n, 1, `expected only the Oklahoma City Streetcar, found ${n}`); // decision 0061: feeds replace the others
});

// ---------- Buses in today's services (SVC-019, SVC-020, SIM-040) ----------

test('SVC-019 a feed keeps bus routes only with bus: true, and only the listed ones', () => {
  assert.ok(G.isBusType(3) && G.isBusType(200) && G.isBusType(715) && !G.isBusType(0) && !G.isBusType(4));
  const opts = { feedId: 'test', bbox: [-1, -1, 1, 1], osmStations: osm, date: '20261208' };
  assert.equal(G.deriveLines(feed, opts).lines.filter((l) => l.mode === 'bus').length, 0, 'no bus without bus: true');
  const withBus = G.deriveLines(feed, { ...opts, meta: { bus: true } }).lines;
  assert.deepEqual(withBus.map((l) => l.mode), ['bus', 'tram']);
  const bus = withBus[0];
  assert.equal(bus.name, '9 Bus');
  assert.deepEqual(bus.base.t, [30]);
  assert.equal(G.deriveLines(feed, { ...opts, meta: { bus: true, routes: ['L'] } }).lines.length, 1, 'only listed bus routes');
  assert.equal(G.deriveLines(feed, { ...opts, meta: { bus: true, routes: ['9'] } }).lines.length, 2, 'listed by short name');
  assert.ok(G.keepRoute({ route_id: 'L', route_type: '0' }, { bus: true, routes: ['9'] }), 'rail routes are always kept');
});

test('SVC-020 bus lines keep both ends and stops at least 2 km apart, with times between kept stops', () => {
  // 26 stops every 400 m along the equator (0.0036° ≈ 400 m), one bus every 30 min, 1 min between stops.
  const n = 26, at = (m) => `${pad(6 + Math.floor(m / 60))}:${pad(m % 60)}:00`;
  const rows = ['trip_id,arrival_time,departure_time,stop_id,stop_sequence'];
  for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) rows.push(`T${k},${at(k * 30 + i)},${at(k * 30 + i)},q${i},${i + 1}`);
  const f = {
    agency: csv('agency_id,agency_name\nA,Coach'), routes: csv('route_id,agency_id,route_short_name,route_long_name,route_type\nC,A,C,Coach,3'),
    trips: csv(['route_id,service_id,trip_id,direction_id', ...[0, 1, 2, 3].map((k) => `C,wk,T${k},0`)].join('\n')),
    stopTimes: csv(rows.join('\n')),
    stops: csv(['stop_id,stop_name,stop_lat,stop_lon', ...Array.from({ length: n }, (_, i) => `q${i},Stop ${i},0,${(i * 0.0036).toFixed(4)}`)].join('\n')),
    calendar: feed.calendar, calendarDates: [],
  };
  const [l] = G.deriveLines(f, { feedId: 'c', bbox: [-1, -1, 1, 1], osmStations: [], date: '20261208', meta: { bus: true } }).lines;
  assert.equal(l.mode, 'bus');
  assert.equal(l.st[0].name, 'Stop 0'); assert.equal(l.st.at(-1).name, 'Stop 25');
  assert.ok(l.st.length >= 5 && l.st.length <= 7, `about one stop in five, got ${l.st.length}`);
  assert.equal(l.base.t.reduce((s, x) => s + x, 0), 25, 'segment times add up to the run time');
  for (let i = 1; i < l.st.length - 1; i++) assert.ok(G.metres(l.st[i - 1], l.st[i]) >= 2000 - 1);
  assert.deepEqual(G.spacedStops([{ lon: 0, lat: 0 }, { lon: 0.001, lat: 0 }]), [0, 1]);
});

test('SIM-040 a bus line is baseline only: dropped on import, no local riders, and it lowers what a duplicate rail line adds', async () => {
  const { change } = await import('../apps/web/src/lib/services.ts');
  assert.ok(!E.DRAWABLE.includes('bus'));
  const p = E.sanitizeProposal({ lines: [{ name: 'b', mode: 'bus', hw: 30, hours: 18, st }, { name: 'r', mode: 'reg', hw: 30, hours: 18, st }] }, region);
  assert.deepEqual(p.lines.map((l) => l.mode), ['reg'], 'bus lines are dropped on import');
  const bus = { name: 'Coach', mode: 'bus', hw: 30, hours: 18, st, base: { hw: 30, hours: 18, t: [50] } };
  assert.equal(E.network([{ ...bus, st: [st[0], { name: 'Near', lon: 0.05, lat: 0 }] }], {}, region).total, 0, 'no local riders on a 5.6 km bus');
  assert.equal(E.analyzeLine(bus, region).capex, 0);
  assert.equal(E.seg(st[0], st[1], 'bus', region).ex, 0, 'never reuses a rail corridor');
  const rail = { name: 'New', mode: 'reg', hw: 30, hours: 18, st };
  const alone = E.network([rail], {}, region).total;
  const withBus = change(E.network([bus, rail], {}, region), E.network([bus], {}, region)).total;
  assert.ok(withBus < alone, `rail adds fewer riders beside a bus: ${withBus.toFixed(0)} < ${alone.toFixed(0)}`);
  assert.ok(withBus > 0);
});

// ---------- Large feeds (SVC-023) ----------

test('SVC-023 streaming a feed keeps only the stop times it needs and derives the same lines', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'gtfs-'));
  const cell = (v) => (/[",]/.test(v ?? '') ? `"${String(v).replace(/"/g, '""')}"` : (v ?? ''));
  const toCsv = (rows) => { const h = Object.keys(rows[0]); return [h.join(','), ...rows.map((r) => h.map((k) => cell(r[k])).join(','))].join('\r\n') + '\r\n'; };
  const extra = Array.from({ length: 20000 }, (_, i) => ({ trip_id: `Z${i}`, arrival_time: '05:00:00', departure_time: '05:00:00', stop_id: 's2', stop_sequence: '1' }));
  const files = { 'agency.txt': feed.agency, 'routes.txt': feed.routes, 'trips.txt': feed.trips, 'stop_times.txt': [...feed.stopTimes, ...extra],
    'stops.txt': feed.stops, 'calendar.txt': feed.calendar, 'calendar_dates.txt': feed.calendarDates };
  for (const [n, rows] of Object.entries(files)) writeFileSync(join(dir, n), '﻿' + toCsv(rows));
  const { feed: f, date } = await G.readFeedFor(dir, {}, '2026-11-28');
  assert.equal(date, '20261208');
  assert.ok(f.stopTimes.every((x) => /^[LR]\d$/.test(x.trip_id)), 'only the rail trips that run that day, in both directions');
  assert.equal(f.stopTimes.length, 29, '9 trips of 3 stops and 1 of 2');
  const opts = { feedId: 'test', bbox: [-1, -1, 1, 1], osmStations: osm, date };
  assert.deepEqual(G.deriveLines(f, opts).lines, G.deriveLines(G.readFeed(dir), opts).lines);
  assert.deepEqual(G.splitCsvLine('a,"b,""c""",d'), ['a', 'b,"c"', 'd']);
});

test('SVC-024 funiculars and passenger aerial lifts are kept as cable lines; chair and drag lifts are not', () => {
  const opts = { feedId: 'test', bbox: [-1, -1, 1, 1], osmStations: osm, date: '20261208', meta: {} };
  const as = (type) => ({ ...feed, routes: csv(`route_id,agency_id,route_short_name,route_long_name,route_type,route_color\nL,A,X,Line,${type},\nB,A,9,Bus,3,`) });
  for (const t of [7, 1400, 6, 1300, 1301, 1302, 1303]) assert.deepEqual(G.deriveLines(as(t), opts).lines.map((l) => l.mode), ['cable'], `type ${t}`);
  for (const t of [1304, 1305, 1306]) assert.equal(G.deriveLines(as(t), opts).lines.length, 0, `type ${t}`);
  assert.ok(G.isCableType('1400') && !G.isCableType(1304) && !G.isRailType(1400));
});
