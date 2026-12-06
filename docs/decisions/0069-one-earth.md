---
title: One Earth, built from a blank slate
date: 2026-12-05
status: Accepted
phase: real-map
source: chat
requirements: WEB-029, WEB-002, WEB-018
specs: 004, 005, 011
prs: 109, 110, 111, 112
size: large, in stages
---

# 0069 One Earth, built from a blank slate

## Question

The site serves two regions, Colorado with its neighbours and Switzerland, built, released and scored separately and chosen with a region picker (decision 0062). Patrick: "i dont want a region picker. i want to see the whole world." Claude proposed, in turn, loading regions as the map moves, then stitching the two regions' builds into a world grid. Patrick rejected both: "there are no regions. there is only the planet earth", "there must be no data borders", and "i want a start-from-blank-slate approach. i want one region, this is the earth." So the question became how to build one dataset and one app for the whole Earth from planet-wide sources, and in what order.

## Options

- **Chosen:** One Earth. No regions anywhere in the code, data, URLs, proposals or interface, and proposals may go anywhere on Earth (Patrick)
- **Chosen:** A blank-slate build from planet-wide sources in one pipeline: OpenStreetMap railways, the GHSL population grid, Mapterhorn elevation, and every open GTFS feed with rail (Patrick asked for a blank slate; the sources are Claude's proposal, spec 011)
- **Chosen:** One tile format for the engine at Web Mercator zoom 8, plus one railway vector tile file for the map (Claude's proposal; the tile size is a placeholder)
- **Chosen:** Scoring area set by distance, never by tiles, so results have no seams (Claude's proposal, WLD-008)
- **Chosen:** Stages that are each usable: rails and terrain, then people, then today's services, then continental speed (Claude's proposal)
- **Chosen:** Spec and decision first, reviewed by Patrick before any code (Patrick, on the decision card)
- **Chosen:** Railways from OpenStreetMap's planet file, streamed twice from its AWS mirror through osmium on a free GitHub runner, so the 96 GB file is never stored (Claude, when Stage A started; WLD-002)
- **Rejected:** Railways from Overture Maps' rail segments through DuckDB, the spec's first choice: quick to read (Switzerland in 12 s), but without stations, aerial lifts, or the usage, service and heritage tags that tell main lines from branches and sidings
- **Chosen:** The Earth is the site's home page, railsimulator.pages.dev, from stage A (Patrick, 6 December 2026: "not railsimulator.pages.dev/earth but railsimulator.pages.dev"); the region site moves, unchanged and unlinked, to /regions until stage B, and older links that name a region open it (Claude, WLD-016)
- **Rejected:** The Earth at its own page, /earth, beside the region site at the home page (Claude's first plan)
- **Chosen:** Grades from Mapterhorn tiles fetched along each line, zoom 8 for the whole line and zoom 12 up to 200 tiles, with a terrain index from height alone as a placeholder (Claude, WLD-016)
- **Rejected:** The planet file on a rented machine, since streaming makes the extra machine and account unnecessary
- **Rejected:** Keep the region picker and add regions one by one
- **Rejected:** Load whole regions as the map moves, with labelled outlines, each proposal belonging to the region of its first station (Claude's first plan)
- **Rejected:** Stitch the existing region builds into a world grid and add countries one by one (Claude's second plan, rejected as not a blank slate)
- **Rejected:** Download the 90 GB planet file on a GitHub-hosted runner, which has 14 GB of disk
- **Deferred:** Construction and operating costs per country; the same placeholder costs apply everywhere
- **Deferred:** WebAssembly for the engine, if stage D needs it (decision 0032)

## Consequences

Spec 011 holds the requirements (WLD-001 to WLD-015), Draft until Patrick accepts them. It supersedes decision 0032's data plan, and the region picker part of decision 0062. Decision 0062's currency per country, trams, funiculars and cable cars stand.

The current site stays live and unchanged until stage B scores at least as well in Colorado and Switzerland. Then the region build, curated files per state, Census and BFS loaders, stored base map, terrain and elevation files, and the picker are retired together. Colorado and Swiss data stay as test fixtures and calibration references.

Outside the countries with open ridership counts, ridership is labelled "estimated". Where no open timetable exists (much of Asia, Africa and the former Soviet Union), the baseline is empty and the scorecard says so.

Estimated effort: 10 to 14 weeks of Claude's time across four stages, plus Patrick's review. Hosting stays within R2's free 10 GB, with a release under 4 GB. The planet build runs on free GitHub runners.

## Sources

- Project chat, 5 December 2026: Patrick: "i dont want a region picker. i want to see the whole world.", "there are no regions. there is only the planet earth.", "today's data borders - there must be no data borders", "i want a start-from-blank-slate approach. i want one region, this is the earth.", then "Spec and decision first" on the decision card
- [Spec 011 One Earth](../../specs/011-one-earth/spec.md)
- [OpenStreetMap planet file](https://wiki.openstreetmap.org/wiki/Planet): about 89.5 GB in December 2026
- [GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners): 4 CPUs, 16 GB of memory and 14 GB of disk for public repositories
- [Overture Maps transportation guide](https://docs.overturemaps.org/guides/transportation): rail segments from OpenStreetMap, under the ODbL, readable with DuckDB
- [GHS-WUP-POP R2025A](https://human-settlement.emergency.copernicus.eu/ghs_wup_pop_r2025a.php): global population at 30 arc-seconds, about 650 MB an epoch
