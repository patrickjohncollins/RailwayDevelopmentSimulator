# 001 Simulation engine

Status: Implemented in part (SIM-017, SIM-018 and SIM-023 to SIM-032 are Draft). The engine is the TypeScript package used by the web app, the tests and the prototype (WEB-009).
Code: [`packages/engine/src/index.ts`](../../packages/engine/src/index.ts), Colorado data in [`regions/colorado.ts`](../../packages/engine/src/regions/colorado.ts)
Tests: [`tests/engine.test.mjs`](../../tests/engine.test.mjs), [`tests/region.test.mjs`](../../tests/region.test.mjs), [`tests/terrain.test.mjs`](../../tests/terrain.test.mjs), [`tests/bend.test.mjs`](../../tests/bend.test.mjs)

## Purpose

The engine turns a proposal (lines, stations, frequencies) into construction cost, operating plan, ridership, revenue and a score. It is pure and deterministic so the same code can run in the browser while drawing and on a server when a proposal is published.

## Scope

In scope: geometry, segment costing, run times, fleet, operating cost, network routing, ridership, revenue, scorecard.

Out of scope for now: phased construction over years, timetable conflicts and track capacity, freight, and population rasters (DATA-007). Real terrain is in scope where a region has an elevation grid (SIM-022, DATA-006).

## Parameter status

All numeric parameters below are **placeholders** chosen to give plausible results in the Colorado demo. They are not calibrated against published project costs or ridership studies. Calibration is tracked by SIM-017.

## Requirements

### SIM-001 Distance between two points
Status: Implemented · Verification: test

The engine SHALL compute the distance in km between two points as a local equirectangular approximation: north-south 111.32 km per degree of latitude, east-west 111.32 × cos(mean latitude) km per degree of longitude. It SHALL work at any latitude between 80°S and 80°N.

Acceptance:
- One degree of latitude is 111.32 km (±0.01) anywhere.
- One degree of longitude is about 111.32 km at the equator and about 55.66 km at 60°N.

### SIM-002 Mode parameters
Status: Implemented · Verification: test

The engine SHALL define four modes with these parameters (bus rapid transit since decision 0043, SIM-037), and a fifth, `bus`, for today's buses only (SIM-040):

| Parameter | High speed (`hsr`) | Regional (`reg`) | Tram (`tram`) | Bus rapid transit (`brt`) | Bus, baseline only (`bus`) |
| --- | --- | --- | --- | --- | --- |
| Top speed, km/h | 300 | 130 | 50 | 50 in cities, 80 outside them (SIM-037) | 70 |
| Maximum grade | 3.5% | 3.0% | 7.0% | 10% | 10% |
| New build, $M per km | 60 | 20 | 30 | 10 | 0 |
| Upgrade of an existing corridor, $M per km | 30 | 6 | 30 | 10 | 0 |
| Station, $M each | 150 | 25 | 3 | 1.5 | 0 |
| Train (bus for BRT), $M each | 40 | 12 | 4.5 | 1.2 | 0.6 |
| Operating cost, $ per train-km | 45 | 25 | 12 | 8 | 6 |
| Stop penalty (braking and acceleration), min | 4 | 2.5 | 0.6 | 0.6 | 0.5 |
| Dwell per station, min | 2 | 1 | 0.4 | 0.4 | 0.5 |
| Curvature factor (track length / straight distance) | 1.05 | 1.12 | 1.15 | 1.15 | 1.2 |
| Default headway, min | 30 | 60 | 10 | 8 | 30 |

### SIM-003 Segment sampling
Status: Implemented · Verification: test

For each segment between consecutive stations the engine SHALL sample 15 evenly spaced points, including both ends, and derive:
- terrain index `m`: the mean terrain value (0 to 1) of the samples, and `mmax`, the maximum;
- existing-corridor share: the mean over the samples of the reuse weight (WEB-008) of the best-weighted existing railway within the corridor distance of SIM-041 (200 m, or 3 km in the built-in sketch region), or 0 if there is none. Active and disused railways weigh 1, abandoned 0.5, and heritage lines and sidings 0, so with only active railways this is the fraction of samples within 3 km of one. Tram segments SHALL always have a share of 0;
- urban share: the fraction of samples where the urban population kernel (SIM-012) exceeds 150,000.

### SIM-004 Climb and grade
Status: Implemented · Verification: test

Track length SHALL be straight distance × the mode's curvature factor. Climb SHALL be |elevation difference between the two stations| + max(0, `mmax` − 0.35) × 900 m, the second term standing in for crossing a ridge. Grade SHALL be climb / track length.

### SIM-005 Tunnels
Status: Implemented · Verification: test

When a segment's grade exceeds the mode's maximum grade, tunnel length SHALL be min(0.9 × length, length × (1 − max grade / grade) × 0.7). Otherwise it SHALL be 0.

Acceptance:
- A flat segment on the plains has no tunnel.
- A regional segment from Golden to Idaho Springs needs a tunnel.

### SIM-006 Segment construction cost
Status: Implemented · Verification: test

Segment cost in $M SHALL be:

