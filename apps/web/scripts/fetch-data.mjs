// Downloads the latest published region data (WEB-010) into public/data for local development,
// or into another folder: node scripts/fetch-data.mjs [outdir] [--region colorado] [--skip-basemap]
// The data comes from the GitHub release made by .github/workflows/data-region.yml. The region defaults to the one
// in apps/web/data-release.json (DATA-017).
import { mkdirSync, createWriteStream, existsSync, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, d) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : d; };
const outdir = args[0] && !args[0].startsWith('--') ? args[0] : fileURLToPath(new URL('../public/data', import.meta.url));
const region = opt('--region', JSON.parse(readFileSync(new URL('../data-release.json', import.meta.url), 'utf8')).region);
const repo = process.env.GITHUB_REPOSITORY || 'patrickjohncollins/RailwayDevelopmentSimulator';
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'rds-fetch-data' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=50`, { headers });
if (!res.ok) throw new Error(`Listing releases failed: ${res.status} ${await res.text()}`);
const release = (await res.json()).find((r) => new RegExp(`^data-${region}-\\d{8}`).test(r.tag_name)); // not data-colorado-neighbours-* for colorado
if (!release) throw new Error(`No data-${region}-* release found in ${repo}`);
console.log(`Using ${release.tag_name}`);
mkdirSync(outdir, { recursive: true });
for (const a of release.assets) {
  if (flag('--skip-basemap') && a.name === 'basemap.pmtiles') continue;
  const dest = join(outdir, a.name);
  if (existsSync(dest) && statSync(dest).size === a.size) { console.log(`  ${a.name} already up to date`); continue; }
  const r = await fetch(a.url, { headers: { ...headers, Accept: 'application/octet-stream' } });
  if (!r.ok) throw new Error(`Downloading ${a.name} failed: ${r.status}`);
  await pipeline(Readable.fromWeb(r.body), createWriteStream(dest));
  console.log(`  ${a.name} (${(a.size / 1e6).toFixed(1)} MB)`);
}
