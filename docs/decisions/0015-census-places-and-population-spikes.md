---
title: Census places and population spikes
date: 2026-11-28
status: Accepted
phase: geography
source: repo
requirements: WEB-017
specs: 
prs: 11, 28
---

# 0015 Census places and population spikes

## Question

Where does population come from, and how tall is a spike?

## Options

- **Chosen:** Census 2020 redistricting file
- **Rejected:** Census API (replies were not always JSON)
- **Chosen:** Spike height scaled to the places in view (reversed on 29 November 2026 for a fixed scale with clusters of columns, see decision 0045)
- **Rejected:** Square-root heights
- **Rejected:** Log heights

## Consequences

Small mountain towns stay visible when zoomed in, and Denver does not flatten everything when zoomed out. Decision 0045 replaced the view-based scale: heights changed whenever the map moved, so they could not compare places.

## Sources

- [PR 11](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/11)
- [PR 28](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/28)
