// Serves region data files from object storage at data/<file name> (WEB-023). Pure: the Pages Function in
// functions/data/[[path]].ts passes in the request and the R2 bucket binding, and the tests pass in a fake bucket.

export interface DataObject { size: number; httpEtag: string }
export interface DataObjectBody extends DataObject { body: ReadableStream | null }
export interface DataBucket {
  head(key: string): Promise<DataObject | null>;
  get(key: string, options?: { range?: { offset: number; length: number } }): Promise<DataObjectBody | null>;
}
export interface ByteRange { offset: number; length: number }

// Data files are flat names such as basemap.pmtiles or region-colorado.json: no folders, no "..".
const FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
// Placeholder cache times: one hour for tiles, so a new data release reaches visitors within the hour, and five minutes
// for the region, services and elevation files, which keep the same URL when data-release.json points at a new release.
export const CACHE_CONTROL = 'public, max-age=3600';
export const CACHE_CONTROL_SHORT = 'public, max-age=300';
export const cacheControl = (name: string) => (name.endsWith('.pmtiles') ? CACHE_CONTROL : CACHE_CONTROL_SHORT);

export function contentType(name: string): string {
  if (name.endsWith('.json')) return 'application/json';
  if (name.endsWith('.md')) return 'text/markdown; charset=utf-8';
  return 'application/octet-stream';
}

// WEB-023: one byte range per request, as PMTiles asks for. A header we cannot read is ignored (the whole
// file is sent), as HTTP allows; a range that starts past the end is unsatisfiable (416).
export function parseRange(header: string | null, size: number): ByteRange | null | 'unsatisfiable' {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  if (m[1] === '') {
    const n = Number(m[2]);
    if (n === 0 || size === 0) return 'unsatisfiable';
    const offset = Math.max(0, size - n);
    return { offset, length: size - offset };
  }
  const start = Number(m[1]);
  if (start >= size) return 'unsatisfiable';
  if (m[2] !== '' && Number(m[2]) < start) return null;
  const end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  return { offset: start, length: end - start + 1 };
}

const etagMatches = (header: string, etag: string) => {
  const bare = (t: string) => t.trim().replace(/^W\//, '');
  return header.trim() === '*' || header.split(',').some((t) => bare(t) === bare(etag));
};

const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });

// WEB-023: GET and HEAD, range requests (206), ETag with If-None-Match (304), and 404 for anything not in
// the chosen release.
export async function handleDataRequest(request: Request, bucket: DataBucket, prefix: string, path: string | string[] | undefined): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const name = Array.isArray(path) ? path.join('/') : (path ?? '');
  if (!FILE.test(name)) return notFound();
  const key = `${prefix}/${name}`;
  const meta = await bucket.head(key);
  if (!meta) return notFound();
  const headers = new Headers({ 'Accept-Ranges': 'bytes', ETag: meta.httpEtag, 'Cache-Control': cacheControl(name), 'Content-Type': contentType(name) });
  const ifNoneMatch = request.headers.get('If-None-Match');
  if (ifNoneMatch && etagMatches(ifNoneMatch, meta.httpEtag)) return new Response(null, { status: 304, headers });
  const range = parseRange(request.headers.get('Range'), meta.size);
  if (range === 'unsatisfiable') {
    headers.set('Content-Range', `bytes */${meta.size}`);
    return new Response(null, { status: 416, headers });
  }
  if (range) headers.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${meta.size}`);
  headers.set('Content-Length', String(range ? range.length : meta.size));
  const status = range ? 206 : 200;
  if (request.method === 'HEAD') return new Response(null, { status, headers });
  const object = await bucket.get(key, range ? { range } : undefined);
  if (!object) return notFound();
  return new Response(object.body, { status, headers });
}
