---
title: Railway rights of way and the 200 m test
date: 2026-11-30
status: Accepted
phase: real-map
source: chat
requirements: SIM-003, SIM-041, UI-027, SHR-003, SHR-005
specs: 001, 003, 008
prs: 
---

# 0065 Railway rights of way and the 200 m test

## Question

Patrick asked whether the statewide draft reuses existing rights of way, and whether the Greeley line follows the Union Pacific track. The engine counted a line as reusing a railway wherever one lay within 3 km of it. That 3 km rule scored 82% of the Greeley line as reuse, but the line was drawn on average 2.7 km from the track and only 2% of it lay within 200 m. How should reuse be measured, and how can a user draw a line that really follows a railway?

## Options

- **Chosen:** Count a railway only within 200 m of the drawn path, which is about a corridor's width plus mapping error. The built-in sketch region keeps 3 km, because its railways are rough hand-drawn polylines and SIM-019 must still reproduce the prototype
- **Chosen:** Let each line declare its right of way. Automatic uses the 200 m test. On an existing railway counts any railway within 3 km, for a schematic drawing of a line known to use the track. New alignment counts no reuse. Beside a road counts no reuse and charges high speed and regional lines 0.85 of the new-build cost, for shared land and access
- **Chosen:** Add Follow railways to the line card. It redraws each segment along the shortest path on the region's railways and declares the line on an existing railway. The path joins railway ends that touch another line, and bridges gaps of up to 15 km at three times their length, because the map data's railways break at junctions and miss some stretches. The UP Greeley Subdivision, for one, has a 10 km gap near Platteville. A path more than 1.5 times the straight distance is refused
- **Chosen:** Redraw the draft's Greeley line along the UP Greeley Subdivision with Follow railways. Leave the Front Range high speed line on its own alignment: a 300 km/h line cannot use freight track's curves, and following them made it slower and lost 3,700 riders a day
- **Rejected:** Keep the 3 km rule. It scored lines drawn kilometres from the track as upgrades of it
- **Rejected:** A 500 m or 1 km rule. Either still counts a parallel road or river valley as the railway in narrow valleys and towns, while 200 m already holds a path drawn along the track
- **Rejected:** Route along railways automatically for every regional line. It would change existing proposals without the user's choice, and some regional lines are meant as new alignments

## Consequences

The statewide draft is scored with RFTA and Bustang buses in the baseline, and with the curated commuters and parking of decision 0055.

| Step | Riders per day | Build cost | Cost per trip | Grade |
| --- | --- | --- | --- | --- |
| Before: the 3 km rule | 102,925 | $33.2B | $33.5 | D |
| The 200 m rule, lines as drawn | 102,925 | $42.1B | $42.0 | D |
| Greeley follows the railway, as drafted | 102,374 | $41.0B | $41.4 | D |

The Front Range line goes from $15.2B to $21.1B, its honest new-build price in the model. Greeley costs $0.9B on the railway, against $1.9B as drawn. Other proposals drawn near a railway but not on it will cost more until they follow it or declare it.

All the distances and factors are placeholders.

## Notes

Following a railway can make a line longer and slower than the straight drawing. Greeley grows by 7 km and 4 minutes. That is the honest cost of using an existing corridor.

## Sources

- Project chat, 29 November 2026: Patrick asked "do any of the proposals consider reusing existing rights of way?" and "82% of Greeley (the Union Pacific line) - does the line in the proposal follow the path of the rail line?". The coordinator relayed the request for a follow-this-railway aid, the stricter 200 m test and a per-line right-of-way setting.
- OpenStreetMap railways in the data release `data-colorado-neighbours-20261129` (ODbL).
