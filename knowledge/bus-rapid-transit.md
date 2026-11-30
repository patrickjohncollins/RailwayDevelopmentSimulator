---
title: Bus rapid transit
summary: What makes a bus line BRT, what it costs next to a tram, and when each is the better choice.
modes: brt, bus
requirements: SIM-002, SIM-037, SIM-040, SVC-018
updated: 2026-11-30
---

Bus rapid transit (BRT) runs buses like a tram: in their own lanes, from stations with level boarding and tickets bought before boarding. It costs much less than a tram to build. In the US it usually carries fewer riders than rail.

## What counts as BRT

The ITDP BRT Standard sets the basics a corridor needs before it counts as BRT at all:

- dedicated lanes, ideally in the middle of the road;
- fares paid before boarding;
- priority at junctions;
- platforms level with the bus floor.

A corridor that passes these is then rated Basic, Bronze, Silver or Gold from 100 points of design and up to 77 points of deductions for how it actually runs, measured after opening. A bus with paint and a new brand but no own lanes is not BRT by this standard.

## What it costs

| Line or source | Capital cost | Per mile | Notes |
| --- | --- | --- | --- |
| GAO-12-811 (2012) | median $36.1M per project, against $575.7M for rail | $2M–$10M with dedicated lanes | US projects funded 2005–2012 |
| East Colfax BRT, Denver (2026) | $255M | $30M (derived) | 8.5 miles, 28 stations, 5.5 miles of centre lanes |
| Cleveland HealthLine (2008) | $200M including streetscape | $29M (derived) | 6.8 miles |
| Minneapolis D Line (2022) | $75M | $4.05M | mostly in traffic, with stations |
| Seattle H Line (2023) | $154M | $12.8M | |
| Utah UVX (2024) | $201M | over $19M | |

US light rail costs several times as much per mile. The engine prices a tram at $30M per km and BRT at $10M per km plus $1.5M a station (SIM-002), placeholders that put East Colfax at about the right total.

## What it carries

- East Colfax BRT: buses every 4 minutes on weekdays, 15 at night; 29,600 daily trips forecast at opening and 35,900 by 2040; $19.5M a year to run, about $8 per bus-km (derived).
- Cleveland HealthLine: 9,000 daily riders before, 16,000 by 2013; 10 minutes saved on the 4.5 miles in centre lanes; more than $5 billion of building within a quarter mile.
- GAO found 13 of 15 US BRT lines gained riders in their first year, with trips 10–35% faster than the buses they replaced.
- Bogotá's TransMilenio, with two lanes each way at stations, can carry up to 56,000 passengers an hour in each direction, more than many metros. Most US BRT is built for far less.

## BRT or tram

BRT wins where money is short, demand is moderate and buses can leave the corridor to reach places a track would not. Trams win where demand is high and lasting, where a permanent track is wanted to draw building along the street, and where electric vehicles with a longer life (25 years or more against 12–15 for buses) pay back their cost. Many cities, Denver among them, build BRT first on a street that might one day take a tram.

## In the simulator

- BRT is an urban mode with the same rules as tram for local trips and shared catchments (SIM-037).
- A BRT line draws 0.8 times a tram line's local riders on the same stops. This rail preference is a placeholder (SIM-017).
- East Colfax BRT is in the baseline as a line under construction (SVC-018), so a Colfax tram is scored on what it adds over the buses.

## Ordinary buses

Most transit trips in Colorado are by ordinary bus: RTD's 2024 figures give 44 million bus trips against 19.5 million on light rail and commuter rail. The simulator shows some of today's buses as existing services: RFTA's Roaring Fork Valley routes, VelociRFTA among them, and CDOT's Bustang coaches (SIM-040). You cannot draw an ordinary bus line. These buses let the model score a railway or BRT line on what it adds over the bus already running. Each bus line keeps only stops at least 2 km apart, and riders can change to a train at a station nearby. Bus costs in the model are placeholders.

## Sources

- [FTA, National Transit Database profile, RTD 2024](https://www.transit.dot.gov/sites/fta.dot.gov/files/transit_agency_profile_doc/2024/80006.1.pdf)

- [BRT Standard (Wikipedia, citing ITDP)](https://en.wikipedia.org/wiki/BRT_Standard)
- [GAO-12-811, Bus Rapid Transit: Projects Improve Transit Service and Can Contribute to Economic Development](https://www.gao.gov/assets/600/593006.txt)
- [FTA, East Colfax Avenue BRT project profile](https://transit.dot.gov/sites/fta.dot.gov/files/2024-03/CO-East-Colfax-Avenue-BRT-Project-Profile-AR25.pdf)
- [NACTO, Euclid Avenue BRT, Cleveland](https://nacto.org/case-study/euclid-avenue-brt-cleveland-oh/)
- [Oregon Metro, Bus rapid transit case studies, 2024](https://oregonmetro.gov/sites/default/files/2024/07/31/Bus-Rapid-Transit-case-study-report-20240607.pdf)
- [World Bank, Bogotá TransMilenio's overcrowding problem](https://blogs.worldbank.org/en/transport/bogota-transmilenio-s-overcrowding-problem-and-professors-solution)
