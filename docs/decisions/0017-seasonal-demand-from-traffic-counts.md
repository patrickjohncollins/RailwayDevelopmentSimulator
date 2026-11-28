---
title: Seasonal demand from traffic counts
date: 2026-11-28
status: Accepted
phase: demand
source: repo
requirements: 
specs: 007
prs: 15, 22, 30, 35
---

# 0017 Seasonal demand from traffic counts

## Question

Ski towns are busy in winter and summer. How do we model that?

## Options

- **Chosen:** Town profiles and five representative day types
- **Chosen:** Calibrate from FHWA continuous counts
- **Rejected:** Download FHWA data in CI (FHWA blocks cloud downloads)
- **Chosen:** Patrick attaches FHWA files to a release by hand

## Consequences

PR 35, which picks Colorado's own file from FHWA's monthly zips, is still open.

## Sources

- [PR 15](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/15)
- [PR 22](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/22)
- [PR 30](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/30)
- [PR 35](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/35)
