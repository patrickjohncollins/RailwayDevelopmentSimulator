---
title: Board at a nearby station
date: 2026-11-29
status: Accepted
phase: demand
source: chat
requirements: SIM-009, SIM-034, SIM-036
specs: 001
prs: 
---

# 0040 Board at a nearby station

## Question

Shared catchments (0024) split a town's people between nearby stations by access time alone. A station that takes some of a town's people but does not go where they want to go strands them, so adding a line can lower the network's riders. In the Colorado drafts, a Boulder tram cut Front Range riders by 11,000 a day. How should the model stop that?

## Options

- **Chosen:** Let riders start or finish at any station within 2 km of theirs, at the access time between them, as extra links in the routing graph
- **Rejected:** Leave the model as it is and make planners put every feeder stop on the main station, since a model that punishes adding a station can be gamed in reverse
- **Deferred:** Split by full journey time to each destination (0024), which is more faithful but needs a station choice per trip and is heavier to run while drawing
- **Rejected:** A 5 km reach, which raised today's services by 43% in the model

## Consequences

SIM-036 adds the links with shared catchments only, so the prototype's golden results are unchanged. Adding a line no longer lowers riders in the Colorado tests. Today's services rise from 112,000 to 142,000 riders a day in the model, and the statewide Colorado draft from 59,700 to 127,000 new riders a day, grade D instead of F. Calibration (spec 007) should check both. The 2 km reach is a placeholder: at 1 km the Boulder tram still lowered riders slightly.

## Notes

On 29 November 2026 Patrick asked to look further into why the Front Range line alone drew more riders than the whole statewide network. The cause was this stranding, worst where a city tram's stops sat near a Front Range station without sharing it.

## Sources

- Project chat, 29 November 2026: Patrick: "look further".
