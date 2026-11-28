---
title: Fix the flaky speed test
date: 2026-11-28
status: Accepted
phase: hosting
source: repo
requirements: WEB-013
specs: 
prs: 29
---

# 0023 Fix the flaky speed test

## Question

A timing test failed at random on CI runners. Drop it?

## Options

- **Chosen:** Take the median of several runs and loosen the CI limit
- **Rejected:** Delete the test

## Consequences

The speed guarantee from D10 is still checked on every change.

## Notes

The record of this decision names only the choice. The rejected options listed here are the obvious alternatives it replaced, reconstructed when the log was started.

## Sources

- [PR 29](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/29)
