---
title: Ridership that can't be gamed
date: 2026-11-28
status: Accepted
phase: demand
source: chat
requirements: SIM-011, SIM-012, SIM-013, SIM-034, CAL-004, UI-006
specs: 001, 007, 008
prs: 39
---

# 0024 Ridership that can't be gamed

## Question

Adding stations multiplied ridership (Denver to Boulder went from 445 riders a day with 2 stations to 56,744 with 12), and snapping a station to an OSM stop instead of the town changed demand up to 14-fold, so seasonal profiles rarely applied. How should stations share the people around them?

## Options

- **Chosen:** Split each place between nearby stations by access time (SIM-034)
- **Rejected:** Give each place to its nearest station only (one metre decides who gets a whole city, and a city mapped as one point can't feed two stations)
- **Rejected:** Look up the town an OSM station serves and keep per-station populations (fixes snapping, but extra stops still count the same people again)
- **Deferred:** Split by full journey time to each destination, not only access time (needs a station choice per trip; heavier to run while drawing). Decision 0040 covers the worst case with access links between nearby stations
- **Deferred:** Bound the grade and flag a negative cost per trip (separate change)

## Consequences

Patrick chose splitting by travel time in the project chat on 28 November 2026. A place's coverage is the kernel weight of its best station, and that coverage is split between the stations near it in proportion to e^(−access minutes / 5). Access time is straight distance × 1.3 at 30 km/h for every mode for now; all three numbers are placeholders. Demand mass splits linearly, so dividing a town between more stations no longer multiplies its trips. Every score changes. The original per-station rule stays behind `catchments: 'each'` only so the golden fixture still checks the port of the prototype. A population grid (DATA-007) and real walk and drive times can later replace the place points and the straight-line access time without changing the rule.

## Sources

- Design review of 28 November 2026, findings 1 and 2 and roadmap item 1
- [PR 39](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/39)
