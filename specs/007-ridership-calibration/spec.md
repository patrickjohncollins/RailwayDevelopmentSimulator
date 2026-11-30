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

The car occupancy of 1.5 people per vehicle, the day types and their day counts, the built-in seasonal profiles and Colorado's profile assignments, and the ±40% validation band are **placeholders**. The band follows the order of the roughly 40% RMSE guideline CDOT's statewide travel model was validated against, but it has not been agreed for this project.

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
Status: Implemented · Verification: test

A seasonal profile SHALL give a demand factor for each CAL-004 day type. The engine SHALL scale a profile's factors so that their average, weighted by each day type's days per year, is 1. A place MAY name a profile (`prof`); the region's own profiles SHALL override built-in ones with the same id, and a place with no profile or an unknown one SHALL use a flat profile of 1.

The engine SHALL provide built-in profiles `flat`, `commute`, `resort` and `intercity`. Their factors are **placeholders**. A region's data build replaces them with profiles fitted from continuous road counters where CAL-008 can run. The placeholders are:

| Profile | Winter weekend | Winter weekday | Summer weekend | Summer weekday | Spring and autumn |
| --- | --- | --- | --- | --- | --- |
| flat | 1 | 1 | 1 | 1 | 1 |
| commute | 0.75 | 1.05 | 0.8 | 1 | 1.05 |
| resort | 2.2 | 1.3 | 1.5 | 1 | 0.5 |
| intercity | 0.9 | 0.85 | 1.3 | 1.15 | 1 |

A region's curated file MAY assign profiles by town name (`profiles`), which the data build SHALL copy to each place.

Acceptance:
- Every built-in profile's day-weighted average factor is 1 after scaling.
- The resort profile is higher on a winter weekend than in spring and autumn.
- A place with no profile gets a factor of 1 on every day type.

### CAL-004 Representative day types
Status: Implemented · Verification: test

When the `seasons` option is on, the engine SHALL compute ridership for these day types, with placeholder day counts that sum to SIM-014's 340 operating days:

| Day type | Days per year | Ski traffic |
| --- | --- | --- |
| Winter weekend | 34 | yes |
| Winter weekday | 85 | no |
| Summer weekend | 26 | no |
| Summer weekday | 65 | no |
| Spring and autumn | 130 | no |

On each day type, a station pair's one-way trips SHALL be the SIM-011 trips × √(f_a × f_b), where f is each station's CAL-003 factor: blended from the places it serves under SIM-034, or, with catchments set to `each`, its town's factor (1 for a free stop), and the SIM-010 ski traffic car-time penalty SHALL apply on day types marked for ski traffic in place of the ski option. The SIM-011 cut-off of 1 trip SHALL apply per day type. SIM-013 tram local riders SHALL be the same on every day type.

Daily figures (line riders, total riders, revenue, car km) SHALL be the day-weighted average over the day types, so annual figures (× 340) are the sum over day types of daily figures × days of that type. The result SHALL list riders per day type and the busiest day type. When the option is off, the engine SHALL behave exactly as SIM-010 to SIM-015 describe, with one 340-day average day.

Acceptance:
- With all profiles flat and ski traffic on no day type, annual riders equal the result with the option off.
- A line to a resort town carries more riders on a winter weekend than in spring and autumn.
- With the option off, results are identical to before (the golden fixture still passes).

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

### CAL-008 Seasonal profiles fitted from continuous counters
Status: Implemented · Verification: test

For a US region, the data build SHALL fit seasonal profiles from one year of FHWA TMAS continuous count station volumes for the region's state (Colorado: state 08, 2025, the twelve monthly files). FHWA's site refuses downloads from the build servers, so the monthly files are downloaded by hand and attached to a release of this repository tagged `tmas-YEAR` (such as `tmas-2025`), and the data build reads them from there. A script outside the engine (`data/scripts/fit-profiles.mjs`) SHALL:
- read hourly volume records in the pipe-delimited format with a header (2020 onward), matching columns by name, or in the fixed-width 2001 Traffic Monitoring Guide layout, and drop records with a missing hour;
- add up each counter's 24 hours over all directions and lanes into daily totals, and assign each date a CAL-004 day type: winter is December to March, summer is June to August, weekends are Saturday and Sunday, and every other day is spring and autumn;
- keep a counter only if it has at least 8 valid days of every day type (placeholder), and compute its factor per day type as the mean daily total of that type divided by the day-weighted annual average;
- sort counters into profiles by their factors: `resort` when the winter weekend factor is at least 1.2, otherwise `commute` when the day-weighted weekday average is at least 1.1 times the weekend average, otherwise `intercity` (thresholds are placeholders);
- for each profile with at least 3 counters (placeholder), take the median factor per day type and record the interquartile range as its spread.

The region file SHALL carry the fitted profiles (`profiles`), which override the built-in ones (CAL-003), and their source, year and counter count (`profileSource`). A damaged monthly zip SHALL be repaired where the state's file can still be recovered from it, with a warning. A month whose file is missing or unrecoverable SHALL be skipped with a warning naming it; the minimum days per day type still decide which counters count. If the release is missing, or the fit fails, the data build SHALL carry on with the built-in placeholder profiles. The web app SHALL say whether seasonal profiles are fitted or placeholders. Which town uses which profile stays a curated placeholder.

Acceptance:
- Given synthetic counters generated from known factors, the fit recovers each factor within 0.001.
- A counter missing a whole season is left out, and a class with fewer than 3 counters keeps the built-in profile.
- A region file with fitted profiles changes the factors the engine uses for those profile ids.

### CAL-009 Seasonal profiles for each state of a region
Status: Implemented · Verification: test

For a region of several US states (DATA-017), the data build SHALL fit CAL-008 seasonal profiles from each state's own TMAS counters, and a place SHALL take the profile of the state it lies in. A place's state is that of the nearest Census place (DATA-013), whose id begins with the state's FIPS code. Each state's fitted profiles are stored in the region file as `<profile id>.<state FIPS>`, such as `commute.56`. A state whose fit fails, or that has too few counters for a profile, SHALL leave its places on the built-in placeholder profile, with a warning. A region of one state keeps CAL-008's plain profile ids. Visitor multipliers (CAL-005) for the new states' resort and park towns are curated placeholders like Colorado's. Decision 0053.

## Open questions

- How should through traffic on a road count (trips passing between places outside the corridor) be removed? Commute flows (LODES) cover only work trips.
- Where should car occupancy come from: a national travel survey per country, or a single cited default?
- Should CAL-008 fit by month as well as by day type, and should holidays (Christmas, Thanksgiving) count as weekends?
- Which agency data, such as Bustang route ridership, can CDOT provide, and under what terms?
- Outside the US, which road counter and flow datasets are open (Great Britain's ORR station usage, Eurostat, Japan's MLIT flow surveys), and which seasonal profile applies where no counters exist?
