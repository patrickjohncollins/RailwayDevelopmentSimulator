// Tests for the data route that serves region files from R2 (WEB-023), with a fake bucket in memory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handleDataRequest, parseRange } from '../apps/web/src/lib/dataRoute.ts';

const files = { 'rel-1/basemap.pmtiles': new TextEncoder().encode('0123456789'), 'rel-1/region-colorado.json': new TextEncoder().encode('{"a":1}') };
const bucket = {
  async head(key) { const b = files[key]; return b ? { size: b.length, httpEtag: `"${key}"` } : null; },
  async get(key, options) {
    const b = files[key]; if (!b) return null;
    const part = options?.range ? b.slice(options.range.offset, options.range.offset + options.range.length) : b;
    return { size: b.length, httpEtag: `"${key}"`, body: new Blob([part]).stream() };
  },
};
const req = (headers = {}, method = 'GET') => new Request('https://example.test/data/x', { method, headers });

test('WEB-023 a range request returns 206 with Content-Range and only those bytes', async () => {
  const r = await handleDataRequest(req({ Range: 'bytes=2-5' }), bucket, 'rel-1', ['basemap.pmtiles']);
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('Content-Range'), 'bytes 2-5/10');
  assert.equal(r.headers.get('Accept-Ranges'), 'bytes');
  assert.equal(await r.text(), '2345');
});

test('WEB-023 open-ended and suffix ranges, and ranges past the end', async () => {
  assert.deepEqual(parseRange('bytes=7-', 10), { offset: 7, length: 3 });
  assert.deepEqual(parseRange('bytes=-4', 10), { offset: 6, length: 4 });
  assert.deepEqual(parseRange('bytes=8-99', 10), { offset: 8, length: 2 });
  assert.equal(parseRange('bytes=10-', 10), 'unsatisfiable');
  assert.equal(parseRange('bytes=5-2', 10), null, 'an unreadable range is ignored');
  assert.equal(parseRange('bytes=0-1,4-5', 10), null, 'several ranges are not supported, so the whole file is sent');
  const r = await handleDataRequest(req({ Range: 'bytes=20-' }), bucket, 'rel-1', ['basemap.pmtiles']);
  assert.equal(r.status, 416);
  assert.equal(r.headers.get('Content-Range'), 'bytes */10');
});

test('WEB-023 a plain GET returns the whole file with its type, and HEAD returns no body', async () => {
  const r = await handleDataRequest(req(), bucket, 'rel-1', 'region-colorado.json');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Content-Type'), 'application/json');
  assert.equal(r.headers.get('Content-Length'), '7');
  assert.equal(await r.text(), '{"a":1}');
  const h = await handleDataRequest(req({}, 'HEAD'), bucket, 'rel-1', 'region-colorado.json');
  assert.equal(h.status, 200);
  assert.equal(await h.text(), '');
});

test('WEB-023 a matching If-None-Match returns 304', async () => {
  const r = await handleDataRequest(req({ 'If-None-Match': '"rel-1/basemap.pmtiles"' }), bucket, 'rel-1', ['basemap.pmtiles']);
  assert.equal(r.status, 304);
});

test('WEB-023 files outside the chosen release, folders and other methods are refused', async () => {
  assert.equal((await handleDataRequest(req(), bucket, 'rel-2', ['basemap.pmtiles'])).status, 404);
  assert.equal((await handleDataRequest(req(), bucket, 'rel-1', ['..', 'secret'])).status, 404);
  assert.equal((await handleDataRequest(req(), bucket, 'rel-1', ['sub', 'basemap.pmtiles'])).status, 404);
  assert.equal((await handleDataRequest(req(), bucket, 'rel-1', [])).status, 404);
  assert.equal((await handleDataRequest(req({}, 'POST'), bucket, 'rel-1', ['basemap.pmtiles'])).status, 405);
});

test('WEB-023 the served release is set in one file and the bucket binding in wrangler.toml', () => {
  const { regions } = JSON.parse(readFileSync(new URL('../apps/web/data-release.json', import.meta.url), 'utf8')); // WEB-029: one prefix per region
  for (const { prefix } of regions) assert.match(prefix, /^data-[a-z0-9-]+-\d{8}(-r\d+)?$/);
  const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
  assert.match(toml, /binding = "DATA"/);
  assert.match(toml, /pages_build_output_dir = "apps\/web\/dist"/);
});

test('WEB-023 tiles are cached for an hour, and the files that keep their URL across releases for five minutes', async () => {
  const { cacheControl } = await import('../apps/web/src/lib/dataRoute.ts');
  assert.equal(cacheControl('basemap.pmtiles'), 'public, max-age=3600');
  assert.equal(cacheControl('region-switzerland.json'), 'public, max-age=300');
  assert.equal(cacheControl('elevation-switzerland.dem'), 'public, max-age=300');
});
