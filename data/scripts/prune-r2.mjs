// WEB-027: chooses which R2 release prefixes to delete after an upload.
// Usage: node data/scripts/prune-r2.mjs <served prefixes, comma separated> <uploaded prefix>  (prefixes on stdin, one per line)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Release tags are data-<region>-<yyyymmdd>, optionally -r<run>.
const TAG = /^data-([a-z0-9-]+?)-(\d{8})(?:-r(\d+))?$/;

/**
 * WEB-027: each region keeps its newest two releases; the served prefixes (WEB-029: one per served region) and the one
 * just uploaded are never deleted.
 * Other prefixes that are not release tags are left alone.
 */
export function prunePlan(prefixes, served, uploaded, keepPerRegion = 2) {
  const kept = new Set([...(Array.isArray(served) ? served : [served]), uploaded]);
  const byRegion = new Map();
  for (const p of new Set(prefixes)) {
    const m = TAG.exec(p);
    if (!m) continue;
    const key = m[2] + String(m[3] ?? 0).padStart(8, '0');
    if (!byRegion.has(m[1])) byRegion.set(m[1], []);
    byRegion.get(m[1]).push({ p, key });
  }
  const keep = [];
  const remove = [];
  for (const [, list] of [...byRegion].sort(([a], [b]) => (a < b ? -1 : 1))) {
    list.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    const newest = new Set(list.slice(-keepPerRegion).map((x) => x.p));
    for (const { p } of list) (newest.has(p) || kept.has(p) ? keep : remove).push(p);
  }
  return { keep, remove };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [served, uploaded] = process.argv.slice(2);
  if (!served || !uploaded) { console.error('Usage: prune-r2.mjs <served prefixes> <uploaded prefix> < prefixes'); process.exit(2); }
  const prefixes = readFileSync(0, 'utf8').split(/\s+/).map((s) => s.replace(/\/$/, '')).filter(Boolean);
  for (const p of prunePlan(prefixes, served.split(',').filter(Boolean), uploaded).remove) console.log(p);
}
