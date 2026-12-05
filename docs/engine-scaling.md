# Scaling the engine's routing to Switzerland

A plan for making the scorecard fast enough for a dense baseline such as Switzerland's, the second prerequisite in [switzerland.md](switzerland.md). Written on 3 December 2026. Nothing here is a requirement yet; decision [0064](decisions/0064-scale-the-engine-routing.md) records the open choices.

## What was measured

`network()` (SIM-009) was timed on this project's cloud machine, not a laptop, with the released eight-state region file of 3 December 2026:

| Baseline | Stations | Time per scorecard |
| --- | --- | --- |
| Today's eight-state services (37 lines) | 350 | about 340 ms (650 ms on the first call) |
| Synthetic, 60 lines of 20 stations in a Swiss-sized box | 1,200 | 3.6 s |
| Synthetic, 120 lines | 2,400 | 22 to 25 s |
| Synthetic, 200 lines | 4,000 | 109 s |

The Swiss baseline, with trams (decision 0062), is likely to have 2,500 to 4,000 stations and stops (estimate). Time grows a little faster than the square of the station count.

Two findings:

- **Today's baseline is already over WEB-013's 50 ms.** WEB-013 is tested with a 10-line proposal and no baseline. With today's services switched on, every edit rescores the baseline too, at about 340 ms here.
- **The cost is in the data structures as much as the algorithm.** A profile of the 2,400-station run puts about half the time in the shortest-path loop itself and most of the rest in the heap and garbage collection. The graph uses text keys (`in:k`, `k|li`) in maps, and the heap stores arrays per entry.

## Options

| | What | Exact? | Expected gain | Effort |
| --- | --- | --- | --- | --- |
| A | **Faster data structures.** Number every graph node, store edges in flat typed arrays, use a typed binary heap, find each pair's lines only when its demand is over one trip, and build the nearby-station links of SIM-036 from a grid instead of comparing every pair | Yes: the golden fixtures must still match | 10 to 30 times (estimate, to be measured) | 2 to 3 days |
| B | **Score in the background.** Run the engine in a Web Worker, so the map never freezes, and show the last scorecard until the new one arrives | Yes | None in speed; the app stays responsive | 1 to 2 days |
| C | **Bounded searches.** Stop each station's search once travel time is so long that no remaining pair could reach one trip a day, from an upper bound on SIM-011's demand. Like SIM-020, the error is bounded and stated | Within a stated bound | 2 to 10 times on large regions (estimate) | 2 to 3 days |
| D | **Score only what a proposal changes.** Keep the baseline's pair results, and rescore only pairs that touch stations whose catchment changed (SIM-034) or whose best route can use the proposal's lines | Yes, but subtle to prove | Large for small proposals | 1 to 2 weeks |
| E | **Rust and WebAssembly.** The spike of 28 November measured 1.7 to 2.8 times faster than TypeScript in WebAssembly | Yes | 2 to 3 times | 2 to 3 weeks |

## Recommendation

Do A, then B, then measure on the Swiss baseline. If A gives 20 times, the 2,400-station case drops from about 24 s to about 1.2 s; with B the map stays responsive while it runs. Add C if that is still too slow, and keep D for the global architecture (decision 0032), where it is needed anyway. E stays deferred, as decision 0010 says: it multiplies whatever A to D achieve, so it comes last.

WEB-013's budget should also be restated for large regions: 50 ms for the proposal's own lines, as tested today, and a separate, measured budget for the full scorecard with the baseline, run in the background.

## Result of A

A landed as SIM-042, with one addition found in the profile: a pair that could not carry a single trip even at the highest mode share is skipped before its car time, whose nine terrain samples were a third of the time. Neither change moves any result; a check of 12 scorecards (today's baseline, a 600-station synthetic network and both together, each with and without seasons, separate catchments and ski days) gave identical figures before and after.

| Baseline | Before | After A |
| --- | --- | --- |
| Today's eight-state services, 350 stations | about 340 ms | about 170 ms |
| Synthetic, 2,350 stations in the eight-state region | 22 to 25 s | about 3.3 s |
| Synthetic, 2,400 stations in the SIM-020 test region | about 2.8 s | about 0.85 s |

The rest of the time is now the shortest-path searches themselves and the heap. A Swiss baseline of 3,000 to 4,000 stations would take several seconds, so B (a Web Worker) is still needed, and C may be.

## Measured on the Swiss baseline

Patrick found Switzerland slow to load on 5 December 2026. The `data-switzerland-20261204` baseline has 560 lines and 2,495 boarding stations. On a cloud machine, one call to `network()` took 12 to 13 s, and the app made two identical calls on load: one for the baseline and one for the network with the proposal, which had no lines yet. The time split into three parts:

- about 4 s analysing the lines, because the timetabled lines follow their OpenStreetMap geometry, and every bend is sampled for terrain, reuse and urban area
- about 6 s in the shortest-path searches
- about 2 s finding the station pairs

Two exact changes were added to SIM-042:

- The app scores today's services only once the proposal has a line, so opening a region scores nothing. Patrick pointed out that nothing needs the baseline before then.
- Each search stops at a rail time beyond which no pair from that station could carry a trip. This is the exact form of C: the limit comes from each pair's car time and largest trips, so no result changes. The searches visit about 30% fewer stations.

| Swiss baseline | Before | After |
| --- | --- | --- |
| One scorecard, with seasons | about 12 s | about 9.7 s |
| One scorecard, average day | about 12.7 s | about 10 s |
| Opening the region | about 25 s of scoring | none |
| Drawing the first line | about 12 s | about 20 s (the baseline, then the network with the line) |

The results were identical before and after, for seasons, the average day and ski days. Each scorecard with the baseline still freezes the page for about 10 s, now on the first line and every edit after it, so B, the Web Worker, is the next step. Caching each line's analysis between scorecards would also cut about 4 s from every edit once a proposal has lines.

## Result of B

B landed as WEB-031. The app sends the region to a Web Worker once and the baseline only when it changes. The worker scores today's services as soon as the region loads, and each edit sends only the proposal's lines. In a headless browser on a cloud machine, Switzerland was measured with a two-station line from Bern to Thun in the address:

- The scorecard strip showed after 0.8 s, with "Scoring today's services".
- The page stayed responsive throughout: its longest task was 0.3 s, and a script on the page never waited more than 0.15 s.
- The full scorecard, compared against today's services, arrived after about 15 s.

## Steps

1. Spec: a Draft requirement for the scorecard with a baseline (a benchmark region and budget), and A's rules as a refactor of SIM-009 that keeps every result.
2. A, with the golden fixtures as the check, and a benchmark test on a synthetic 2,400-station baseline.
3. B in the app.
4. Measure the Swiss baseline once its data builds; decide on C.
