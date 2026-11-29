---
title: Cloudflare Pages and R2
date: 2026-11-28
status: Accepted
phase: hosting
source: chat
requirements: WEB-023
specs: 
prs: 25, 31, 32, 34
---

# 0022 Cloudflare Pages and R2

## Question

GitHub Pages is near its 1 GB limit. Where do we host?

## Options

- **Chosen:** Cloudflare Pages with region data in R2, on the free tier
- **Rejected:** Stay on GitHub Pages
- **Deferred:** Supabase for proposals and accounts (planned)
- **Rejected:** Serve from pjcollins.org
- **Deferred:** A new domain of its own

## Consequences

Live at railsimulator.pages.dev with PR previews; GitHub Pages is retired.

## Notes

Supabase was planned to hold accounts and proposals; decision 0035 drops it in favour of GitHub. A domain of the simulator's own is deferred; until then the site lives at railsimulator.pages.dev.

## Sources

- [PR 25](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/25)
- [PR 31](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/31)
- [PR 32](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/32)
- [PR 34](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/34)
- Project chat, 28 November 2026. This record is the first written account of the decision's reasoning.
