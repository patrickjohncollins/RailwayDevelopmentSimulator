---
title: High speed rail
summary: Where high speed trains win, how fast they can go through curves and up hills, and what the busiest line in the world carries.
modes: hsr
requirements: SIM-002, SIM-007, SIM-028, SIM-031
updated: 2026-11-28
---

High speed rail wins city pairs where the train takes under about 3 hours, which at today's speeds means cities roughly 150 to 800 km apart. Below 150 km a conventional train is about as good. Above about 800 km flying is usually faster.

## Against the plane

The train's advantage is that it has little fixed overhead. Studies of door-to-door times assume about 90 minutes of check-in, boarding and getting out of the arrival airport, against about 15 minutes for a train.

| Evidence | Number |
| --- | --- |
| Rail share of the rail-plus-air market when the train takes under 3 h | usually above 70% |
| Rail time at which rail's share starts rising steeply | about 5 h |
| Paris–Lyon after the TGV cut rail time from 4 h to 2 h | rail share rose from 40% to 90% |
| EU routes where the train already beats the plane door to door | 68 of 297 |
| Average speed enough for rail to beat air up to 500 km | about 175 km/h |

So the real target is a good *average* speed, stops included, not the top speed on the brochure.

## Curves

Top speed is set by curves. A curve is banked (cant), and trains may run a little faster than the bank alone allows (cant deficiency). For standard gauge:

**R ≈ 11.8 × V² / (cant + cant deficiency)**, with R in metres, V in km/h and both cants in millimetres.

| Design speed, km/h | Recommended cant deficiency, mm | Minimum radius with 160 mm cant, m (derived) |
| --- | --- | --- |
| 160 | 140 | about 1,000 |
| 200 | 140 | about 1,600 |
| 250 | 100 | about 2,850 |
| 300 | 80 | about 4,400 |
| 350 | 80 | about 6,000 |

The radii are derived from the formula and the cant deficiency table; real lines usually add margin. SIM-031 proposes using this to cap speed on tight bends.

## Hills

Passenger-only high speed lines can climb surprisingly steeply because their trains are light and powerful. European rules allow 3.5% where the average over 10 km stays at or below 2.5% and no continuous 3.5% stretch is longer than 6 km. Lines that also carry freight are held near 1.25% (see [Mountain railways](kb:mountain-railways)).

The simulator's high speed limit of 3.5% matches the passenger-only rule.

## The benchmark: Tokaido Shinkansen

| Measure | Value |
| --- | --- |
| Length | 515.4 km, opened 1964 |
| Top speed | 285 km/h |
| Tokyo–Shin-Osaka, fastest | 2 h 21 min, about 220 km/h on average (derived) |
| Trains a day | 372 (FY2023) |
| Passengers a day | 432,000 (FY2023) |
| Seats in a 16-car train | 1,318 (N700S: 1,314) |
| Average delay | 1.6 minutes per train |

That is about 1,160 passengers per train on average (derived). No North American corridor comes close, but it shows the ceiling.

## In the simulator

- High speed lines run at up to 300 km/h, slowed in the mountains, with 4 minutes lost per stop and 2 minutes of dwell (SIM-002, SIM-007). Over the length of the Tokaido line this gives an average close to its real 220 km/h.
- The simulator does not yet model flights. SIM-028 proposes air as a competitor for pairs more than 300 km apart.

## Sources

- [Rodrigue, Breakeven distances between rail, high speed rail and air](https://transportgeography.org/contents/applications/high-speed-rail-systems/breakeven-distances-rail-air-transport/)
- [Rodrigue, Passenger rail market share against air](https://transportgeography.org/contents/chapter5/rail-transportation-pipelines/passenger-rail-market-share-against-air-inter-city/)
- [European Commission, Rail vs air, 2023](https://ec.europa.eu/regional_policy/sources/work/2023-rail-vs-air_en.pdf)
- [Railway alignment notes after ENV 13803-1](https://structuralwizard.github.io/Rail/en/03Alignment)
- [JR Central, About the Shinkansen](https://global.jr-central.co.jp/en/company/about_shinkansen)
- [Tokaido Shinkansen (Wikipedia)](https://en.wikipedia.org/wiki/Tokaido_Shinkansen)
