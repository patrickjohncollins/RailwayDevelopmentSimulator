# 006 Existing services from GTFS

Status: Draft
Owner: Patrick
Related: constitution principles 3, 4, 5, 7 and 8; specs 001 (SIM-008, SIM-009, SIM-017), 003 (SHR-001), 004 (DATA-002, DATA-003, DATA-008), 005 (WEB-010)

## Purpose

OpenStreetMap tells us where track and stations are, but not what runs on them. Agencies publish their timetables as GTFS. This spec turns today's timetabled rail service into an "existing service" baseline, matched to OSM stations, so the simulator starts from what already runs (principle 3) and every proposal is scored as a change on top of it. It also lets a user export a proposal as GTFS for use in other planning tools.

## Scope

In scope:
- rail services (tram, light rail, metro, regional, intercity, high speed) from GTFS Schedule feeds listed per region;
- matching GTFS stations to OSM stations;
- a derived services file published with the region data;
- using existing services in routing and the scorecard;
- a run-time calibration report;
- exporting a proposal's own lines as GTFS.

Out of scope:
- bus and coach services, except as a comparison (an open question below);
- GTFS-Realtime (SVC-013 keeps it as a placeholder);
- ridership, which GTFS does not contain;
- snapping GTFS shapes to OSM track.

## Parameter status

The 300 m matching radius, the 160 km/h high speed threshold and the 500 KB size limit are **placeholders**, not calibrated against any source.

## Requirements

### SVC-001 Feed list per region
Status: Draft · Verification: test

A region's curated file (`data/curated/<region>.json`) SHALL be able to list GTFS feeds, each with an `id`, a download `url`, an optional Mobility Database id `mdbId`, a `terms` URL and a `publishDerived` flag. The build SHALL skip a feed whose `publishDerived` is not `true`.

### SVC-002 Rail filter
Status: Draft · Verification: test

The build SHALL keep only routes whose `route_type` is 0, 1, 2 or 12, or an extended type from 100 to 117 or 400 to 405 or 900 to 906, with their trips, stop times and stops.

### SVC-003 Representative day
Status: Draft · Verification: test

The build SHALL derive services from one representative weekday: the first Tuesday on or after the build date that the feed's `calendar.txt` and `calendar_dates.txt` both treat as a normal service day. When no Tuesday in the next 28 days qualifies, it SHALL use the weekday with the most trips in that window. The chosen date SHALL be recorded in the output.

### SVC-004 Station matching
Status: Draft · Verification: test

GTFS stops SHALL be grouped by `parent_station` where one is given. Each group SHALL be matched to an OSM station or stop (DATA-002) within 300 m whose type fits the route (`tram_stop` or `stop_position` for `route_type` 0, `station` or `halt` otherwise), preferring an exact match of normalised names (lower case, accents and punctuation removed, words "station" and "stop" dropped), otherwise the nearest. Each match SHALL record the OSM id, the distance in metres and the method (`name` or `nearest`). An unmatched group SHALL keep its GTFS position and be listed in a match report.

Acceptance:
- A GTFS station 40 m from an OSM station with the same name matches it by `name`.
- A GTFS station 500 m from every OSM station is unmatched and appears in the report.

### SVC-005 Line derivation
Status: Draft · Verification: test

For each route and direction on the representative day, the build SHALL produce one existing-service line in the proposal line format (SHR-001):
- stations: the most frequent stop sequence (ties broken by the earliest first departure);
- mode: `tram` for `route_type` 0, 900 to 906; `hsr` for extended type 101, or when the line's average scheduled speed between first and last station exceeds 160 km/h; otherwise `reg`;
- headway: 60 / the number of trips departing the first station in the busiest clock hour, rounded to the nearest whole minute and clamped as in SHR-003;
- hours: last departure minus first departure from the first station, rounded up to a whole hour;
- segment times: the median scheduled time in minutes between each pair of consecutive stations, over the trips that use that sequence.

### SVC-006 Services file
Status: Draft · Verification: test

The build SHALL write `services-<region>.json` with the derived lines, their segment times, the source feed id, the representative date and the feed's download date. It SHALL be under 500 KB gzipped, and the build SHALL warn when it is not.

