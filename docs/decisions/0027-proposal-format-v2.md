---
title: Proposal format v2
date: 2026-11-28
status: Proposed
phase: future
source: repo
requirements: 
specs: 003, 006
prs: 
size: medium
---

# 0027 Proposal format v2

## Question

Give proposals a schema version and let them change existing services: frequency, extension, truncation and closure, referenced by stable line ids.

## Options

- **Open:** Adopt v2 before proposals are stored anywhere

## Consequences

The step most likely to be regretted if skipped: forks and compare depend on diffable proposals, and every proposal stored before it will need migrating.

## Sources

- Design review of 28 November 2026, roadmap item 4
