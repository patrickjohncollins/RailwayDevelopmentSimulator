// DEC-007: merge a pull request that changes only specs and documentation once CI has passed on it.
// The workflow .github/workflows/merge-docs.yml runs this file from the default branch. It never checks out,
// installs or runs code from the pull request: it reads the pull request through the GitHub API only.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Folders whose non-executable files count as documentation.
const DOC_DIRS = ['specs/', 'docs/', 'knowledge/'];
// File types allowed inside those folders. Markdown is allowed anywhere else too.
const DOC_TYPES = /\.(md|svg|png|jpe?g|gif|webp|txt)$/i;
// Markdown that sets the rules rather than describing the work: changes to these wait for Patrick.
const RULE_FILES = new Set(['AGENTS.md', 'CLAUDE.md', 'specs/000-constitution.md']);
// GitHub returns at most 3000 files for a pull request; anything that large waits for a person.
export const MAX_FILES = 3000;
export const HOLD_LABEL = 'no-auto-merge';

/** Why one path is not documentation, or null when it is. */
export function pathProblem(path) {
  if (typeof path !== 'string' || path === '') return 'empty path';
  if (path.startsWith('/') || path.split('/').some((p) => p === '..' || p === '.' || p === '')) return `${path}: unexpected path`;
  if (path.startsWith('.github/')) return `${path}: workflows and repository settings`;
  if (RULE_FILES.has(path)) return `${path}: project rules`;
  if (DOC_DIRS.some((d) => path.startsWith(d)) && DOC_TYPES.test(path)) return null;
  if (/\.md$/i.test(path)) return null;
  return `${path}: not documentation`;
}

/**
 * Classifies a pull request's changed files, as GitHub's "list pull request files" returns them.
 * A rename is judged on both its old and its new path, so moving code into docs/ does not count as a docs change.
 */
export function classifyFiles(files, changedFiles) {
  const problems = [];
  if (!Array.isArray(files) || files.length === 0) problems.push('no changed files');
  else {
    if (files.length >= MAX_FILES) problems.push(`${files.length} files is too many to check`);
    if (changedFiles !== undefined && changedFiles !== files.length) problems.push(`listed ${files.length} of ${changedFiles} changed files`);
    for (const f of files) {
      const paths = f.previous_filename === undefined ? [f.filename] : [f.filename, f.previous_filename];
      for (const path of paths) {
        const p = pathProblem(path);
        if (p) problems.push(p);
      }
    }
  }
  return { docsOnly: problems.length === 0, problems };
}

/** Decides whether to merge: the CI run that finished, its pull request, and that pull request's files. */
export function decide({ run, pr, files, repo, defaultBranch }) {
  const reasons = [];
  if (run.event !== 'pull_request') reasons.push(`CI ran for ${run.event}, not a pull request`);
  if (run.conclusion !== 'success') reasons.push(`CI ${run.conclusion}`);
  if (pr.state !== 'open') reasons.push(`pull request is ${pr.state}`);
  if (pr.draft) reasons.push('pull request is a draft');
  if (pr.head?.repo?.full_name !== repo) reasons.push('pull request comes from a fork');
  if (pr.base?.ref !== defaultBranch) reasons.push(`pull request targets ${pr.base?.ref}, not ${defaultBranch}`);
  if (pr.head?.sha !== run.head_sha) reasons.push('pull request has newer commits than the CI run');
  if ((pr.labels ?? []).some((l) => l.name === HOLD_LABEL)) reasons.push(`labelled ${HOLD_LABEL}`);
  const { problems } = classifyFiles(files, pr.changed_files);
  reasons.push(...problems);
  return { merge: reasons.length === 0, reasons };
}

async function api(path, init = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      'x-github-api-version': '2022-11-28',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body };
}

async function listFiles(repo, number) {
  const files = [];
  for (let page = 1; page <= MAX_FILES / 100; page++) {
    const { ok, status, body } = await api(`/repos/${repo}/pulls/${number}/files?per_page=100&page=${page}`);
    if (!ok) throw new Error(`listing files of #${number}: HTTP ${status}`);
    files.push(...body);
    if (body.length < 100) break;
  }
  return files;
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const run = event.workflow_run;
  const defaultBranch = event.repository.default_branch;
  const summary = [];
  for (const { number } of run.pull_requests ?? []) {
    const got = await api(`/repos/${repo}/pulls/${number}`);
    if (!got.ok) throw new Error(`reading #${number}: HTTP ${got.status}`);
    const files = await listFiles(repo, number);
    const { merge, reasons } = decide({ run, pr: got.body, files, repo, defaultBranch });
    if (!merge) {
      summary.push(`#${number} left for review: ${reasons.slice(0, 10).join('; ')}`);
      continue;
    }
    // `sha` makes GitHub refuse the merge if a commit landed after the files were checked.
    const res = await api(`/repos/${repo}/pulls/${number}/merge`, {
      method: 'PUT',
      body: JSON.stringify({ merge_method: 'merge', sha: run.head_sha }),
    });
    // A refused merge (conflict, moved head, branch rule) leaves the pull request for a person; it is not a failure here.
    summary.push(res.ok ? `#${number} merged: specs and documentation only` : `#${number} not merged: HTTP ${res.status} ${res.body.message ?? ''}`);
  }
  if (!summary.length) summary.push('No pull request in this repository goes with this CI run.');
  console.log(summary.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary.map((s) => `- ${s}`).join('\n') + '\n');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
