// WLD-017: joins the services files of published releases into the two files the One Earth page reads until the global
// timetable build (WLD-006) replaces them.
// Usage: node data/scripts/world-services.mjs <outdir> <services.json> <region.json> [<services.json> <region.json> ...]
//   services.json  timetables under each agency's terms, with matched stations by id only (SVC-017)
//   stations.json  the names and positions of those stations, from OpenStreetMap (ODbL), kept apart from the timetables
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const NOTICE = "Timetables derived from each agency's GTFS feed, under that agency's own terms (see feeds[].label and feeds[].terms). Not under this project's licences. Contains no OpenStreetMap data: matched stations are given by id only, and their names and positions come from stations.json (ODbL). Unofficial: not provided or endorsed by any agency.";

/** WLD-017: `inputs` are { services, region } pairs of the same release. Bus routes and projects not running today stay out. */
export function worldServices(inputs) {
  const feeds = new Map(), lines = [], projects = [], stations = new Map();
  let osmDate = null;
  for (const { services, region } of inputs) {
    const byId = new Map(region.stations.filter((s) => s.id).map((s) => [s.id, s]));
    const kept = services.lines.filter((l) => l.mode !== 'bus' && l.st.every((s) => s.name || byId.has(s.id)));
    for (const f of services.feeds) {
      const n = kept.filter((l) => l.feed === f.id).length;
      if (!n) continue;
      if (feeds.has(f.id)) throw new Error(`Feed ${f.id} is in two inputs, so its lines would be drawn twice`);
      feeds.set(f.id, { ...f, lines: n });
    }
    for (const l of kept) for (const s of l.st) if (!s.name) { const o = byId.get(s.id); stations.set(s.id, [o.name, o.lon, o.lat]); }
    lines.push(...kept);
    projects.push(...(services.projects ?? []).filter((p) => p.status === 'existing' && p.mode !== 'bus' && p.st.every((s) => s.name)));
    if (region.osmDate && (!osmDate || region.osmDate < osmDate)) osmDate = region.osmDate;
  }
  return {
    services: { region: 'earth', built: inputs.map((i) => i.services.built).sort()[0] ?? '', notice: NOTICE, feeds: [...feeds.values()], lines, projects },
    stations: { source: 'OpenStreetMap', attribution: '© OpenStreetMap contributors', license: 'ODbL-1.0', osmDate, stations: Object.fromEntries([...stations].sort(([a], [b]) => (a < b ? -1 : 1))) },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [out, ...files] = process.argv.slice(2);
  if (!out || !files.length || files.length % 2) { console.error('Usage: world-services.mjs <outdir> <services.json> <region.json> ...'); process.exit(2); }
  const read = (f) => JSON.parse(readFileSync(f, 'utf8')), inputs = [];
  for (let i = 0; i < files.length; i += 2) inputs.push({ services: read(files[i]), region: read(files[i + 1]) });
  const w = worldServices(inputs);
  mkdirSync(out, { recursive: true });
  for (const k of ['services', 'stations']) writeFileSync(join(out, `${k}.json`), JSON.stringify(w[k]) + '\n');
  console.log(`${w.services.lines.length} lines from ${w.services.feeds.length} feeds, ${Object.keys(w.stations.stations).length} stations, ${w.services.projects.length} hand-entered`);
}
