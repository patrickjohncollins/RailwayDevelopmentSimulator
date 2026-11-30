---
title: Bus networks in the model
date: 2026-11-30
status: Accepted
phase: demand
source: chat
requirements: SIM-002, SIM-040, SVC-019, SVC-020
specs: 001, 006
prs: 
size: large, in steps
---

# 0054 Bus networks in the model

## Question

Decision 0043 kept ordinary bus routes out of the model, with only bus rapid transit as a mode. Buses carry about two thirds of RTD's trips, and the Roaring Fork BRT is scored against cars alone because RFTA's buses are not in the baseline. Patrick asked to investigate integrating bus networks. Should buses enter the model, and how?

## Options

- **Chosen:** Intercity and corridor buses join the baseline as a baseline-only `bus` mode from their GTFS feeds, starting with RFTA's corridor routes and Bustang, so rail and BRT that duplicate them are scored only on what they add
- **Deferred:** Urban buses as a feeder access layer: the build gives each station a bus-served catchment and access time, extending SIM-034, instead of routing every bus stop
- **Deferred:** Proposals that can withdraw or cut baseline bus routes and keep the operating saving, until proposal format v2 settles (decision 0027)
- **Deferred:** Drawing all bus routes on the map, from GTFS shapes or OSM `route=bus` relations, as an optional layer in its own file
- **Rejected:** Every bus stop of every feed as a station in the routing graph, which would multiply SIM-009's all-pairs work and slow drawing
- **Rejected:** Leave ordinary buses out, as decision 0043 did, and accept that proposals on bus corridors are overstated
- **Chosen:** Thin each bus line to stops at least 2 km apart (SVC-020), relying on SIM-036's 2 km links, so buses add tens of stations rather than hundreds
- **Chosen:** Publish RFTA's and Bustang's derived timetables, which state no licence, as Amtrak's are (decision 0025), until an agency objects

## Consequences

The investigation is in [docs/bus-networks.md](../bus-networks.md). SIM-040 adds the `bus` mode and SVC-019 and SVC-020 bring the routes in. RFTA's corridor routes are VelociRFTA, Local Valley, Snowmass/Aspen, Snowmass-Valley and Hogback; its Aspen and Glenwood town circulators stay out. It lowers the riders and worsens the grade of lines that duplicate buses, which is the honest result, as with Colfax (decision 0044). The services file stays far under its 500 KB limit and hosting stays on R2's free tier.

## Notes

On 30 November 2026 Patrick chose "RFTA and Bustang in the baseline" as the first step. It follows his earlier choice to fix Roaring Fork demand before adding RFTA to the baseline (29 November 2026). A baseline-only bus mode is the option 0043 turned down as a replacement for BRT; here it sits beside BRT and cannot be drawn, so the constitution's four drawable modes are unchanged.

## Sources

- Project chat, 30 November 2026: Patrick: "investigate integrating bus networks", then chose "RFTA and Bustang in the baseline".
- [Colorado GTFS index](https://colorado-gtfs.trilliumtransit.com) (Trillium for CDOT); [Mobility Database, RFTA mdb-2278](https://mobilitydatabase.org/feeds/gtfs/mdb-2278); [FTA NTD profile, RTD 2024](https://www.transit.dot.gov/sites/fta.dot.gov/files/transit_agency_profile_doc/2024/80006.1.pdf).