length × (new cost × (1 − corridor share) + upgrade cost × corridor share) × (1 + 1.4 × `m`) × (1 + 0.6 × urban share) + tunnel length × new cost × 3

Acceptance:
- Reusing an existing corridor makes a regional segment cheaper than the same segment built new.

### SIM-007 Run time
Status: Implemented · Verification: test

Effective speed SHALL be top speed × (1 − 0.5 × `m`) for high speed, top speed × (1 − 0.35 × `m`) for regional, top speed for tram, and for bus rapid transit the harmonic mean of top speed in cities and highway speed outside them (SIM-037). Segment time in minutes SHALL be length / speed × 60 + stop penalty + dwell.

### SIM-008 Line operating plan and cost
Status: Implemented · Verification: test

For a line with headway `h` minutes and `H` service hours per day:
- end-to-end time SHALL be the sum of segment times;
- round trip SHALL be 2 × end-to-end time + 12 minutes of turnaround;
- fleet SHALL be ceil(round trip / `h` × 1.1), and 0 for a line with fewer than two stations;
- annual train-km SHALL be 2 × length × (`H` × 60 / `h`) × 365;
- annual operating cost SHALL be train-km × the mode's cost per train-km;
- capital cost SHALL be the sum of segment costs + stations × station cost + fleet × train cost.

Stations that trains pass carry no station cost (SIM-033), and an existing-service line pays for no track or stations and only for trains beyond its current timetable's (SVC-008).

### SIM-009 Network routing
Status: Implemented · Verification: test

Stations SHALL be shared between lines when they have the same `id` (a town, or an OSM station on the real map) or, for stations without an `id`, the same coordinates rounded to 0.001°. A station without an `id` near a station with one SHALL be joined to it as SIM-035 says. The engine SHALL find the fastest path between every pair of stations, where boarding a line costs half its headway, riding costs the segment times, and changing lines costs an extra 5 minutes.

Acceptance:
- Two lines that share a station let riders travel between them, and riders on both lines count that trip.

### SIM-010 Car travel time
Status: Implemented · Verification: test

For each station pair, with straight distance `d` and terrain index `m` sampled at 9 points along the straight line:
- car distance SHALL be `d` × (1.2 + 0.3 × `m`);
- car speed SHALL be 100 − 35 × `m` km/h;
- car time SHALL be car distance / speed × 60 + 10 minutes for parking;
- when the ski traffic option is on and `m` > 0.15, car time SHALL be multiplied by 1.35;
- the extra parking minutes of SIM-039 SHALL then be added.

### SIM-011 Ridership between stations
Status: Implemented · Verification: test

