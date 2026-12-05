---
title: Funiculars and cable cars
summary: How rope-hauled lines climb slopes no train can, what they cost and carry, and how the simulator prices them.
modes: cable
requirements: SIM-043, SVC-024, UI-028
updated: 2026-12-05
---

Funiculars and cable cars are pulled by a rope from a fixed motor, so they can climb far steeper than any train. A funicular runs on rails up the slope; a cable car or gondola hangs its cabins from the rope above the ground. Both are short, straight and priced by the line itself rather than by the ground beneath it, so the simulator treats them as one mode.

## How steep and how fast

A train is limited by grip: the simulator's regional trains climb at most 3%, and rack railways go further (see [Mountain railways](kb:mountain-railways)). A rope has no such limit.

| Line | Opened | Length | Climb | Steepest | Top speed | Capacity |
| --- | --- | --- | --- | --- | --- | --- |
| Stoosbahn funicular, Switzerland | 2017 | 1.74 km | 744 m | 110% | 10 m/s (36 km/h) | 1,500 an hour |
| Mi Teleférico gondolas, La Paz and El Alto, Bolivia | 2014 onward | 30.6 km in 10 lines | not listed here | no limit | 5 to 6 m/s (18 to 22 km/h) | 2,000 to 4,000 an hour each way per line |

A gondola is slower than a funicular but runs continuously, so riders hardly wait. Mi Teleférico's first three lines carry 80,000 to 90,000 riders a day between them, which shows a cable car can work as everyday city transit and not only for tourists.

## What it costs

| Line | Cost | Per km |
| --- | --- | --- |
| Stoosbahn | CHF 52 million | about CHF 30 million (derived) |
| Mi Teleférico, second phase | US$ 506 million | not given by the source |

## How the simulator models them

- Each segment is a straight rope between two stations. Its length is measured along the slope, from the height difference between the stations.
- There is no grade limit, and no tunnels, viaducts or extra cost for rough ground.
- Speed is the top speed of 30 km/h on every segment, between a gondola's 6 m/s and a fast funicular's 10 m/s.
- Construction costs $30M per km and $10M per station; each car or cabin set costs $3M and runs at $10 per km. These are **placeholders**, not yet calibrated against projects like the ones above.
- In today's services, funiculars and passenger aerial lifts come from the GTFS route types for them; chair lifts and drag lifts are left out, as ski lifts are.

## Sources

- [Stoosbahn (Wikipedia)](https://en.wikipedia.org/wiki/Stoosbahn)
- [Mi Teleférico (Wikipedia)](https://en.wikipedia.org/wiki/Mi_Telef%C3%A9rico)
- [Extended GTFS route types (Google Transit)](https://developers.google.com/transit/gtfs/reference/extended-route-types)
