---
title: One seamless world, with no regions and no data borders
date: 2026-12-05
status: Accepted
phase: real-map
source: chat
requirements: WEB-029, WEB-002
specs: 004, 005, 011
prs: 
size: large, in stages
---

# 0069 One seamless world, with no regions and no data borders

## Question

The site serves two regions, Colorado with its neighbours and Switzerland, built, loaded and scored separately and chosen with a region picker (decision 0062). Patrick: "i dont want a region picker. i want to see the whole world." Claude first proposed a world map on which each region loads when you zoom in, with labelled region outlines and each proposal belonging to the region of its first station. Patrick rejected the premise: "there are no regions. there is only the planet earth", then "there must be no data borders". So the question became how to make one world with no seams anywhere, and in what order.

## Options

- **Chosen:** One world. No region picker, region names, outlines or per-proposal region anywhere in the interface or in links, and proposals may go anywhere, across any border (Patrick)
- **Chosen:** One world dataset cut into a uniform grid of 1° tiles that load as the view moves, assembled from today's per-area builds, with ids unique worldwide and cross-border features kept whole (Claude's design for Patrick's "no data borders"; the tile size is a placeholder)
- **Chosen:** A proposal is scored on everything within the engine's reach of its stations, set by distance and never by tiles, so a result does not depend on where tile edges fall or what is loaded (Claude's design, spec 011 WLD-009)
- **Chosen:** Money in the currency of where each line runs, with totals in US dollars and a mixed-currencies label when lines differ (Claude's design, following decision 0062)
- **Chosen:** Staged: stage 1 ships the seamless world from today's two data sets, stage 2 extends coverage country by country, stage 3 precomputes baselines for continental scale (Claude's recommendation)
- **Chosen:** Spec and decision first, reviewed by Patrick before any code (Patrick, on the decision card)
- **Rejected:** Keep the region picker and add regions one by one
- **Rejected:** Load whole regions as the view moves, with labelled outlines saying "Zoom in to plan here" (Claude's first plan)
- **Rejected:** Each proposal belongs to the region of its first station and is scored only there (Claude's first recommendation)
- **Deferred:** A global population grid such as GHSL where official counts are missing (stage 2, decision 0032)
- **Deferred:** Baselines precomputed per release, so a proposal in Europe does not re-score a continent's services (stage 3, decision 0032)
- **Deferred:** Tiles of varying size, such as a quadtree, if 1° tiles prove too big in dense cities
- **Deferred:** Construction and operating costs per country; costs stay the same placeholders everywhere

## Consequences

Spec 011 holds the requirements (WLD-001 to WLD-014), as Draft until Patrick accepts it. When stage 1 is built, WEB-029's region picker and per-region folders are retired, the map's zoom range starts at 1, and the data build gains an assembly step that turns the per-area builds into one world release. A "build area" stays only as the unit of work for the data build, never shown to users.

Today's two data sets are about 8,000 km apart, so a proposal crossing between them has nothing between its ends. The rules still hold, and the scorecard says how many stations lie outside the data's coverage. Each data set still has edges where the data stops, such as Switzerland's borders with France, Germany, Italy and Austria, until neighbouring countries are added in stage 2.

This supersedes the region picker part of decision 0062. That decision's choices of currency per place, trams and cable cars stand.

Estimated effort: stage 1 about 1.5 to 2 weeks in a few pull requests, then a full data rebuild and publish once Patrick approves it.

## Sources

- Project chat, 5 December 2026: Patrick: "i dont want a region picker. i want to see the whole world.", "there are no regions. there is only the planet earth.", "today's data borders - there must be no data borders", then "Spec and decision first" on the decision card
- [Spec 011 Seamless world](../../specs/011-seamless-world/spec.md)
