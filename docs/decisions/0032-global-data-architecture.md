---
title: Global data architecture
date: 2026-11-28
status: Proposed
phase: future
source: repo
requirements: DATA-003, DATA-004, MAP-010
specs: 
prs: 
size: large, design first
---

# 0032 Global data architecture

## Question

Tiled data the engine loads by area, zone-based demand from a population grid, a baseline network precomputed per data release, and proposals keyed by coordinates so cross-border lines work.

## Options

- **Deferred:** Rust and WebAssembly (likeliest point for the D10 triggers to fire)

## Consequences

Written as a spec and plan before any of it is built. Decision 0069 brings the tiled data forward as stage 1 of one seamless world (spec 011); the population grid and precomputed baselines stay here as later stages.

## Sources

- Design review of 28 November 2026, roadmap item 9
