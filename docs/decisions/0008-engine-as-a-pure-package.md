---
title: Engine as a pure package
date: 2026-11-28
status: Accepted
phase: real-map
source: repo
requirements: 
specs: 
prs: 3
---

# 0008 Engine as a pure package

## Question

Where does the simulation live?

## Options

- **Chosen:** A TypeScript package, deterministic, no DOM, region data passed in
- **Rejected:** Keep the engine inside the page

## Consequences

One engine for the browser, the tests and a future server re-run. Erasable TypeScript lets Node run it with no build step.

## Sources

- [PR 3](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/3)
- Constitution principle 6 (`specs/000-constitution.md`)
