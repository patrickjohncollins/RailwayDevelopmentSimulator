---
title: Spec-driven development
date: 2026-11-28
status: Accepted
phase: foundation
source: repo
requirements: 
specs: 
prs: 1
---

# 0006 Spec-driven development

## Question

How do we keep a growing model explainable?

## Options

- **Chosen:** Specs first: numbered requirements, tests named by ID, a traceability check in CI
- **Rejected:** Code first, document later

## Consequences

Nine specs and 140 requirements so far. Every number on screen traces to a requirement (principle 5).

## Sources

- [PR 1](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/1)
- `specs/README.md`
