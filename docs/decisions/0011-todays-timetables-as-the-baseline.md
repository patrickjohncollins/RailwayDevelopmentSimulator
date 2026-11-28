---
title: Today's timetables as the baseline
date: 2026-11-28
status: Accepted
phase: real-map
source: repo
requirements: SVC-007
specs: 
prs: 7, 8
---

# 0011 Today's timetables as the baseline

## Question

How do real services from GTFS feeds enter the simulator?

## Options

- **Chosen:** Existing services become a baseline; publish derived summaries only
- **Rejected:** Republish the raw feeds
- **Chosen:** Label RTD and Amtrak data under each agency's own terms

## Consequences

Spec 006. Proposals are now measured against what already runs.

## Sources

- [PR 7](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/7)
- [PR 8](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/8)
