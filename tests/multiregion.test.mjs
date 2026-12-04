// Tests for several served regions (WEB-029) and money in each region's currency (WEB-030).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { releaseTarget, servedPrefixes, defaultRegion } from '../apps/web/src/lib/release.ts';
import { pickRegion, dataDir, regionHref, outsideRegion, REGIONS, DEFAULT_REGION, DATA_DIR } from '../apps/web/src/lib/dataFiles.ts';
import { handleDataRequest } from '../apps/web/src/lib/dataRoute.ts';
import { money, amount, gradeBands, currencyOf, USD } from '../apps/web/src/lib/money.ts';
import { checkManifest, buildEnv } from '../data/scripts/region-manifest.mjs';
import { prunePlan } from '../data/scripts/prune-r2.mjs';
import { convert } from '../data/scripts/osm-to-region.mjs';

const two = {
  region: 'colorado-neighbours',
  regions: [
    { id: 'colorado-neighbours', name: 'Colorado and neighbouring states', prefix: 'data-colorado-neighbours-20261201-r9' },
    { id: 'switzerland', name: 'Switzerland', prefix: 'data-switzerland-20261210' },
  ],
};

test('WEB-029 each listed region is served from its own prefix, and plain data paths from the default region', async () => {
  assert.deepEqual(releaseTarget(two, ['switzerland', 'region-switzerland.json']), { prefix: 'data-switzerland-20261210', path: 'region-switzerland.json' });
  assert.deepEqual(releaseTarget(two, ['colorado-neighbours', 'region-colorado-neighbours.json']), { prefix: 'data-colorado-neighbours-20261201-r9', path: 'region-colorado-neighbours.json' });
  assert.deepEqual(releaseTarget(two, ['basemap.pmtiles']), { prefix: 'data-colorado-neighbours-20261201-r9', path: 'basemap.pmtiles' });
  assert.deepEqual(releaseTarget(two, 'basemap.pmtiles'), { prefix: 'data-colorado-neighbours-20261201-r9', path: 'basemap.pmtiles' });
  // An unknown region falls through to the default prefix with its folder kept, which the data route refuses.
  const t = releaseTarget(two, ['france', 'basemap.pmtiles']);
  const files = { 'data-switzerland-20261210/region-switzerland.json': '{}' };
  const bucket = { async head(k) { return files[k] ? { size: 2, httpEtag: '"e"' } : null; }, async get(k) { return files[k] ? { size: 2, httpEtag: '"e"', body: new Blob([files[k]]).stream() } : null; } };
  assert.equal((await handleDataRequest(new Request('https://x.test/'), bucket, t.prefix, t.path)).status, 404);
  const s = releaseTarget(two, ['switzerland', 'region-switzerland.json']);
  assert.equal((await handleDataRequest(new Request('https://x.test/'), bucket, s.prefix, s.path)).status, 200);
  assert.equal(defaultRegion(two).id, 'colorado-neighbours');
});

test('WEB-029 the address picks the region, and the picker keeps the proposal in the address', () => {
  assert.equal(pickRegion(''), DEFAULT_REGION);
  assert.equal(pickRegion('?region=nowhere'), DEFAULT_REGION, 'a region the site does not serve opens the default');
  assert.equal(pickRegion(`?region=${REGIONS[0].id}`), REGIONS[0].id);
  assert.equal(DATA_DIR, 'data/', 'outside a browser the default region loads');
  assert.equal(dataDir(DEFAULT_REGION), 'data/');
  assert.equal(dataDir('switzerland'), 'data/switzerland/');
  assert.equal(regionHref('https://site.test/app/?x=1#p=abc', 'switzerland'), 'https://site.test/app/?x=1&region=switzerland#p=abc');
  assert.equal(regionHref('https://site.test/?region=switzerland#p=abc', DEFAULT_REGION), 'https://site.test/#p=abc');
});

test('WEB-029 stations outside the region are counted, not dropped', () => {
  const lines = [{ name: 'L', mode: 'reg', hw: 30, hours: 18, st: [{ name: 'a', lon: 8.5, lat: 47.4 }, { name: 'b', lon: -105, lat: 39.7 }, { name: 'c', lon: -104.8, lat: 38.8 }] }];
  assert.equal(outsideRegion(lines, [-111, 37, -102, 45]), 1);
  assert.equal(outsideRegion(lines, [5.9, 45.8, 10.5, 47.8]), 2);
  assert.equal(lines[0].st.length, 3);
});

