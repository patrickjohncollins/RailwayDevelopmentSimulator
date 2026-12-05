---
title: Scale the engine's routing to dense baselines
date: 2026-12-03
status: Accepted
phase: real-map
source: chat
requirements: SIM-009, SIM-042, WEB-013, WEB-031
specs: 001, 005
prs: 
size: medium, measure first
---

# 0064 Scale the engine's routing to dense baselines

## Question

Switzerland's baseline, with trams (decision 0062), will have several thousand stations. Scoring takes about 24 s at 2,400 stations on a cloud machine, and today's eight-state baseline already takes about 340 ms against WEB-013's 50 ms. How should the engine get fast enough? The measurements and options are in [docs/engine-scaling.md](../engine-scaling.md).

## Options

- **Chosen:** Faster data structures: numbered nodes, typed arrays and a typed heap, with identical results (landed as SIM-042)
- **Chosen:** Score in a Web Worker so the map stays responsive (Patrick, 5 December 2026, after Switzerland was slow to load)
- **Deferred:** Bounded searches with a stated error, like SIM-020; the exact form joined SIM-042 instead
- **Deferred:** Rescore only the pairs a proposal changes, kept for the global architecture (decision 0032)
- **Deferred:** Rust and WebAssembly, still deferred by decision 0010 until the algorithm work is done

## Consequences

The first step, faster data structures, landed as SIM-042 because it changes no result and so needs no choice: today's baseline went from about 340 ms to about 170 ms, and a synthetic 2,350-station network from 22 to 25 s to about 3.3 s. On 5 December 2026 the Swiss baseline, 2,495 stations, took about 12 s a scorecard, twice on load. Two further exact rules joined SIM-042: each search stops at a rail time no pair could still carry a trip past (the exact form of bounded searches), and the app scores today's services only once a proposal has a line, as Patrick pointed out nothing needs them before. Opening Switzerland no longer scores anything; results are identical. Patrick then chose the Web Worker, built as WEB-031, so the map stays usable while a scorecard is worked out; it scores today's services in the background as soon as the region loads, so the first line waits only for its own scorecard. The other options are deferred until a larger region needs them. Whatever is chosen, WEB-013's 50 ms budget should be split into one for the proposal's own lines and a measured one for the full scorecard with the baseline.

## Sources

- Project chat, 3 December 2026: Patrick approved building Switzerland (decision 0062), which needs this first
- Benchmark of `network()` on the eight-state region file of 3 December 2026, in [docs/engine-scaling.md](../engine-scaling.md)
