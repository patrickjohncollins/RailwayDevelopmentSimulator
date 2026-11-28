---
title: Publishing and accounts
date: 2026-11-28
status: Proposed
phase: future
source: repo
requirements: SHR-007, SHR-011, SHR-020, SHR-022
specs: 
prs: 
size: large
---

# 0029 Publishing and accounts

## Question

Published proposals with server re-scoring, after moderation, reporting, rate limits and personal data are specified. Move tiles to an R2 custom domain with caching before launch.

## Options

- **Open:** Re-score in a scheduled GitHub Actions indexer that writes the gallery to R2 (SHR-020)
- **Open:** Re-score in a Cloudflare Worker beside the R2 data, which needs the paid plan's CPU time
- **Rejected:** Keep Supabase for accounts and proposals
- **Rejected:** Node, Fastify and PostGIS, as docs/design.md still says

## Consequences

Principle 6 needs the server to re-run the engine. The review recommended the Worker option; D22 only planned Supabase. Decision 0033 moves accounts and storage to GitHub, so Supabase and a server of our own fall away. The analysis recommends the GitHub Actions indexer, because a free Worker's 10 ms CPU limit is too small to run the engine.

## Sources

- Design review of 28 November 2026, roadmap item 6
