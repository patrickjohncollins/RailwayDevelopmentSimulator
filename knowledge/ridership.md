---
title: What brings riders
summary: How waiting, frequency, fares and travel time against the car and the plane shape how many people ride.
modes: hsr, reg, tram
requirements: SIM-009, SIM-011, SIM-013, SIM-034, SIM-027, SIM-028, SIM-029
updated: 2026-11-28
---

Riders respond more to waiting and frequency than to fares. A minute spent waiting feels about twice as long as a minute on board, and 10% more trains bring roughly 5% more riders.

## The numbers planners use

| Driver | Typical value |
| --- | --- |
| Average wait when people turn up at random | half the time between trains |
| Weight of a waiting minute against a minute on board | about 2.1 (average of more than 50 US models; range 1.25–4.4) |
| Frequency (service) elasticity | about +0.5, higher where service is sparse |
| Commuter rail service elasticity | +0.5 to +0.9 |
| Fare elasticity, bus, short run | −0.3 to −0.4 |
| Fare elasticity, rail and metro, Europe | −0.6 short run, −1.0 long run |
| Long-run effect compared with short-run | 2 to 3 times larger |
| New riders who would otherwise drive | 10–50% for fare cuts; 64% for more commuter trains |

An elasticity of +0.5 means a 1% change in service brings a 0.5% change in riders.

## Longer trips

For trips between cities, the train competes with the car on short distances and with the plane on long ones. Against the plane, rail takes over 70% of the combined market when the train takes under 3 hours (see [High speed rail](kb:high-speed-rail)).

## Cautions

- Most elasticities come from US and UK studies of the 1980s and 1990s and probably understate long-run effects.
- The half-the-gap wait rule fits trams every few minutes. With a train every hour, people check the timetable and arrive just in time, so their real wait is shorter.

## In the simulator

- Boarding a line costs half its headway and changing lines costs 5 minutes (SIM-009). SIM-027 proposes weighting waits as riders feel them.
- Station-pair riders follow a gravity model, with rail's share against the car set by the difference in travel time (SIM-011). SIM-028 proposes adding the plane for long trips, and SIM-029 a response to fares.
- Stations near one another share the people around them, split by how long it takes to reach each one (SIM-034), so adding stops only adds the people they newly serve.
- Tram local riders grow with the square root of frequency (SIM-013), an elasticity of 0.5.

## Sources

- [Litman, Transit price elasticities and cross-elasticities, VTPI 2025](https://www.vtpi.org/tranelas.pdf)
- [TCRP Report 95, chapter 9, Transit scheduling and frequency](https://www.trb.org/publications/tcrp/tcrp_rpt_95c9.pdf)
- [Rodrigue, Passenger rail market share against air](https://transportgeography.org/contents/chapter5/rail-transportation-pipelines/passenger-rail-market-share-against-air-inter-city/)
- [European Commission, Rail vs air, 2023](https://ec.europa.eu/regional_policy/sources/work/2023-rail-vs-air_en.pdf)