### SVC-007 Licence handling
Status: Draft · Verification: review

Raw GTFS feeds SHALL NOT be committed to git or published as release assets. Only the derived services file and the match report SHALL be published, stored apart from OSM-derived data and from user proposals (principle 8). Every feed SHALL be listed under DATA-008 with its source URL, terms, attribution text and download date, and the release's `SOURCES.md` SHALL include it.

Derived data SHALL NOT be labelled with the project's own licences (CC BY 4.0, CC BY-SA 4.0 or ODbL). Each line in the services file SHALL name its source feed, and the file, the release's `SOURCES.md` and the map's attribution SHALL say the data is derived from that agency's data under that agency's terms, for example:
- "Derived from RTD data under RTD's licence agreement" (RTD rail and Bustang);
- "Derived from Amtrak data under Amtrak's terms of use" (Amtrak), linking to the source of those terms.

When an agency objects or its terms stop allowing redistribution, that feed's `publishDerived` flag SHALL be set to `false` (SVC-001), and the next build SHALL leave its lines out.

### SVC-008 Existing lines in the engine
Status: Draft · Verification: test

The engine SHALL accept existing-service lines as part of its input. An existing line SHALL carry no capital cost for track, stations or the fleet that its current timetable needs. When a proposal runs it more often or for longer, only the extra fleet SHALL add capital cost. The current timetable's operating cost SHALL count as part of the baseline (SVC-009). Routing (SIM-009) SHALL use an existing line's scheduled segment times in place of SIM-007 estimates.

Acceptance:
- An existing line left unchanged adds zero capital cost.
- Halving an existing line's headway adds capital cost only for the extra trains, and adds operating cost only for the extra train-km against the baseline.

### SVC-009 Change against the baseline
Status: Draft · Verification: test

When existing services are on, the scorecard SHALL report each figure (SIM-015) both for the whole network and as the change against the baseline of existing services alone: extra daily riders, extra capital cost, extra operating cost and revenue, extra CO2 avoided.

### SVC-010 Existing services on the map
Status: Draft · Verification: manual

The map SHALL be able to draw existing services, styled by mode, with each line's name, agency and headway on click, and the agency named as the data source. Existing services SHALL be toggled on and off with one control.

### SVC-011 Run-time calibration report
Status: Draft · Verification: test

The build SHALL write a report comparing, for every matched consecutive station pair, the scheduled segment time with the SIM-007 estimate for the same stations and mode, with the difference in minutes and percent, as an input to SIM-017.

### SVC-012 Export a proposal as GTFS
Status: Draft · Verification: test

A user SHALL be able to download a proposal's own lines (not existing-service lines) as a GTFS zip with `agency.txt`, `feed_info.txt`, `stops.txt`, `routes.txt`, `trips.txt`, `stop_times.txt`, `frequencies.txt` and `calendar.txt`. Times SHALL come from SIM-007, frequencies from each line's headway and hours, and `feed_info.txt` SHALL say the feed is a hypothetical proposal under CC BY-SA 4.0. The same proposal SHALL always give byte-identical files (principle 6). The zip writer SHALL live in the app, not the engine, so the engine keeps no runtime dependencies (WEB-009).

### SVC-013 GTFS-Realtime
Status: Draft · Verification: review

GTFS-Realtime (trip updates, vehicle positions, alerts) is out of scope for now. A future change MAY use archived trip updates to estimate reliability, or show live trains, if a server or proxy exists (spec 003, phase 2).

## Open questions

- Decided 2026-11-28: RTD and Amtrak derived data are both published, each labelled with its own agency's terms (SVC-007). RTD's grant covers redistribution. Amtrak's 2026 FOIA reply says "no restrictions currently", but ties commercial use to an "intent to benefit Amtrak", so its terms may need revisiting.
- Should Bustang and other intercity coaches appear as a comparison for rail proposals, even though they are not rail?
- One representative weekday hides seasonal service such as ski trains. See spec 001's open question on seasonal demand.
- Should existing services be on by default? They lower the ridership of new lines that duplicate them, which is honest but changes sample scores and test fixtures.
- WEB-010 would need amending to include the services file in the data build.
