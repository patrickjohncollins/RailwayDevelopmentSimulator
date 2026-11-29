---
title: Connecting Colorado at three scales
date: 2026-11-29
status: Proposed
phase: future
source: chat
requirements: SHR-001, SHR-003, SHR-025, SIM-022, SIM-034
specs: 001, 003
prs: 
size: medium
---

# 0037 Connecting Colorado at three scales

## Question

How could a proposal connect the communities of Summit County, then the surrounding counties, then the whole of Colorado, using the simulator's own data and model?

## Options

- **Open:** Adopt the three drafts in docs/proposals/colorado as reference proposals: Summit trams, then I-70 Mountain Rail, then a statewide network with Front Range high speed and city trams
- **Open:** I-70 as hourly regional rail with a base tunnel under the Continental Divide from Bakerville to Silverthorne, rather than high speed or a line over Loveland Pass
- **Open:** Join proposal stations to stations of today's services by coordinates, so interchanges survive import without storing map references
- **Deferred:** Moffat Tunnel regional trains to Winter Park, Granby, Steamboat Springs and Craig, until proposals can add trips to existing services
- **Deferred:** Tennessee Pass, Arkansas Valley and Pueblo to Trinidad lines on existing or dormant track, for the same reason
- **Rejected:** Rail to Park County over Hoosier Pass

## Consequences

The drafts and their figures are in [docs/proposals/colorado](../proposals/colorado/README.md). In the model the Front Range high speed line and the Colfax tram carry most riders; mountain lines and the Summit trams only make sense as parts of the network, and every option grades F on today's placeholder costs. Drafting them found a units bug in SIM-022, fixed in the same pull request, and showed that an imported proposal loses its interchanges with today's services, which makes a network score worse than no proposal at all.

## Notes

Patrick asked on 29 November 2026 to consider proposals at the three scales. Nothing here is his choice yet, so every option is open, deferred or, for Park County, turned down on the evidence. High speed was ruled out in the mountains because it gains little over the Divide and costs more per km. The left-out lines drew 30 to 260 riders a day each for $1.6B to $8.3B in the model.

## Sources

- Project chat, 29 November 2026: Patrick asked how a proposal could connect Summit County, the surrounding counties and the state.
- Data release data-colorado-20261127 (census places, OpenStreetMap railways, RTD and Amtrak timetables, elevation grid)
