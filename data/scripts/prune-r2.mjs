// WEB-027: chooses which R2 release prefixes of a region to delete after an upload.
// Usage: node data/scripts/prune-r2.mjs <region> <served prefix> <uploaded prefix>  (prefixes on stdin, one per line)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * WEB-027: keep the served prefix, the newest one before it and the one just uploaded; delete the region's other prefixes.
 * Prefixes are release tags (data-<region>-<yyyymmdd>, optionally -r<run>), so they sort by date as text.
 */
export function prunePlan(prefixes, region, served, uploaded) {
  const re = new RegExp(`^data-${region.replace(/[^a-z0-9-]/g, '')}-(\\d{8})(?:-r(\\d+))?$`);
  const key = (p) => { const m = re.exec(p); return m ? m[1] + String(m[2] ?? 0).padStart(8, '0') : null; };
  const mine = [...new Set(prefixes)].filter((p) => key(p) !== null).sort((a, b) => (key(a) < key(b) ? -1 : 1));
  const keep = new Set([served, uploaded]);
  const before = mine.filter((p) => key(served) !== null && key(p) < key(served));
  if (before.length) keep.add(before.at(-1));
  return { keep: mine.filter((p) => keep.has(p)), remove: mine.filter((p) => !keep.has(p)) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [region, served, uploaded] = process.argv.slice(2);
  if (!region || !served || !uploaded) { console.error('Usage: prune-r2.mjs <region> <served prefix> <uploaded prefix> < prefixes'); process.exit(2); }
  const prefixes = readFileSync(0, 'utf8').split(/\s+/).map((s) => s.replace(/\/$/, '')).filter(Boolean);
  for (const p of prunePlan(prefixes, region, served, uploaded).remove) console.log(p);
}
