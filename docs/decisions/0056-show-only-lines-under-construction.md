---
title: Show only lines under construction, and a shorter services toggle
date: 2026-11-30
status: Accepted
phase: real-map
source: chat
requirements: SVC-010, SVC-014, SVC-016, UI-015
specs: 006, 008
prs: 73
---

# 0056 Show only lines under construction, and a shorter services toggle

## Question

The map had one control, "Show lines under construction and planned", which drew curated projects of every status and OSM railways tagged `railway=construction` and `railway=proposed`. Patrick asked for it to show only lines under construction. He also asked for the services control, "Include today's services (12 lines) and lines under construction", to read just "Include today's services". What should each control show?

## Options

- **Chosen:** The construction control shows only lines under construction: curated projects with status `construction` (East Colfax BRT) and OSM `railway=construction`. Funded and proposed projects, and OSM `railway=proposed`, are no longer drawn. Funded and proposed projects stay available as Real-world proposals in the Open menu (decision 0042), so nothing is lost
- **Chosen:** Hand-entered existing lines (SVC-021) are drawn with today's services and follow the "Include today's services" control, since they run today
- **Chosen:** The services control is labelled "Include today's services", with no count. The baseline it switches is unchanged: today's services, hand-entered existing lines and lines under construction (SVC-018)
- **Rejected:** Keep planned lines behind a second, separate control. Patrick asked for the map to show only what is being built; the proposals are one click away in the Open menu
- **Rejected:** Draw OSM proposed railways but not curated funded or proposed projects. OSM proposals are less reliable than the curated list and would bring back the clutter

## Consequences

The map and legend are simpler. The legend group "Planned" becomes "Under construction". Scores do not change, since planned lines were never in the baseline or the scorecard.