For each station pair at least 6 km apart that the network connects:
- rail time SHALL be the routed time (SIM-009) + 8 minutes of access;
- rail share SHALL be 0.5 / (1 + e^((rail time − car time) / 25));
- one-way daily trips SHALL be (0.012 × M_a × M_b / max(d, 5)^1.4 + the pair's commuter trips of SIM-038) × share, where M is the station's demand mass from its shared catchment (SIM-034). With catchments set to `each`, M SHALL be P^0.75, where P is station population (SIM-012);
- pairs with fewer than 1 one-way trip SHALL be dropped, and pairs under 15 km served only by trams SHALL be skipped (SIM-013 covers them);
- daily riders for the pair SHALL be twice the one-way trips, and SHALL be added to every line on the path.

Acceptance:
- Faster rail service never lowers ridership for a pair.
- A Denver to Boulder regional line every 30 minutes carries between 3,000 and 15,000 riders a day, whether its stations carry the towns' ids or OSM station ids at the same points.

### SIM-012 Station population
Status: Implemented · Verification: test

A station at a town SHALL have population = town population × (1 + the town's visitor multiplier). A free stop SHALL have population = min(urban kernel, 60,000), where the urban kernel at a point is the sum over towns of population × (1 + visitor multiplier) × e^(−distance / r), with r = 1.5 + √population / 160 km.

Since SIM-034, the ridership model uses this per-station population only with catchments set to `each`, which reproduces the original prototype (SIM-019). By default SIM-034 shares the kernel between stations instead.

### SIM-013 Tram local ridership
Status: Implemented · Verification: test

Each tram line SHALL add local riders of 900 × min(4, U / 100,000)^0.7 per station, multiplied by √(10 / headway) and by min(1, service hours / 18). U SHALL be the people the stop draws from a catchment shared with every other tram stop in the network (SIM-034), or, with catchments set to `each`, the urban kernel at the stop (SIM-012).

### SIM-014 Fares and revenue
Status: Implemented · Verification: test

The fare for a station-pair trip SHALL be $2.50 + $0.12 per km of straight distance, × 1.5 if the path uses a high speed line. A tram local trip SHALL be $2.50. Annual figures SHALL use 340 operating days per year.

### SIM-015 Scorecard
Status: Implemented · Verification: test

The engine SHALL report:
- capital cost, annual operating cost and annual fare revenue;
- farebox recovery = revenue / operating cost;
- CO2 avoided in tonnes per year = car-km avoided × 340 × 0.17 kg / 1000, where 60% of station-pair riders and 40% of tram local riders (4 km each) would otherwise have driven;
- lifetime cost per trip = (capital cost + 30 × (operating cost − revenue)) / (daily riders × 340 × 30);
- a grade from lifetime cost per trip: A under $8, B under $15, C under $30, D under $60, otherwise F.

### SIM-016 Determinism
Status: Implemented · Verification: test

The engine SHALL use no randomness, clock or external state. The same proposal and options SHALL always produce identical results.

### SIM-017 Calibration against real projects
Status: Draft · Verification: review

Each parameter in SIM-002 and every coefficient in SIM-004 to SIM-015 SHOULD be calibrated against at least two cited sources per world region (for example published cost per km of built lines and observed ridership), with the sources listed in `docs/calibration.md`.

### SIM-018 Regional parameter sets
Status: Draft · Verification: test

The engine SHOULD accept a regional parameter set (cost index, fares, car speeds, operating days) so the same proposal can be priced for different countries.

### SIM-019 Region data as input
Status: Implemented · Verification: test

The engine SHALL take region data as an input instead of built-in constants: places (name, position, population, elevation, visitor multiplier), existing railways (geometry, type, status) and a terrain function. Corridor reuse (SIM-003) SHALL weight railways by status as WEB-008 specifies. Passing the prototype's Colorado data with catchments set to `each` (SIM-034) SHALL reproduce the original prototype's results, exactly except for the town search cutoffs of SIM-020, which SHALL change no value by more than 0.01%. The engine SHALL provide `rangesTerrain(ranges)`, which builds the terrain function from a list of mountain ranges, each a Gaussian bump (centre, spread, height), so region files can carry terrain as data. The terrain function is still required where a region has an elevation grid, because it sets the mountain share `m` of SIM-006 and SIM-007 (SIM-022). Region data MAY also carry seasonal profiles (CAL-003) and an elevation grid (DATA-006).

### SIM-020 Fast town search
Status: Implemented · Verification: test

The engine SHALL find the towns near a point through a spatial index instead of checking every town in the region, so the cost of a scorecard grows with the number of stations and not with the number of towns. Real OSM regions have thousands of towns, where today's Colorado demo has 37.
- The urban kernel of SIM-012 SHALL leave out towns farther than 15 × r from the point, where r is that town's kernel radius. Each left-out term is under e^−15 (about 3 × 10⁻⁷) of the town's own population.
- The index SHALL be built once per region object and reused across scorecards, as the railway grid of WEB-013 is.
- Within one scorecard, each station's population (SIM-012) and elevation SHALL be computed once and reused for every segment and station pair that includes it.
- The elevation of a free stop (used by SIM-004) SHALL be interpolated from the towns within 100 km of it, weighted by 1 / (distance + 0.5 km)², plus 400 m × the terrain index at the stop. If no town is within 100 km, every town SHALL be used. The 100 km reach is a placeholder until DATA-006 replaces this with a DEM.
- Results SHALL stay deterministic (SIM-016): the index SHALL visit towns in a fixed order that depends only on the region data.

Acceptance:
- Every value in `tests/fixtures/prototype-golden.json` is reproduced to within 0.01% (relative).
- With a deterministic synthetic region of 20,000 towns, the 10-line, 100-station proposal of WEB-013 scores in under 50 ms on a mid-range laptop.
- Adding 10,000 towns more than 500 km from every station changes no result.

Background: a benchmark spike on synthetic regions (November 2026, not committed) measured one scorecard for 750 stations and 20,000 towns at 39.7 s with the current engine and 0.21 s with a 0.25° grid index and per-station caching. With 400 towns, the WEB-013 proposal took about 56 ms before the index and 10 ms after. These timings came from a cloud machine and are indicative only.

### SIM-021 Bend points
Status: Implemented · Verification: test

A station MAY carry `via`, a list of up to 20 bend points `[lon, lat]` that the track passes through on its way to the next station. Trains do not stop at bend points. For a segment with bend points:
- the path SHALL be the station, its bend points in order, then the next station, and the straight distance of SIM-004 SHALL be replaced by the length of that path;
- the 15 samples of SIM-003 SHALL be taken on each piece of the path, and each piece's samples SHALL count in proportion to the piece's share of the path length. `mmax` SHALL be the maximum over every sample;
- climb, tunnels, cost and run time SHALL then follow SIM-004 to SIM-007 unchanged, with elevations taken at the two stations only, or SIM-022 along the whole path when the region has an elevation grid;
- bend points SHALL add no station cost, stop penalty or dwell.

A segment without bend points SHALL give exactly the results of SIM-003 to SIM-007. Bend points on a line's last station are ignored.

Acceptance:
- Every value in `tests/fixtures/prototype-golden.json` is unchanged.
- A detour through a bend point makes a segment longer, slower and dearer than the straight segment, with the same number of stations.
- A bend point that pulls a segment onto an existing railway raises its corridor share.

### SIM-022 Grades and tunnels from elevation
Status: Implemented · Verification: test

When the region carries an elevation grid (DATA-006), the engine SHALL derive elevation, climb, grade, tunnels and viaducts from it instead of from the terrain index. The terrain index of SIM-019 still sets the mountain share `m` used by the cost and speed formulas of SIM-006 and SIM-007.
- Ground height at a point SHALL be the bilinear interpolation of the four surrounding grid points, with points outside the grid taken from its nearest edge.
- Station elevation SHALL be the ground height at the station.
- Each segment's path (SIM-021) SHALL be sampled at n + 1 evenly spaced points along its length, n = min(1000, max(1, ⌈path km / 0.1⌉)), so every 100 m on segments up to 100 km and more sparsely on longer ones. The cap of 1,000 keeps scoring within WEB-013's budget and is a placeholder. Sample i lies at track distance sᵢ = path distance × the mode's curvature factor, and track length L = sₙ.
- The ground SHALL be smoothed with a centred moving average of 11 samples, using fewer at the ends.
- With G the mode's maximum grade (metres of rise per metre) and the ends fixed at the station elevations, the track height SHALL be the smoothed ground clamped between min(e_a + G·s, e_b + G·(L − s)) and max(e_a − G·s, e_b − G·(L − s)), then limited to G between neighbours by a forward pass and then a backward pass, each clamping a sample to within G·Δs of the sample before it in that pass. If the ends differ by more than G·L, the track SHALL be the straight line between them. Heights are in metres, so G·s, G·(L − s), G·Δs and G·L SHALL be computed with the distances in metres.
- A sample SHALL be in tunnel where the ground is more than 30 m above the track, and on viaduct where the track is more than 15 m above the ground. Both thresholds are placeholders. Tunnel and viaduct lengths SHALL be the number of such sample intervals × L / n, counting an interval by its far sample.
- Climb SHALL be the sum of |track rise| between neighbouring samples, and grade the largest |rise| / Δs between neighbours.
- Cost SHALL be SIM-006's base + tunnel km × new-build cost × 3 + viaduct km × new-build cost × 1.5. The viaduct factor is a placeholder.
- The segment SHALL also return its runs, consecutive samples that are all surface, tunnel or viaduct, each with its start and end as fractions of the path length and its largest grade, and its profile (track distance, ground and track height at each sample) for the map (WEB-020, WEB-021).

A region without an elevation grid SHALL give exactly the results of SIM-003 to SIM-007 and SIM-021.

Acceptance:
- Every value in `tests/fixtures/prototype-golden.json` is unchanged.
- On a synthetic grid with a 1,400 m ridge between two towns at the same height, a regional segment needs a tunnel; on a flat grid it needs none.
- No track grade exceeds the mode's maximum when the ends allow it.
- With a deterministic synthetic region of 20,000 towns and an elevation grid, the 10-line, 100-station proposal of WEB-013 scores in under 50 ms on a mid-range laptop.

### SIM-023 Tunnel cost by length
Status: Draft · Verification: test

Tunnel cost SHOULD depend on the tunnel's length instead of on the mode. A tunnel run (SIM-022) up to 5 km long SHOULD cost $80M per km. From 5 to 15 km the rate SHOULD rise linearly to $200M per km, and tunnels longer than 15 km SHOULD cost $200M per km. This would replace the "× new-build cost × 3" tunnel term of SIM-006 and SIM-022, which today prices every high speed tunnel at $180M per km and every regional tunnel at $60M per km. All three numbers are placeholders.

Background: bare double-track tunnels cost €20–70M per km, HS2's tunnel comparators average about £41M per km, and the Alpine base tunnels (Gotthard, Lötschberg, Ceneri, Koralm, Semmering) cost 150–235 million CHF or euros per km. Sources are in `docs/calibration.md`.

### SIM-024 Regional lines shared with freight
Status: Draft · Verification: test

A regional line MAY be marked as shared with freight. Its maximum grade (SIM-002) SHOULD then be 1.5%. A regional line not shared with freight SHOULD allow 3.5%, the limit for passenger-only lines. Both values are placeholders.

Background: new mixed-traffic lines are designed to 1.25% normally and 1.5–2.0% exceptionally; the TSI allows 3.5% on passenger-only high speed lines.

### SIM-025 Two levels of corridor upgrade
Status: Draft · Verification: test

Reuse of an existing corridor (SIM-006) SHOULD offer two levels for regional lines: minimal, at $3M per km, for adding passenger service to freight track with sidings and signalling; and full, at $15M per km, for double track and higher speeds. Both values are placeholders and would replace the single $6M per km of SIM-002.

Background: the Front Range starter service is $332M for 72 miles (about $2.9M per km). The full Colorado Connector is about $4.7 billion for about 190 miles (about $15M per km).

### SIM-026 Tram right-of-way
Status: Draft · Verification: test

A tram line SHOULD declare its right-of-way:
- `street`: own lanes in the street, as SIM-002 prices and times it today;
- `own`: a separate right-of-way (light rail), at $55M per km new build, with run times as `street`;
- `mixed`: in traffic with cars, at $30M per km, with an average speed of at most 12 km/h including stops.

`street` SHOULD be the default, so existing proposals keep their results. The costs and the 12 km/h cap are placeholders.

Background: French trams on their own lanes run 14–23 km/h with stops about 500 m apart; Toronto's mixed-traffic 501 runs 9.5 km/h; US surface light rail has a median cost of $56.5M per km.

### SIM-027 Weighted waiting time
Status: Draft · Verification: test

Boarding a line in the routing of SIM-009 SHOULD cost a perceived wait instead of half the headway: the full headway for headways up to 15 minutes (half the headway, weighted 2), and 15 + 0.25 × (headway − 15) minutes for longer headways, because riders plan around an infrequent timetable. The weight 2, the 15-minute break and the 0.25 slope are placeholders.

Background: across more than 50 US work-trip models a minute of waiting weighs on average 2.1 minutes in the vehicle (TCRP Report 95, chapter 9).

### SIM-028 Air as a competitor
Status: Draft · Verification: test

For a station pair more than 300 km apart whose two stations are each within 60 km of an airport in the region data, ridership (SIM-011) SHOULD compare rail with the faster of car and air. Air door-to-door time SHOULD be 90 minutes plus the straight distance at 500 km/h. The 300 km, 60 km, 90 minutes and 500 km/h are placeholders.

Background: the European Commission's 2023 rail-versus-air study assumes 60 minutes of check-in and boarding, 30 minutes at arrival and 500 km/h in flight. Rail takes over 70% of the rail-plus-air market where the train takes under 3 hours.

### SIM-029 Ridership response to fares
Status: Draft · Verification: test

When a regional parameter set (SIM-018) changes fares, station-pair ridership SHOULD scale by (fare / SIM-014 fare)^−0.4. The elasticity −0.4 is a placeholder between short-run bus (about −0.3) and short-run rail (about −0.6) values.

### SIM-030 Farebox reference values
Status: Draft · Verification: test

The scorecard SHOULD report farebox recovery (SIM-015) beside reference values from real systems, with their year and source, listed in `docs/calibration.md`. The first set SHOULD be: US commuter rail average about 50% (2019), Zurich S-Bahn 60% (2014), Caltrain 70% (2019), Hong Kong MTR 107% (2021).

### SIM-031 Speed limit from curve radius
Status: Draft · Verification: test

Once segments follow real alignments (SIM-021, SIM-022), a segment's speed SHOULD be capped by its tightest bend: V = √(R × 240 / 11.8) km/h, with R the bend radius in metres and 240 mm the sum of cant and cant deficiency. The 240 mm is a placeholder.

Background: for standard gauge, R ≈ 11.8 × V² / (cant + deficiency). With 160 mm cant, 300 km/h needs about 4,400 m and 350 km/h about 6,000 m.

### SIM-032 Clock-face travel times
Status: Draft · Verification: review

The scorecard SHOULD show, for each pair of hub stations, how far the run time falls short of the next multiple of 30 minutes, so proposals can be tuned to an integrated timetable the Swiss way. Whether this should also change ridership is an open question.

### SIM-033 Stations trains pass
Status: Implemented · Verification: test

A station other than a line's first or last MAY be marked as passed (`pass: true`). On that line:
- the segment arriving at a passed station SHALL leave out the stop penalty and dwell of SIM-007;
- a passed station SHALL NOT count in the line's station cost (SIM-008);
- riders SHALL NOT board or leave the line there (SIM-009), so it makes no trips of its own; trains still run through it;
- a tram line's local riders (SIM-013) SHALL leave it out.
The flag on a first or last station SHALL be ignored. Every train on the line follows the same pattern; mixed local and express patterns are an open question.

### SIM-034 Shared catchments
Status: Implemented · Verification: test

Decision: [docs/decisions/0024-ridership-that-cant-be-gamed.md](../../docs/decisions/0024-ridership-that-cant-be-gamed.md). Every number below is a placeholder (SIM-017).

The engine SHALL share each place's people between the stations near it, so that no person counts at two stations and where a station is clicked matters only through where it is:
- the stations taking part SHALL be every station a rider can board (SIM-009, SIM-033) on the lines being scored, including existing services (SVC-008), keyed as SIM-009 keys them. A station's place id SHALL play no part; its position alone counts;
- for place t and station s at straight distance d, the kernel weight SHALL be w = e^(−d / r) with SIM-012's r, and stations beyond SIM-020's kernel reach SHALL take no share of t;
- the access time SHALL be d × 1.3 / 30 km/h, in minutes, and the station's pull a = e^(−access time / 5 min);
- the place's coverage SHALL be the largest w over its stations, and station s SHALL take share = coverage × a_s / Σ a over the place's stations, so the shares of one place add up to its coverage and never more than 1;
- a station's people SHALL be Σ share × P and its demand mass M = Σ share × P^0.75, over places, where P = population × (1 + visitor multiplier);
- a station's CAL-003 factor for each day type SHALL be the mass-weighted average of its places' factors, so OSM stations and free stops take the profiles of the towns they serve;
- tram local riders (SIM-013) SHALL share in the same way among tram stops only;
- the `catchments` option SHALL default to `shared`. Set to `each`, every station SHALL keep its own SIM-012 population, as in the original prototype.

With one station near a place, the share equals the urban kernel weight of SIM-012, without the 60,000 cap. The split is by access time so it can later take real walking, cycling and driving times; the straight-line time with one speed for every mode is a simplification.

Acceptance:
- Two stations at the same point split their places evenly, and their combined mass equals one station's.
- A station with a town's id and an OSM station at the same point give identical results, including seasonal factors.
- On a fixed Denver to Boulder track, 12 evenly spaced stations carry less than twice the riders of 2 stations, and a 19 km Denver tram with 40 stops carries less than 1.5 times the riders of one with 20 stops.


### SIM-035 Joining stations by position
Status: Implemented · Verification: test

Decision: [docs/decisions/0038-connecting-colorado-at-three-scales.md](../../docs/decisions/0038-connecting-colorado-at-three-scales.md).

Proposals store copied coordinates only (SHR-025), and import keeps only town ids (SHR-003), so a proposal's station at an existing station would otherwise count as a separate station beside it. Before scoring, the engine SHALL join every station without an `id` to the nearest station with an `id` on any line being scored, today's services included (SVC-008), when that station lies within 25 m (placeholder, the same distance SHR-025 uses for merging). A joined station SHALL take that station's `id` for the scorecard only: SIM-009 shares it, SIM-034 counts it once, and its line runs through it. Ties SHALL go to the station met first in line order, then station order (SIM-016). The proposal itself SHALL NOT change, so nothing is stored. The scorecard SHALL give each station's network key, so the app can find a joined station's trips and catchment.

Acceptance:
- A proposal line whose end is copied from an existing service's station, with no `id`, lets riders change between them, and scores the same as the same line holding that station's `id`.
- A station 30 m away is not joined.
- Scoring does not change the proposal's stations.

### SIM-036 Boarding at a nearby station
Status: Implemented · Verification: test

Decision: [docs/decisions/0040-board-at-a-nearby-station.md](../../docs/decisions/0040-board-at-a-nearby-station.md). The 2 km reach is a placeholder (SIM-017): the shortest round distance at which adding a city tram beside a Front Range station no longer lowers the network's riders.

SIM-034 gives each station a share of the people near it by access time alone, whatever the station's lines reach. Without more, a new station that takes some of a town's people but does not go where they want to go would lose their trips, so adding a station could lower the network's riders. With shared catchments, the routing graph of SIM-009 SHALL therefore let a rider counted at one station start from, or finish at, any other station within 2 straight km, at that station's SIM-034 access time from the first (d × 1.3 / 30 km/h), with no transfer penalty. A trip that rides no line at all SHALL NOT count. With catchments set to `each`, there SHALL be no such links, so the original prototype's results are unchanged.

Acceptance:
- A tram whose stops sit beside a regional station, but do not share it, does not lower the network's riders, and riders drawn to its stops travel on the regional line.
- With catchments `each`, the tram's stops make no regional trips.

## Known limitations

- The ridge term in SIM-004 is crude. It overstates climbs on short valley segments inside the mountains (Silverthorne to Frisco shows about 9%) and understates real passes between two high towns (Georgetown to Silverthorne shows under 2%, so no tunnel under the Continental Divide). SIM-022 replaces it with elevation sampled along the path wherever a region has an elevation grid (DATA-006).
- SIM-034 splits a place as one point. A large city such as Denver is one place, so stations inside it share it by distance from its centre rather than by where its people live. A population grid (DATA-007) would fix this.
- Under SIM-034, splitting a place between stations still adds some demand: new pairs between them count when they are at least 6 km apart, and SIM-013's concave formula gives up to 2^0.3 (about 23%) more tram riders each time a tram's stops are doubled. The access time is the same for every mode, and the 8-minute access of SIM-011 does not yet use it.
- SIM-022's track model follows the ground within the grade limit but never moves sideways, so a straight segment across a ridge gets a long tunnel even where a real line would follow a valley. Bend points (SIM-021) let a user route along valleys instead.

## Open questions

- Should ridership include induced demand for trips not made today, or only trips shifted from cars?
- How should seasonal demand (ski season versus summer) be represented: one average day or several? Spec 007 proposes representative day types (CAL-003, CAL-004).

### SIM-037 Bus rapid transit
Status: Implemented · Verification: test

Bus rapid transit (`brt`, SIM-002) SHALL be an urban mode alongside tram: buses in their own lanes with stations, off-board fares and level boarding, as the ITDP BRT Standard's basics describe. Every rule this spec gives trams for urban service SHALL apply to it: an existing-corridor share of 0 (SIM-003), speed equal to top speed (SIM-005), skipping pairs under 15 km served only by urban modes (SIM-011), local riders (SIM-013), the local fare (SIM-014) and catchments shared among urban stops (SIM-034). A BRT line's local riders SHALL be 0.8 times a tram line's with the same stops, headway and hours. Outside cities a bus runs on the highway: its speed on a segment SHALL be 1 / (u / 50 + (1 − u) / 80) km/h, where u is the segment's urban share used by SIM-006 (points where the urban kernel exceeds 150,000), so a city segment keeps the 50 km/h top speed and a rural one runs at 80 km/h (decision 0055). Its parameters, the 0.8 and the 80 km/h are placeholders; 80 km/h gives about one hour from Glenwood Springs to Aspen, which is RFTA's published time for VelociRFTA.

Acceptance:
- On the same stops, a BRT line costs less to build than a tram line and carries fewer local riders.
- A BRT line's segments never reuse an existing rail corridor.
- A BRT segment between towns runs faster than the same segment in a city, and never faster than 80 km/h.

Background: GAO-12-811 puts dedicated-lane BRT at $2M to $10M per mile and finds US BRT usually carries fewer riders than rail. Recent US lines cost $4M to $19M per mile (Oregon Metro case studies, 2024). East Colfax BRT is $255M for 8.5 miles and 28 stations, with buses every 4 minutes and 29,600 daily trips forecast, and an operating cost of $19.5M a year (FTA project profile), about $8 per bus-km. Cleveland's HealthLine went from 9,000 to 16,000 daily riders (NACTO).

### SIM-038 Commuting into job centres
Status: Implemented · Verification: test

A place MAY carry the number of workers who come in from elsewhere each day (`jobsIn`) and the names of the places they live in (`jobsFrom`); without names they SHALL live in the places 6 to 80 km away. Each day, 0.8 of those workers SHALL travel, spread over their home places in proportion to population / max(d, 5)^1.4. These commuter trips SHALL go to the stations that draw each place, by the place's shares of SIM-034 (with catchments set to `each`, only to a station at the place itself), and SHALL be added to SIM-011's gravity trips for each station pair before the rail share applies. They SHALL be the same on every day type (CAL-004). Commuters to a place with no `jobsIn` add nothing, so regions without these values score as before. The 0.8 and the 80 km are placeholders (decision 0055).

Acceptance:
- Giving Aspen workers who come in from Basalt raises riders on an Aspen to Basalt line, and leaves a line elsewhere unchanged.
- A place with no `jobsIn` changes no result.

Background: the gravity model is symmetric and counts residents and visitors, so it misses the daily flow of workers into resort towns that cannot house them. The Greater Roaring Fork Regional Housing Study (2019, 2017 data) found that "the Aspen to Snowmass area imports an average of 7,500 workers per day, and Glenwood Springs is a net importer of 2,400 workers".

### SIM-039 Parking at the destination
Status: Implemented · Verification: test

A place MAY carry extra minutes it takes to park a car there and walk to where one is going (`park`), beyond the 10 minutes of SIM-010, standing for scarce or paid parking. A station's parking minutes SHALL be the average over the places it draws, weighted by their SIM-034 mass (with catchments set to `each`, the minutes of the place at the station). For each station pair, the larger of the two stations' minutes SHALL be added to car time, since most trips between a resort town and elsewhere park in the resort town. The minutes are placeholders (decision 0055).

Acceptance:
- Adding parking minutes at Aspen raises the rail share of trips to Aspen and changes no pair that does not touch it.

Background: Aspen keeps parking scarce on purpose and would rather workers and visitors use transit (Eno Center, VelociRFTA case study, 2025). RFTA's 2014 travel survey found 88% of commuters with free parking at work drive, against 60% of those without it.

### SIM-040 Buses in today's services
Status: Implemented · Verification: test

The `bus` mode (SIM-002) SHALL exist only for existing-service lines: ordinary buses and coaches from listed GTFS feeds (SVC-019), such as RFTA and Bustang. A user SHALL NOT be able to draw a bus line, and importing a proposal (SHR-003) SHALL drop any line whose mode is `bus`. A bus line SHALL be scored as any existing line (SVC-008, SVC-009), with its scheduled segment times. It SHALL NOT be an urban mode: it adds no SIM-013 local riders and its pairs under 15 km still count under SIM-011. It SHALL never reuse a rail corridor (SIM-003), and its speed SHALL be its top speed where no scheduled time is given. Riders change between a bus and a train at a shared station or through SIM-036's links between nearby stations. Its parameters are placeholders (decision 0054).

Acceptance:
- A proposal that contains a `bus` line loses that line on import.
- A regional line drawn beside an existing bus between the same towns carries fewer new riders against the baseline (SVC-009) than without the bus.
- A bus line adds no local riders.

Background: a 40-foot transit bus costs about $0.5M to $0.6M and an over-the-road coach about $0.6M to $0.8M; the $6 per bus-km is a placeholder below BRT's $8 because these buses run in traffic with fewer staffed stations. Neither is calibrated.

### SIM-041 Corridor distance and right of way
Status: Implemented · Verification: test

A sample SHALL count as on an existing railway (SIM-003) when the railway is within the region's corridor distance: 200 m by default, about a corridor's width plus mapping error, so only a path drawn along the track reuses it. The built-in Colorado sketch region SHALL keep 3 km, because its railways are hand-drawn polylines and SIM-019 must still reproduce the prototype. A line MAY declare its right of way, `row`:
- absent or `auto`: as above;
- `rail`: the line runs on the railway even where its drawing is schematic, so each sample counts the best railway within 3 km;
- `new`: a new alignment, with an existing-corridor share of 0;
- `road`: beside a highway, with a share of 0 and, for high speed and regional lines, 0.85 of the new-build cost per km, for shared land and access. For tram and bus rapid transit, `road` costs the same as `auto`.

Tram and bus rapid transit keep a share of 0 whatever they declare (SIM-037). The 200 m, the 3 km and the 0.85 are placeholders (decision 0065).

Acceptance:
- A railway 2.2 km from a line does not count, unless the line declares `rail`; one 110 m away counts.
- A line declaring `new` never reuses a railway, and one declaring `road` pays 0.85 of the new-build cost.
- Every value in `tests/fixtures/prototype-golden.json` is unchanged.

Background: the statewide draft's Greeley line was drawn on average 2.7 km from the UP Greeley Subdivision, with only 2% of it within 200 m of the track, yet the 3 km test scored 82% of it as reuse. Highway corridors are a common place for new rail, as with the I-70 Mountain Corridor studies.

### SIM-042 Scoring a dense baseline
Status: Implemented · Verification: test

The routing of SIM-009 SHALL number the graph's nodes, keep each node's edges in the order they were added, and run each shortest-path search over typed arrays with a heap whose ties pop in insertion order (SIM-016). A station pair whose trips would stay under 1 at a mode share of one half, on every day type, SHALL be skipped before its car time (SIM-010) is computed: SIM-011's share is always below one half, so such a pair carries no riders and the skip changes no result. Each search from a station SHALL stop once the rail time it has reached is longer than any pair from that station could take and still carry a trip: SIM-011's share times the pair's largest trips over the day types is under 1 beyond the slower of its two SIM-010 car times, less 8 minutes, plus 25 ln(trips / 2 − 1), and one minute is added for rounding. A station with no such pair SHALL not be searched at all. The page itself SHALL not score today's services while the proposal has no line, since no figure compares against them before then; WEB-031 scores them in a worker as soon as the region loads, so the first line waits only for its own scorecard. These rules change speed only; every scorecard SHALL be identical to the one SIM-009 to SIM-040 describe.

Acceptance:
- The golden fixtures (SIM-019) and every other engine test give the same results as before.
- With the deterministic synthetic region of 20,000 towns used by SIM-020, a baseline of 120 lines and 2,400 stations scores in under 1.5 s on a mid-range laptop (median of 3 runs, 3 s on shared CI runners). The budget is a placeholder (decision 0064).

Background: on a cloud machine in December 2026, a synthetic 2,350-station network in the eight-state region took 22 to 25 s before this rule and about 3.3 s after; today's eight-state baseline went from about 340 ms to about 170 ms. Details in [docs/engine-scaling.md](../../docs/engine-scaling.md).

### SIM-043 Funiculars and cable cars
Status: Implemented · Verification: test

The engine SHALL have a further mode, `cable`, named "Funicular and cable car", the fifth a user can draw beside the four of SIM-002 (`bus` is baseline only): a line pulled by a rope, on rails up a slope or in cabins hanging from it (constitution principle 2, decision 0062). One mode covers funiculars and passenger aerial lifts, since both are short, steep and priced by the line rather than the ground beneath. Its parameters in SIM-002's terms SHALL be:

| Parameter | Funicular and cable car (`cable`) |
| --- | --- |
| Top speed, km/h | 30 |
| Maximum grade | none (see below) |
| New build, $M per km | 30 |
| Upgrade of an existing corridor, $M per km | 30 |
| Station, $M each | 10 |
| Car or cabin set, $M each | 3 |
| Operating cost, $ per car-km | 10 |
| Stop penalty, min | 0.5 |
| Dwell per station, min | 1 |
| Curvature factor | 1.0 |
| Default headway, min | 10 |

Rules that differ from rail:
- a segment SHALL follow the straight line between its stations, so bend points (SIM-021) are ignored, and its length SHALL be the slope length √(straight distance² + height difference²), the height difference coming from station elevations (SIM-004, or the elevation grid where it is loaded);
- it SHALL have no grade limit, tunnels, viaducts or terrain cost (SIM-005, SIM-006 and the elevation track model), and its existing-corridor share SHALL be 0 (SIM-003);
- its speed SHALL be its top speed on every segment (SIM-007);
- it SHALL NOT be an urban mode: it adds no local riders (SIM-013), and its pairs under 15 km still count under SIM-011, since a mountain line's trips are short by nature;
- it SHALL be scored, drawn and shared like any other mode, and an imported proposal (SHR-003) SHALL keep it.

Every number in the table is a placeholder until it is calibrated against Swiss projects such as the Stoos funicular and urban gondolas; the 30 km/h sits between a gondola's usual 6 m/s and a fast funicular's 10 to 12 m/s.

Acceptance:
- A 1 km cable line that climbs 600 m costs 30 × √(1² + 0.6²) ≈ $35M plus two stations, with no tunnel, and takes √(1.36) / 30 × 60 + 0.5 + 1 ≈ 3.8 minutes.
- The same line drawn as regional rail needs a tunnel; as `cable` it needs none.
- A proposal with a `cable` line survives export and import.
