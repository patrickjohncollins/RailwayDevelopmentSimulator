---
title: Docs pull requests merge themselves
date: 2026-11-28
status: Accepted
phase: hosting
source: chat
requirements: DEC-007
specs: 010
prs: 42
---

# 0034 Docs pull requests merge themselves

## Question

Spec-only and docs-only pull requests merge once CI passes (0012), but an agent had to sit and watch CI to merge each one, which uses up Claude usage. How can GitHub apply that rule on its own, without ever merging code unreviewed?

## Options

- **Chosen:** A workflow that runs when CI finishes, from the default branch, reads the pull request's files through the API and merges it with the exact commit CI passed on, if every file is documentation
- **Chosen:** A merge commit, as Patrick's own merges use
- **Chosen:** Changes to `AGENTS.md`, `CLAUDE.md`, the constitution and anything under `.github/` wait for Patrick, since they set the rules
- **Rejected:** GitHub's built-in auto-merge with a ruleset that requires CI, because it needs admin settings, and a commit pushed after auto-merge is turned on still merges once CI passes unless something turns it off in time
- **Rejected:** A `pull_request_target` workflow, which runs with a write token beside the pull request's code
- **Rejected:** Merging with Patrick's personal access token so that merges come from him and send him no email, because it needs a long-lived secret with his rights
- **Rejected:** Squash merges, which would differ from the history Patrick's merges make
- **Rejected:** Agents keep watching CI and merging docs pull requests themselves

## Consequences

Agents open docs pull requests ready for review and move on. No repository setting has to change: the workflow asks for its own write permission, and `main` has no rule that blocks a merge by the workflow's token. Fork pull requests always wait for a person. Because the workflow's token merges, GitHub does not start other workflows for that push, so CI does not run again on `main` after a docs merge (it already passed on the pull request); Cloudflare Pages deploys through its own Git connection and is not affected. Patrick gets one "merged" notification per docs pull request, since the merge comes from GitHub Actions rather than from him. A label `no-auto-merge` holds a docs pull request for review.

## Sources

- Project chat, 28 November 2026: Patrick asked for the merge rule to run unattended in GitHub, with auto-merge on spec and docs pull requests.