test('WEB-029 the site lists its regions with a default, and pruning keeps every listed prefix', () => {
  const release = JSON.parse(readFileSync(new URL('../apps/web/data-release.json', import.meta.url), 'utf8'));
  assert.ok(release.regions.some((r) => r.id === release.region), 'the default region is listed');
  for (const r of release.regions) {
    assert.match(r.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(r.name.trim());
    assert.match(r.prefix, new RegExp(`^data-${r.id}-\\d{8}(-r\\d+)?$`));
  }
  const all = ['data-colorado-neighbours-20261129', 'data-colorado-neighbours-20261130-r6', 'data-colorado-neighbours-20261201', 'data-colorado-neighbours-20261201-r9',
    'data-switzerland-20261201', 'data-switzerland-20261205', 'data-switzerland-20261210'];
  const plan = prunePlan(all, servedPrefixes({ ...two, regions: [two.regions[0], { ...two.regions[1], prefix: 'data-switzerland-20261201' }] }), 'data-switzerland-20261210');
  assert.ok(plan.keep.includes('data-colorado-neighbours-20261201-r9') && plan.keep.includes('data-switzerland-20261201'));
  assert.deepEqual(plan.remove, ['data-colorado-neighbours-20261129', 'data-colorado-neighbours-20261130-r6']);
  const workflow = readFileSync(new URL('../.github/workflows/data-region.yml', import.meta.url), 'utf8');
  assert.match(workflow, /\.regions\.map\(\(r\) => r\.prefix\)\.join\(','\)/);
});

test('WEB-030 money shows in the region\'s currency, converted from US dollars', () => {
  const chf = { code: 'CHF', perUsd: 0.8, date: '2026-12-04', source: 'https://example.test/rates' };
  assert.equal(money(1200), '$1.2B');
  assert.equal(money(1200, USD), '$1.2B');
  assert.equal(money(1200, chf), 'CHF 960M');
  assert.equal(money(25000, chf), 'CHF 20B');
  assert.equal(amount(12.5, chf), 'CHF 10.00');
  assert.equal(amount(12.5), '$12.50');
  assert.deepEqual(gradeBands().map(([, t]) => t), ['under $8', '$8 to $15', '$15 to $30', '$30 to $60', '$60 or more']);
  assert.deepEqual(gradeBands(chf)[0], ['A', 'under CHF 6.40']);
  assert.deepEqual(gradeBands(chf)[2], ['C', 'CHF 12 to CHF 24']);
  assert.equal(currencyOf(undefined), USD, 'a region without a currency shows US dollars');
  assert.equal(currencyOf({ code: 'chf', perUsd: 0.8 }), USD, 'a malformed currency is ignored');
  assert.equal(currencyOf(chf), chf);
});

test('WEB-030 a manifest\'s currency is checked and reaches the region file', () => {
  const m = { id: 'switzerland', name: 'Switzerland', areas: [{ name: 'Switzerland', extract: 'https://download.geofabrik.de/europe/switzerland-latest.osm.pbf', outline: 'https://download.geofabrik.de/europe/switzerland.poly' }] };
  const currency = { code: 'CHF', perUsd: 0.8, date: '2026-12-04', source: 'https://www.snb.ch/en/' };
  assert.deepEqual(checkManifest({ ...m, currency }), []);
  assert.equal(checkManifest({ ...m, currency: { ...currency, code: 'franc', perUsd: 0 } }).length, 2);
  assert.equal(buildEnv({ ...m, currency }).CURRENCY, JSON.stringify(currency));
  assert.equal(buildEnv(m).CURRENCY, '');
  assert.deepEqual(convert([], { id: 's', name: 'S', bbox: [5.9, 45.8, 10.5, 47.8], currency }).region.currency, currency);
  assert.equal(convert([], { id: 's', name: 'S', bbox: [5.9, 45.8, 10.5, 47.8] }).region.currency, undefined);
});
