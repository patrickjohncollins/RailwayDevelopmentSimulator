---
title: Bus networks in the model
date: 2026-11-30
status: Proposed
phase: future
source: chat
requirements: SVC-002, SVC-008, SVC-009, SIM-034
specs: 001, 006
prs: 
size: large, in steps
---

# 0054 Bus networks in the model

## Question

Decision 0043 kept ordinary bus routes out of the model, with only bus rapid transit as a mode. Buses carry about two thirds of RTD's trips, and the Roaring Fork BRT is scored against cars alone because RFTA's buses are not in the baseline. Patrick asked to investigate integrating bus networks. Should buses enter the model, and how?

## Options

- **Open:** Intercity and corridor buses (Bustang, Outrider, RFTA, Summit Stage and similar) join the baseline as a baseline-only `bus` mode from their GTFS feeds, so rail and BRT that duplicate them are scored only on what they add. Recommended first step
- **Open:** Urban buses as a feeder access layer: the build gives each station a bus-served catchment and access time, extending SIM-034, instead of routing every bus stop
- **Deferred:** Proposals that can withdraw or cut baseline bus routes and keep the operating saving, until proposal format v2 settles (decision 0027)
- **Deferred:** Drawing all bus routes on the map, from GTFS shapes or OSM `route=bus` relations, as an optional layer in its own file
- **Rejected:** Every bus stop of every feed as a station in the routing graph, which would multiply SIM-009's all-pairs work and slow drawing
- **Open:** Leave ordinary buses out, as decision 0043 did, and accept that proposals on bus corridors are overstated

## Consequences

The investigation is in [docs/bus-networks.md](../bus-networks.md). Taking the first option means a spec change to 006 (a `bus` baseline mode and a per-feed route filter beside SVC-002) and to SIM-002 before any code, and checking each agency's terms under SVC-007; RFTA's feed states no licence. It lowers the riders and worsens the grade of lines that duplicate buses, which is the honest result, as with Colfax (decision 0044). The services file stays far under its 500 KB limit and hosting stays on R2's free tier. A baseline-only bus mode is the option 0043 turned down as a replacement for BRT; here it would sit beside BRT, so the constitution's four drawable modes are unchanged, but Patrick should confirm that reading.

## Notes

Investigation only: nothing is built. Patrick's earlier choice to fix Roaring Fork demand before adding RFTA to the baseline (29 November 2026) stands; the first option is that later step.

## Sources

- Project chat, 30 November 2026: Patrick: "investigate integrating bus networks".
- [Colorado GTFS index](https://colorado-gtfs.trilliumtransit.com) (Trillium for CDOT); [Mobility Database, RFTA mdb-2278](https://mobilitydatabase.org/feeds/gtfs/mdb-2278); [FTA NTD profile, RTD 2024](https://www.transit.dot.gov/sites/fta.dot.gov/files/transit_agency_profile_doc/2024/80006.1.pdf).
