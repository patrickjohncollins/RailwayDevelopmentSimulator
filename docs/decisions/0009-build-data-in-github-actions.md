---
title: Build data in GitHub Actions
date: 2026-11-28
status: Accepted
phase: real-map
source: repo
requirements: 
specs: 004
prs: 4
---

# 0009 Build data in GitHub Actions

## Question

Where do we convert OpenStreetMap data?

## Options

- **Chosen:** In GitHub Actions, published as data releases
- **Rejected:** In the development workspace (it could not reach Geofabrik)

## Consequences

Became the pattern for every later dataset: Census places, elevation, FHWA counts.

## Sources

- [PR 4](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/4)
