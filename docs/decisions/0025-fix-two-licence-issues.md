---
title: Fix two licence issues
date: 2026-11-28
status: Accepted
phase: hosting
source: repo
requirements: SVC-007, SVC-017, DATA-005
specs: 006
prs: 37
---

# 0025 Fix two licence issues

## Question

The design review found two licence problems with today's services. The services file copied OSM station names and positions next to RTD and Amtrak timetables, so it was partly an ODbL derivative database labelled only with the agencies' terms. And Amtrak has no written licence. How do we fix them?

## Options

- **Chosen:** Keep only OSM ids in the services file and join names and positions from the region file in the app (SVC-017)
- **Rejected:** Publish the services file under ODbL as well, because RTD's agreement grants use, reproduction and redistribution but no right to modify or relicense
- **Deferred:** Get written Amtrak terms or switch the Amtrak feed off. Patrick said on 28 November 2026 not to worry about Amtrak for now, so its feed stays published, labelled with its own terms

## Consequences

The services file is now derived from agency data alone and carries a notice saying so; the region file stays the only ODbL file the app joins it with. Each release's `SOURCES.md` lists the licence of every file, the map attribution names each agency's terms while today's services are shown, and the About panel says the timetables are unofficial. The Amtrak question stays open: the only basis is a January 2026 FOIA reply quoted on the OpenStreetMap forum, which says "no restrictions" but ties use to an intent to benefit Amtrak. Revisit when the app is promoted beyond testing, or if Amtrak publishes terms.

## Sources

- Design review of 28 November 2026, roadmap item 2
- [RTD GTFS page](https://www.rtd-denver.com/open-records/open-spatial-information/gtfs) and its [licence agreement](https://www.rtd-denver.com/open-records/open-spatial-information/gtfs-realtime-license-agreement)
- [OpenStreetMap forum thread on Amtrak GTFS](https://community.openstreetmap.org/t/gtfs-data-for-amtrak-us/98342)
