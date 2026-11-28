---
title: Fix the algorithm, not the language
date: 2026-11-28
status: Accepted
phase: real-map
source: chat
requirements: SIM-020
specs: 
prs: 5, 6
---

# 0010 Fix the algorithm, not the language

## Question

Town search was slow. Rewrite the engine in Rust and WebAssembly?

## Options

- **Chosen:** Spatial index in TypeScript (190 times faster)
- **Deferred:** Rust compiled to WebAssembly (returns when its triggers are met)

## Consequences

SIM-020 implemented. The benchmark spike lives in project files, not the repository, and the triggers for Rust are not written down yet.

## Notes

The benchmark spike (TypeScript, indexed TypeScript, Rust native and Rust compiled to WebAssembly on synthetic regions) was kept outside the repository. The conditions that would bring Rust back were discussed but not written down; add them to this record when they are agreed.

## Sources

- [PR 5](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/5)
- [PR 6](https://github.com/patrickjohncollins/railwaydevelopmentsimulator/pull/6)
- Project chat, 28 November 2026. This record is the first written account of the decision's reasoning.
