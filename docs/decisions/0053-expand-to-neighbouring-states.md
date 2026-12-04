---
title: Expand to Colorado's neighbouring states
date: 2026-11-29
status: Accepted
phase: hosting
source: chat
requirements: DATA-017, DATA-018, DATA-019, WEB-027, WEB-028, CAL-009, SVC-021
specs: 004, 005, 007
prs: 
size: large, in steps
---

# 0053 Expand to Colorado's neighbouring states

## Question

How should the model grow from Colorado to the states around it: Wyoming, Nebraska, Kansas, Oklahoma, New Mexico, Arizona and Utah?

## Options

- **Chosen:** One combined region that grows state by state, so lines such as Denver to Cheyenne, Salt Lake City or Albuquerque can be drawn and scored across borders
- **Rejected:** A separate region per state, which cannot score a line that crosses a border until proposals are keyed by coordinates (decision 0032)
- **Chosen:** Build a region manifest and a generic multi-state data build first, then add states: Wyoming, then Utah, New Mexico and Arizona, then Kansas, Nebraska and Oklahoma
- **Rejected:** Add all seven states in one build, which leaves no point to check sizes, build time and the engine's speed before they grow tenfold
- **Chosen:** A new region, `colorado-neighbours` ("Colorado and Wyoming" to start), that gains each state in turn, while `colorado` stays buildable on its own; the site moves to it only when its data build is served
- **Rejected:** Growing the `colorado` region itself, whose name and file names would then be wrong
- **Chosen:** One curated file per state, joined by the build, so states share their visitor multipliers, ranges and projects across regions
- **Rejected:** Publishing services derived from the UTA, Rio Metro and Sun Tran feeds, whose terms do not clearly allow it (checked 30 November 2026); they are listed with `publishDerived: false` until the agencies confirm. Reversed on 3 December 2026 by decision 0061
- **Chosen:** Hand-entered existing lines (TRAX, FrontRunner, the S-Line, the Rail Runner, Valley Metro Rail, the Tempe Streetcar, Sun Link) in the baseline instead, from public information, so proposals there are not scored against no transit at all (SVC-021; Patrick's choice, 30 November 2026). Decision 0061 lets the agencies' feeds replace them once that is built
- **Rejected:** Asking the agencies first, or leaving the lines out
- **Chosen:** Basemap to zoom 14 for large regions, clipped to the states' outline, with a size guard per release file
- **Chosen:** Keep only the served release and the one before it in R2, deleting older ones after each upload
- **Chosen:** A coarser elevation grid for large regions, the finest spacing that keeps it to 8 million points (step 2)
- **Deferred:** An elevation grid loaded in tiles, which belongs with the global data architecture (decision 0032)
- **Deferred:** The tiled global data architecture (decision 0032), which seven states bring closer

## Consequences

The steps are one pull request each, reported between steps: (1) region manifest and multi-state build (DATA-017 to DATA-019, WEB-027, CAL-009); (2) elevation in the browser (WEB-028); (3) the states, each with its curated file. Every local transit feed's terms are checked before its derived data is published (SVC-001). Amtrak is already in the national feed. No data build that publishes runs until Patrick asks for it. Each state's places take seasonal profiles fitted from that state's own counters (CAL-009); the first Colorado and Wyoming release, built before CAL-009, used Colorado's for both.

All seven states make the region about seven times Colorado's land area. Estimated sizes, scaled from the Colorado release of 27 November 2026 and not measured: about 3 to 3.5 GB per release at zoom 14, against 0.7 GB today. Nothing in the ridership model is calibrated on Colorado yet, so no fit is lost; the seasonal profiles and visitor multipliers are per state.

## Notes

On 3 December 2026 Patrick reversed the choice to leave the UTA, Rio Metro and Sun Tran feeds out over their terms (decision 0061). The rest of this decision stands.

Expanding to the neighbours does not replace a second region outside the US (decision 0031): it never tests non-US costs, fares or population grids.

## Sources

- Project chat, 29 November 2026: Patrick: "what would it take to expand the model to include the states that surround Colorado?", then "would this go over R2 10 Gb?", then "expand the model to include neighboring states".
