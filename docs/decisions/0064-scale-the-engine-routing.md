---
title: Scale the engine's routing to dense baselines
date: 2026-12-03
status: Proposed
phase: future
source: chat
requirements: SIM-009, WEB-013
specs: 001, 005
prs: 
size: medium, measure first
---

# 0064 Scale the engine's routing to dense baselines

## Question

Switzerland's baseline, with trams (decision 0062), will have several thousand stations. Scoring takes about 24 s at 2,400 stations on a cloud machine, and today's eight-state baseline already takes about 340 ms against WEB-013's 50 ms. How should the engine get fast enough? The measurements and options are in [docs/engine-scaling.md](../engine-scaling.md).

## Options

- **Open:** Faster data structures: numbered nodes, typed arrays and a typed heap, with identical results (recommended first)
- **Open:** Score in a Web Worker so the map stays responsive (recommended second)
- **Open:** Bounded searches with a stated error, like SIM-020
- **Open:** Rescore only the pairs a proposal changes, kept for the global architecture (decision 0032)
- **Open:** Rust and WebAssembly, still deferred by decision 0010 until the algorithm work is done

## Consequences

Nothing is decided yet. Whatever is chosen, WEB-013's 50 ms budget should be split into one for the proposal's own lines and a measured one for the full scorecard with the baseline.

## Sources

- Project chat, 3 December 2026: Patrick approved building Switzerland (decision 0062), which needs this first
- Benchmark of `network()` on the eight-state region file of 3 December 2026, in [docs/engine-scaling.md](../engine-scaling.md)
