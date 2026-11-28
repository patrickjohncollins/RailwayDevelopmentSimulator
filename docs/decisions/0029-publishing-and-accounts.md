---
title: Publishing and accounts
date: 2026-11-28
status: Proposed
phase: future
source: repo
requirements: SHR-007, SHR-011
specs: 
prs: 
size: large
---

# 0029 Publishing and accounts

## Question

Published proposals with server re-scoring, after moderation, reporting, rate limits and personal data are specified. Move tiles to an R2 custom domain with caching before launch.

## Options

- **Open:** Score in a Cloudflare Worker beside the R2 data, keep Supabase for accounts and proposals
- **Open:** Node, Fastify and PostGIS, as docs/design.md still says

## Consequences

Principle 6 needs the server to re-run the engine. The review recommends the Worker option; D22 only planned Supabase.

## Sources

- Design review of 28 November 2026, roadmap item 6
