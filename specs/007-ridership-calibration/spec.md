# 007 Ridership calibration with observed travel data

Status: Draft
Owner: Patrick
Related: constitution principles 1, 5, 6 and 8; specs 001 (SIM-010 to SIM-014, SIM-017, SIM-018), 004 (data pipeline), 006 (SVC-008 existing services)

## Purpose

The ridership model in spec 001 uses placeholder coefficients and one average day repeated 340 times a year. This spec calibrates it against observed travel: road counts, commute flows and the ridership of services that already run. It also replaces the single average day with a few representative day types, so seasonal demand (ski season, summer, weekday commuting) shows up in results. It answers spec 001's open question on seasons.

Background and source checks: the "Calibrating ridership with real travel data" research note (28 Nov 2026), summarised in `docs/calibration.md` when CAL-002 is built.

## Scope

In scope:
- observed calibration inputs per region, each with a citation, period and licence;
- an offline fit that writes a parameter file the engine reads;
- seasonal profiles per place and representative day types;
- a held-out validation set checked in tests.

Out of scope:
- paid or proprietary data (Replica, StreetLight and similar), because the results must be publishable;
- induced demand, which stays an open question in spec 001;
- real-time or hourly simulation inside the engine.

## Parameter status

The car occupancy of 1.5 people per vehicle, the day types and their day counts, and the ±40% validation band are **placeholders**. The band follows the order of the roughly 40% RMSE guideline CDOT's statewide travel model was validated against, but it has not been agreed for this project.

## Requirements

### CAL-001 Calibration inputs
Status: Draft · Verification: test

A region SHALL be able to supply observed calibration inputs in `data/curated/<region>.json` of three kinds:
- road counts: a location, a direction, and vehicles per month and day type (weekday, Saturday, Sunday) or per hour;
- place-to-place flows: an origin place, a destination place, a purpose (commute or other), and person trips per day or per year;
- service ridership: a service or station, riders, and the period they cover.

Each input SHALL carry a source URL, the period it covers, its licence, and the date it was retrieved. The build SHALL reject an input that lacks any of these.

Acceptance:
- An input without a licence fails the build with a message naming the input.

### CAL-002 Offline fit
Status: Draft · Verification: test

A script outside the engine SHALL fit, from the CAL-001 inputs of one or more regions:
- the SIM-011 trip constant (0.012), population exponent (0.75) and distance exponent (1.4), by least squares on log person trips between place pairs;
- the SIM-011 rail share ceiling (0.5) and time scale (25 minutes), from corridors with both a car volume and an observed rail or bus ridership.

Road counts SHALL be turned into person trips as vehicles × car occupancy. The script SHALL write a parameter file listing each fitted value, the inputs used and the residual error, and SHALL record the sources in `docs/calibration.md` (SIM-017). The engine SHALL only read this file (principle 6), and SHALL fall back to the spec 001 placeholders when a region has none. The fit SHALL keep the shape of the rail share curve, so faster rail never lowers ridership.

Acceptance:
- Given synthetic inputs generated from known coefficients, the fit recovers each coefficient within 5%.
- Running the fit twice on the same inputs gives byte-identical parameter files.

### CAL-003 Seasonal profiles
Status: Draft · Verification: test

Each place SHALL have a seasonal profile: a demand factor per month and per day type, where the average over the year's days is 1. The engine SHALL provide built-in profiles for commute, mountain resort and intercity places, fitted from continuous road counters (for example FHWA TMAS stations and the I-70 Eisenhower Tunnel counts) and labelled with their sources. A region MAY assign a profile per place or supply its own. A place with no profile SHALL use a flat profile of 1.

Acceptance:
- A flat profile gives the same annual riders as spec 001 does today.
- The mountain resort profile has a higher factor on a January Saturday than on a May weekday.

### CAL-004 Representative day types
Status: Draft · Verification: test

The engine SHALL compute ridership for a fixed list of day types, initially winter weekend, winter weekday, summer weekend, summer weekday and shoulder weekday, each with a number of days per year. Each place pair's demand on a day type SHALL be the SIM-011 demand × the product of the two places' factors for that day type, each raised to the power 0.5. Annual riders SHALL be the sum over day types of daily riders × days of that type, replacing SIM-014's 340 identical days. The winter weekend day type SHALL apply the SIM-010 ski traffic car-time penalty in place of the ski traffic option. The scorecard SHALL also show riders on the busiest day type, so peak demand is visible.

Acceptance:
- With all profiles flat and the day counts summing to 340, annual riders equal today's result.
- A line to a resort town carries more riders on the winter weekend day type than on the shoulder weekday.

### CAL-005 Visitor multipliers from observed data
Status: Draft · Verification: review

A resort town's visitor multiplier (SIM-012) SHOULD be set so that the calibrated model reproduces its observed peak-season road count, and SHOULD be cross-checked against at least one other source such as monthly air passengers, ski visits or lodging figures. The multiplier and its sources SHALL be listed in `docs/calibration.md`.

### CAL-006 Validation corridors
Status: Draft · Verification: test

Each calibrated region SHALL have a validation set of observed figures that the fit does not use. A test SHALL run the engine on the existing services (SVC-008) and fail when a modelled figure differs from the observed one by more than the region's band (placeholder ±40%). Colorado's initial set:
- Winter Park Express ski train: 43,919 riders, December 2024 to March 2025, 5 days a week (CDOT, May 2025);
- California Zephyr ons and offs, FY2025: Denver 151,915, Glenwood Springs 42,841, Fraser–Winter Park 12,525, Granby 3,682 (Amtrak Colorado fact sheet);
- RTD light rail: 85,100 weekday boardings in 2015 (CDOT Front Range model validation report, 2020).

A forecast from another model (for example Front Range Passenger Rail's 2045 forecast) MAY be listed as a reasonableness check, but SHALL NOT fail the test.

### CAL-007 Open sources only
Status: Draft · Verification: review

Calibration inputs SHALL be data that the project can redistribute or that the build can fetch under its licence, and the parameter file SHALL be published under CC BY 4.0 (principle 8). Sources that forbid publishing derived figures SHALL NOT be used.

## Open questions

- How should through traffic on a road count (trips passing between places outside the corridor) be removed? Commute flows (LODES) cover only work trips.
- Where should car occupancy come from: a national travel survey per country, or a single cited default?
- Which agency data, such as Bustang route ridership, can CDOT provide, and under what terms?
- Outside the US, which road counter and flow datasets are open (Great Britain's ORR station usage, Eurostat, Japan's MLIT flow surveys), and which seasonal profile applies where no counters exist?
