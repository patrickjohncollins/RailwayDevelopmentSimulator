---
title: Expand to the whole globe
date: 2026-12-02
status: Proposed
phase: future
source: chat
requirements: 
specs: 
prs: 
size: large, design first
---

# 0060 Expand to the whole globe

## Question

What would it take to grow the simulator from eight US states to the entire world, and in what order? The analysis is in [docs/global-expansion.md](../global-expansion.md).

## Options

- **Open:** Prove the model outside the US first with one small region on today's pipeline (decision 0031), recommended
- **Open:** Go straight to the tiled global data architecture (decision 0032)
- **Open:** After the architecture, expand continent by continent, starting with Europe
- **Open:** Build railways and places as a matrix of GitHub Actions jobs by country, recommended
- **Open:** Build on a small persistent server that keeps a filtered planet up to date, which costs roughly $20 to $60 a month (estimate)
- **Open:** Build on GitHub's larger runners, which need a GitHub Team organisation

## Consequences

Nothing in this record is decided yet. One question the analysis raised is settled in decision 0061: agency GTFS feeds are used wherever they exist, without a licence check. The analysis finds that hosting the world costs roughly $5 to $70 a month (estimate), and that the limits are architectural instead: the browser loads the whole region, one job builds all the data, and the engine routes every station pair. Decision 0032 is the prerequisite for anything beyond a few more regions.

## Sources

- Project chat, 2 December 2026: Patrick: "Do some analysis on what it would take to expand the simulator to the entire globe"
- Project chat, 3 December 2026: Patrick on GTFS licences (decision 0061)
- [docs/global-expansion.md](../global-expansion.md)
