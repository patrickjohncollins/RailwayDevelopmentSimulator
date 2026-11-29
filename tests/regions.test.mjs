// Tests for region manifests, outlines, size guards and R2 pruning: specs/004-osm-data-pipeline DATA-017 and DATA-019, specs/005-web-app WEB-027.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkManifest, buildEnv, parsePoly, outline, areaKm2, basemapMaxZoom } from '../data/scripts/region-manifest.mjs';
import { prunePlan } from '../data/scripts/prune-r2.mjs';
import { regionFiles, REGION_ID } from '../apps/web/src/lib/dataFiles.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const manifests = readdirSync(join(root, 'data/regions')).filter((f) => f.endsWith('.json'));
const read = (f) => JSON.parse(readFileSync(join(root, 'data/regions', f), 'utf8'));

test('DATA-017 every region manifest is valid, named after its id, and has a curated file', () => {
  assert.ok(manifests.length > 0);
  for (const f of manifests) {
    const m = read(f);
    assert.deepEqual(checkManifest(m), [], f);
    assert.equal(f, `${m.id}.json`);
    JSON.parse(readFileSync(join(root, 'data/curated', `${m.id}.json`), 'utf8'));
  }
});

test('DATA-017 a bad manifest is refused before any download', () => {
  const good = read('colorado.json');
  assert.deepEqual(checkManifest({ ...good, id: 'Colorado!' }), ['id must be lowercase letters, digits and hyphens']);
  assert.deepEqual(checkManifest({ ...good, areas: [] }), ['areas must list at least one area']);
  const bad = { ...good, areas: [{ ...good.areas[0], extract: 'https://x.org/a.pbf; rm -rf /', census: 'co', tmas: { fips: '8', code: 'CO' } }] };
  assert.equal(checkManifest(bad).length, 3);
});

test('DATA-017 the build settings come from the manifest, joining every area', () => {
  const co = read('colorado.json');
  assert.deepEqual(buildEnv(co), {
    REGION: 'colorado', REGION_NAME: 'Colorado', EXTRACT_URLS: co.areas[0].extract, OUTLINE_URLS: co.areas[0].outline,
    CENSUS_STATES: 'Colorado:co', TMAS_STATE: '08', TMAS_STATE_CODE: 'CO', TMAS_YEAR: '2025',
  });
  const two = { ...co, id: 'two', name: 'Two', areas: [co.areas[0], { name: 'Wyoming', extract: 'https://e.org/wyoming-latest.osm.pbf', outline: 'https://e.org/wyoming.poly', census: 'Wyoming:wy' }] };
  const env = buildEnv(two);
  assert.equal(env.EXTRACT_URLS.split(' ').length, 2);
  assert.equal(env.CENSUS_STATES, 'Colorado:co,Wyoming:wy');
  const workflow = readFileSync(join(root, '.github/workflows/data-region.yml'), 'utf8');
  assert.match(workflow, /region-manifest\.mjs env "\$MANIFEST"/);
  assert.match(workflow, /osmium merge \$PBFS/);
  assert.match(workflow, /pmtiles extract [^\n]*\n\s*--region=build\/outline\.geojson/);
});

const POLY = `colorado
1
   -109.1 36.9
   -102.0 36.9
   -102.0 41.1
   -109.1 41.1
END
!2
   -105 39
   -104 39
   -104 40
END
END
`;

test('DATA-017 outlines are read from Geofabrik .poly files and joined, with a bounding box', () => {
  const p = parsePoly(POLY);
  assert.equal(p.length, 1);
  assert.equal(p[0].outer.length, 5); // closed
  assert.equal(p[0].holes.length, 1);
  const wy = parsePoly('wy\n1\n -111 41\n -104 41\n -104 45\n -111 45\n -111 41\nEND\nEND\n');
  const o = outline([p, wy]);
  assert.equal(o.geojson.geometry.type, 'MultiPolygon');
  assert.equal(o.geojson.geometry.coordinates.length, 2);
  assert.deepEqual(o.bbox, [-111, 36.9, -102, 45]);
});

test('DATA-019 large regions get a basemap to zoom 14', () => {
  const co = outline([parsePoly(POLY)]);
  const km2 = areaKm2(co.geojson);
  // About 7.1° by 4.2° at 39°N, less a 1° by 1° hole: roughly 270,000 km², Colorado's size.
  assert.ok(km2 > 250_000 && km2 < 290_000, String(km2));
  assert.equal(basemapMaxZoom(km2), 15);
  assert.equal(basemapMaxZoom(1_900_000), 14);
  const workflow = readFileSync(join(root, '.github/workflows/data-region.yml'), 'utf8');
  assert.match(workflow, /-gt 1900000000/);
});

test('WEB-027 R2 keeps the served release, the one before it and the new upload', () => {
  const all = ['data-colorado-20261001', 'data-colorado-20261101', 'data-colorado-20261127', 'data-colorado-20261127-r12', 'data-colorado-20261203', 'data-wyoming-20261001', 'other'];
  const plan = prunePlan(all, 'colorado', 'data-colorado-20261127', 'data-colorado-20261203');
  assert.deepEqual(plan.keep, ['data-colorado-20261101', 'data-colorado-20261127', 'data-colorado-20261203']);
  assert.deepEqual(plan.remove, ['data-colorado-20261001', 'data-colorado-20261127-r12']);
  // A rebuild of the served tag sorts after it, so it is the upload and is kept.
  assert.deepEqual(prunePlan(all, 'colorado', 'data-colorado-20261127', 'data-colorado-20261127-r12').remove, ['data-colorado-20261001', 'data-colorado-20261203']);
  // Never deletes the served prefix, even when nothing is older.
  assert.deepEqual(prunePlan(['data-colorado-20261127'], 'colorado', 'data-colorado-20261127', 'data-colorado-20261127').remove, []);
});

test('DATA-017 the app takes its data file names from the served region id', () => {
  assert.equal(REGION_ID, 'colorado');
  assert.ok(manifests.includes(`${REGION_ID}.json`));
  assert.deepEqual(regionFiles('two'), { region: 'region-two.json', services: 'services-two.json', elevation: 'elevation-two.dem' });
  const app = readFileSync(join(root, 'apps/web/src/App.tsx'), 'utf8');
  assert.doesNotMatch(app, /data\/[a-z]+-colorado\./);
});
