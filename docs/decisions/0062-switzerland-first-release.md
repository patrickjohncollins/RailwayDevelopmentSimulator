---
title: Switzerland's first release: trams, francs, funiculars and cable cars
date: 2026-12-03
status: Accepted
phase: hosting
source: chat
requirements: SIM-043, SVC-023, SVC-024, UI-028, WEB-029, WEB-030
specs: 
prs: 
size: large, in steps
---

# 0062 Switzerland's first release: trams, francs, funiculars and cable cars

## Question

The [Switzerland analysis](../switzerland.md) left three questions about a Swiss first release: include trams or rail only, show francs or dollars, and leave funiculars and cable cars out or make them a mode.

## Options

- **Chosen:** Trams are rail, so the first release includes them in the baseline (Patrick)
- **Rejected:** Rail only, which is smaller and quicker to score but leaves out much of Swiss urban transit
- **Chosen:** Urban buses stay out, as in the eight states (decision 0054)
- **Chosen:** Each region shows money in its own currency: Swiss francs in Switzerland, US dollars in the US (Patrick)
- **Rejected:** Keep US dollars everywhere for now
- **Chosen:** Keep US dollars inside the engine, with a display currency and a dated placeholder exchange rate per region, so parameters stay comparable across regions (Claude's proposal, which Patrick did not change)
- **Chosen:** Include funiculars and cable cars in the first release as a fifth mode, first class like the others (Patrick)
- **Rejected:** Leave them out of the baseline, or wait for a later release
- **Chosen:** One mode for funiculars and passenger aerial lifts, since both are short, steep and priced by the line rather than the terrain beneath (Claude's reading, open to change)
- **Deferred:** Separate modes for funiculars and cable cars
- **Rejected:** Chair lifts and drag lifts, which stay out as ski lifts do (decision 0013)
- **Chosen:** Publish Switzerland as soon as its data builds, without funiculars and cable cars and with OpenStreetMap populations, then rebuild once the fifth mode and official populations exist (Patrick, 5 December 2026)
- **Rejected:** Wait to publish until the fifth mode and official populations are ready

## Consequences

The constitution's principle 2 names four modes, so it is amended first, in its own pull request, before any of this is built, as decision 0043 did for bus rapid transit. That amendment and the code wait for Patrick. Trams add hundreds of stations to the Swiss baseline, which makes precomputing the baseline (the first slice of decision 0032) close to certain. The first estimate of about 3 weeks grows to about 3 to 5 weeks. Whether to start building is still decision 0031's question.

The first Swiss release, `data-switzerland-20261203`, was published on 5 December 2026: 668 MB, 420 lines from the national feed, and 3,684 places, 1,034 of them with placeholder populations. It lacks funiculars and cable cars until the fifth mode is built, so the baseline understates mountain transit for now; a rebuild adds them. That rebuild, `data-switzerland-20261204`, was published the same day after SIM-043 and DATA-014 merged: 560 lines including funiculars and cable cars, 2,320 of 2,726 stations matched to OSM, and 3,938 places, of which 1,891 match BFS municipalities, 254 are added from BFS, and 980 keep placeholder populations.

## Sources

- Project chat, 3 December 2026: Patrick: "Trams are rail. Francs. Include funiculars and cable cars", then "Francs in Switzerland. Dollars in the US"
- Project chat, 5 December 2026: Patrick: "Merge, publish and improve"
- [docs/switzerland.md](../switzerland.md)
