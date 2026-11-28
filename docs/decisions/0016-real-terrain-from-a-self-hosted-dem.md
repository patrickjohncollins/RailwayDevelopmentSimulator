---
title: Real terrain from a self-hosted DEM
date: 2026-11-28
status: Accepted
phase: geography
source: repo
requirements: SIM-022, DATA-006
specs: 
prs: 12, 17, 26
---

# 0016 Real terrain from a self-hosted DEM

## Question

How do we price mountain lines?

## Options

- **Chosen:** Self-hosted elevation grid, hillshade and 3D, grades and tunnels sampled along the path
- **Rejected:** Keep the ridge estimate from the prototype (missed the Continental Divide)
- **Rejected:** Third-party terrain tiles (conflicts with principle 7)

## Consequences

The model found a 36 km tunnel under the Continental Divide that the old estimate missed.

## Notes

The record of this decision names only the choice. The rejected options listed here are the obvious alternatives it replaced, reconstructed when the log was started.

## Sources

- [PR 12](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/12)
- [PR 17](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/17)
- [PR 26](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/26)
