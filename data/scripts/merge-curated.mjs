// DATA-017: joins the curated files of a region's areas (data/curated/<area>.json) into one, for the converter and the services build.
// Usage: node data/scripts/merge-curated.mjs <region id> <out.json> <area.json> ...
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * DATA-017: lists are joined (feeds once per id, the first kept), and visitor multipliers, profile assignments,
 * commuters and parking minutes (DATA-010) are merged by town name, the first area winning. Returns the merged file and any clashes.
 */
export function mergeCurated(id, files) {
  const out = { region: id, note: files.map((f) => f.note).filter(Boolean)[0] ?? '', gtfs: [], projects: [], visitors: {}, profiles: {}, commuters: {}, parking: {}, ranges: [] };
  const clashes = [];
  for (const f of files) {
    for (const g of f.gtfs || []) if (!out.gtfs.some((x) => x.id === g.id)) out.gtfs.push(g);
    out.projects.push(...(f.projects || []));
    out.ranges.push(...(f.ranges || []));
    for (const key of ['visitors', 'profiles', 'commuters', 'parking']) {
      for (const [town, v] of Object.entries(f[key] || {})) {
        if (town in out[key]) { if (JSON.stringify(out[key][town]) !== JSON.stringify(v)) clashes.push(`${key}.${town}`); continue; }
        out[key][town] = v;
      }
    }
  }
  return { curated: out, clashes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [id, outPath, ...paths] = process.argv.slice(2);
  if (!id || !outPath || !paths.length) { console.error('Usage: merge-curated.mjs <region id> <out.json> <area.json> ...'); process.exit(2); }
  const { curated, clashes } = mergeCurated(id, paths.map((p) => JSON.parse(readFileSync(p, 'utf8'))));
  for (const c of clashes) console.log(`::warning::Two areas give different values for ${c}; the first is kept`);
  writeFileSync(outPath, JSON.stringify(curated, null, 2));
  console.log(`Curated inputs from ${paths.length} file(s): ${curated.gtfs.length} feeds, ${curated.projects.length} projects, ${Object.keys(curated.visitors).length} visitor multipliers`);
}
