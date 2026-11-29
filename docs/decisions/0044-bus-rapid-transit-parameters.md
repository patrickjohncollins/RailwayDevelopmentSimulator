---
title: Bus rapid transit parameters and lines under construction in the baseline
date: 2026-11-29
status: Accepted
phase: demand
source: chat
requirements: SIM-002, SIM-037, SVC-015, SVC-018, UI-001, UI-018
specs: 001, 006, 008, 009
prs: 
---

# 0044 Bus rapid transit parameters and lines under construction in the baseline

## Question

With bus rapid transit added as a fourth mode (0043), what parameters should it have, how should it differ from a tram in ridership, and how should East Colfax BRT, which RTD is building, enter the model?

## Options

- **Chosen:** Treat BRT as an urban mode under every tram rule for local service, with its own placeholder costs ($10M per km, $1.5M a station, $1.2M a bus, $8 per bus-km) set so East Colfax comes out near its real $255M, the tram's speeds, and 0.8 times a tram's local riders
- **Rejected:** The same local riders as a tram, since GAO finds US BRT usually carries fewer riders than rail
- **Deferred:** A separate speed for BRT in mixed traffic, which waits for SIM-026's right-of-way choice to cover both urban modes
- **Chosen:** Curated projects under construction join the baseline as existing lines at their stated headway and hours; they keep their dashed project line on the map but cannot be added to or opened as a proposal
- **Rejected:** Leave projects under construction out of the baseline, which scores a Colfax tram against no transit at all

## Consequences

East Colfax BRT is a curated project under construction with its main stops, buses every 4 minutes for 20 hours a day. It reaches the app with the next data build (DATA workflow), after which the Colfax tram and the statewide draft score only what they add over the buses. All BRT numbers are placeholders until calibration (spec 007); the 0.8 rail preference especially is contested in the literature.

## Notes

On 29 November 2026 Patrick asked for background reading on bus rapid transit before the mode was built. The reading is summarised in the knowledge base article "Bus rapid transit" and in docs/calibration.md.

## Sources

- Project chat, 29 November 2026: Patrick: "do some background reading on bus rapid transit".
- [GAO-12-811](https://www.gao.gov/assets/600/593006.txt), [FTA East Colfax BRT profile](https://transit.dot.gov/sites/fta.dot.gov/files/2024-03/CO-East-Colfax-Avenue-BRT-Project-Profile-AR25.pdf), [NACTO HealthLine](https://nacto.org/case-study/euclid-avenue-brt-cleveland-oh/), [Oregon Metro BRT case studies](https://oregonmetro.gov/sites/default/files/2024/07/31/Bus-Rapid-Transit-case-study-report-20240607.pdf).
