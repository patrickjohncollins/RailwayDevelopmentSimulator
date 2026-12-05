# 006 Existing services from GTFS

Status: Implemented in part (SVC-010 and SVC-014 are built and await their manual check; SVC-011 to SVC-013 are Draft)
Owner: Patrick
Related: constitution principles 3, 4, 5, 7 and 8; specs 001 (SIM-008, SIM-009, SIM-017), 003 (SHR-001), 004 (DATA-002, DATA-003, DATA-008), 005 (WEB-010)

## Purpose

OpenStreetMap tells us where track and stations are, but not what runs on them. Agencies publish their timetables as GTFS. This spec turns today's timetabled rail service into an "existing service" baseline, matched to OSM stations, so the simulator starts from what already runs (principle 3) and every proposal is scored as a change on top of it. Lines under construction or in development are shown too, so people can see what is already coming and build on it. It also lets a user export a proposal as GTFS for use in other planning tools.

## Scope

In scope:
- rail services (tram, light rail, metro, regional, intercity, high speed) from GTFS Schedule feeds listed per region;
- listed bus and coach routes from named feeds, as baseline-only bus lines (SIM-040);
- matching GTFS stations to OSM stations;
- a derived services file published with the region data;
- using existing services in routing and the scorecard, on by default;
- lines under construction or in development, from OSM and from a curated list of projects;
- a run-time calibration report;
- exporting a proposal's own lines as GTFS.

Out of scope:
- bus and coach services, except the routes a region lists from named feeds (SVC-019, decision 0054);
- GTFS-Realtime (SVC-013 keeps it as a placeholder);
- ridership, which GTFS does not contain;
- snapping GTFS shapes to OSM track.

## Parameter status

The 300 m matching radius, the quarter share of SVC-005's stop patterns, the 160 km/h high speed threshold, the 2 km bus stop spacing and the 500 KB size limit are **placeholders**, not calibrated against any source.

## Requirements

### SVC-001 Feed list per region
Status: Implemented · Verification: test

A region's curated file (`data/curated/<region>.json`) SHALL be able to list GTFS feeds, each with an `id`, a download `url`, an optional Mobility Database id `mdbId`, a `terms` URL and an optional `publishDerived` flag. The build SHALL use every listed feed, without checking its terms first, and SHALL skip only a feed whose `publishDerived` is `false`, which marks an agency that objected (SVC-007). Decision 0061.

Acceptance:
- A listed feed with no `publishDerived` flag, or with `true`, is used.
- A feed with `publishDerived: false`, or one the curated file does not list, is skipped.

### SVC-002 Rail filter
Status: Implemented · Verification: test

The build SHALL keep only routes whose `route_type` is 0, 1, 2 or 12, or an extended type from 100 to 117 or 400 to 405 or 900 to 906, with their trips, stop times and stops.

### SVC-003 Representative day
Status: Implemented · Verification: test

The build SHALL derive services from one representative day: the first Tuesday on or after the build date, within the next 28 days, on which the feed has at least one trip, counting services from `calendar.txt` (weekday flag and date range) and the additions and removals in `calendar_dates.txt`. When no Tuesday in that window has a trip, it SHALL use the day in the window with the most trips, the earliest such day on a tie. The chosen date SHALL be recorded in the output.

### SVC-004 Station matching
Status: Implemented · Verification: test

GTFS stops SHALL be grouped by `parent_station` where one is given. Each group SHALL be matched to a named OSM station or stop in the region file (DATA-002) within 300 m, preferring an exact match of normalised names (lower case, accents and punctuation removed, the words "station" and "stop" dropped), otherwise the nearest. Each match SHALL record the OSM id, the distance in metres and the method (`name` or `nearest`). A matched station SHALL take the OSM station's id, name and position, so lines a user snaps to that station share it (SIM-009); the services file records only the id, and the app joins the name and position from the region file (SVC-017). An unmatched group SHALL keep its GTFS name and position and be listed in a match report.

Acceptance:
- A GTFS station 40 m from an OSM station with the same name matches it by `name`.
- A GTFS station 500 m from every OSM station is unmatched and appears in the report.

### SVC-005 Line derivation
Status: Implemented · Verification: test

For each route on the representative day, the build SHALL produce one existing-service line in the proposal line format (SHR-001):
- stations: among the stop sequences in direction 0 (or the only direction given) that run at least a quarter as many trips as the most frequent one, the one with the most stations, ties broken by more trips and then the earliest first departure, so a line whose trips mostly turn short keeps its outer leg (the quarter is a placeholder), keeping only the longest run of consecutive stations inside the region's bounding box. A route with fewer than two stations inside the box SHALL be left out;
- mode: `tram` for `route_type` 0 and 900 to 906; `hsr` for extended type 101, or when the average scheduled speed over the straight distance between first and last station exceeds 160 km/h; otherwise `reg`;
- trips `n`: the number of trips in that direction whose stops include the line's first and last station;
- headway: for `n` of 2 or more, the span from the first to the last departure from the first station divided by `n` − 1, rounded to a whole minute; for `n` of 1, 240 minutes. It SHALL then be clamped to 2 to 240 minutes as in SHR-003;
- hours: `n` × headway / 60, rounded to a whole hour and clamped to 1 to 24, so the engine's daily trips (SIM-008) match the timetable;
- segment times: the median, over trips in that direction that call at both stations, of the minutes between departing one station and departing the next.

The line SHALL also carry its route's `route_short_name` or `route_long_name`, its colour from `route_color` when given, the agency name and the source feed id.

### SVC-006 Services file
Status: Implemented · Verification: test

The build SHALL write `services-<region>.json` with the derived lines, their segment times, the source feed id, the representative date, the feed's download date and the curated projects (SVC-015). It SHALL be published in the same release as the other WEB-010 files and SHALL be under 500 KB gzipped; the build SHALL warn when it is not. The app SHALL keep working, without existing services or projects, when the file is missing.

### SVC-007 Licence handling
Status: Implemented · Verification: review

Raw GTFS feeds SHALL NOT be committed to git or published as release assets. Only the derived services file and the match report SHALL be published, stored apart from OSM-derived data and from user proposals (principle 8). Every feed SHALL be listed under DATA-008 with its source URL, terms, attribution text and download date, and the release's `SOURCES.md` SHALL include it.

Derived data SHALL NOT be labelled with the project's own licences (CC BY 4.0, CC BY-SA 4.0 or ODbL). Each line in the services file SHALL name its source feed, and the file, the release's `SOURCES.md` and the map's attribution SHALL say the data is derived from that agency's data under that agency's terms, for example:
- "Derived from RTD data under RTD's licence agreement" (RTD rail and Bustang);
- "Derived from Amtrak data under Amtrak's terms of use" (Amtrak), linking to the source of those terms.

The services file SHALL carry a `notice` saying the same and that the timetables are unofficial and not endorsed by any agency, and the About panel SHALL say so too, since RTD's agreement forbids giving the impression that a site is sponsored by or affiliated with RTD. The match report SHALL say that its GTFS column is under each agency's terms and its OSM column is ODbL. The release's `SOURCES.md` SHALL list the licence of each published file. While existing services are drawn, the map's attribution SHALL show each shown agency's label, linked to its terms.

When an agency objects or its terms stop allowing redistribution, that feed's `publishDerived` flag SHALL be set to `false` (SVC-001), and the next build SHALL leave its lines out.

### SVC-017 No OpenStreetMap data in the services file
Status: Implemented · Verification: test

The services file SHALL hold no names or positions taken from OpenStreetMap, so it stays a work derived from the agencies' data alone and is not an ODbL derivative database. A GTFS station matched to an OSM station (SVC-004) SHALL be written as `{ id }`, and a project stop resolved against a region place (SVC-015) SHALL be written as `{ id }`. An unmatched station keeps its GTFS name and position, and a curated stop given with a position keeps it. The app SHALL join each id with the station or place of that id in the region file of the same release. It SHALL leave out an existing line with any station it cannot find, since its segment times would no longer line up, and SHALL drop a project stop it cannot find, keeping projects with at least two stops. A file that still gives names and positions SHALL be read as it is.

Acceptance:
- A derived line's matched stations carry an `id` and no `name`, `lon` or `lat`.
- The app shows a matched station with the OSM station's name and position.
- A line whose station id is missing from the region file is left out.

### SVC-008 Existing lines in the engine
Status: Implemented · Verification: test

The engine SHALL accept existing-service lines as part of its input: a line with a `base` timetable (headway, hours and optional scheduled segment times). An existing line SHALL carry no capital cost for track or stations, and its train cost SHALL count only the trains beyond those its `base` timetable needs. Its operating cost SHALL be counted in full, as part of the baseline (SVC-009). Segment times SHALL be the scheduled times where given, in place of SIM-007 estimates, both for the line's own run time and in routing (SIM-009). Importing a proposal (SHR-003) SHALL drop any `base`, so a shared proposal cannot claim free infrastructure.

Acceptance:
- An existing line left unchanged adds zero capital cost.
- Halving an existing line's headway adds capital cost only for the extra trains.
- An imported proposal never contains a line with a `base`.

### SVC-009 Change against the baseline
Status: Implemented · Verification: test

When existing services are on, the scorecard's headline figures (grade, daily riders, capital cost, operating cost, fare revenue, farebox recovery, CO2 avoided) SHALL be the change the proposal makes: the network of existing services plus the proposal, minus existing services alone. The grade SHALL use the lifetime cost per trip of that change (SIM-015). The scorecard SHALL also show daily riders for the whole network. Scenario goals on riders and budget (MAP-009) SHALL use the change. When existing services are off, every figure SHALL be as in SIM-015.

### SVC-010 Existing services on the map
Status: Accepted · Verification: manual

Existing services SHALL be on by default: drawn on the map and included in the engine's network (SVC-008, SVC-009). One control, labelled "Include today's services", SHALL switch both off and on again. Each existing line SHALL be drawn beneath the user's lines, in its route colour or else its mode colour, thinner than proposal lines, with small station markers. Clicking it SHALL show its name, agency, headway and service hours, and say the data is derived from that agency's data under its terms (SVC-007). The About panel SHALL name each agency whose data is shown.

### SVC-011 Run-time calibration report
Status: Draft · Verification: test

The build SHALL write a report comparing, for every matched consecutive station pair, the scheduled segment time with the SIM-007 estimate for the same stations and mode, with the difference in minutes and percent, as an input to SIM-017.

### SVC-012 Export a proposal as GTFS
Status: Draft · Verification: test

A user SHALL be able to download a proposal's own lines (not existing-service lines) as a GTFS zip with `agency.txt`, `feed_info.txt`, `stops.txt`, `routes.txt`, `trips.txt`, `stop_times.txt`, `frequencies.txt` and `calendar.txt`. Times SHALL come from SIM-007, frequencies from each line's headway and hours, and `feed_info.txt` SHALL say the feed is a hypothetical proposal under CC BY-SA 4.0. The same proposal SHALL always give byte-identical files (principle 6). The zip writer SHALL live in the app, not the engine, so the engine keeps no runtime dependencies (WEB-009).

### SVC-013 GTFS-Realtime
Status: Draft · Verification: review

GTFS-Realtime (trip updates, vehicle positions, alerts) is out of scope for now. A future change MAY use archived trip updates to estimate reliability, or show live trains, if a server or proxy exists (spec 003, phase 2).

### SVC-014 Lines under construction in OSM
Status: Accepted · Verification: manual

The map SHALL draw OSM railways tagged `railway=construction` as "Under construction" at every zoom, in a style distinct from existing railways (WEB-005) and from the user's lines, and in the legend. Railways tagged `railway=proposed` SHALL NOT be drawn (decision 0056). Neither SHALL count in the engine's corridor reuse (DATA-009).

### SVC-015 Curated projects
Status: Implemented · Verification: test

A region's curated file SHALL be able to list projects that OSM does not map as lines, each with a name, a status (`existing`, `construction`, `funded` or `proposed`), a mode (any of SIM-002's, including `brt`), an ordered list of stops (place names, or a name with a position), a headway and service hours where known, an expected opening year where known, and a source URL. The build SHALL resolve place names against the region file, drop stops it cannot find, resolve a name shared by several places to the one nearest the project's unambiguous stops before and after it (so FrontRunner's Farmington is Farmington, Utah, not New Mexico), or to the largest when it has none, and copy the projects into the services file, with each resolved stop given by its place id (SVC-017). Numbers such as headways that the source does not state SHALL be flagged as placeholders.

### SVC-016 Projects on the map
Status: Implemented · Verification: manual

Curated projects under construction SHALL be shown on the map by default, as dashed lines in their mode colour with a casing that marks their status, and SHALL be listed in the legend. One control, "Show lines under construction", SHALL hide and show them with the OSM lines of SVC-014. Hand-entered existing lines (SVC-021) SHALL be drawn with today's services and follow their control (SVC-010). Funded and proposed projects SHALL NOT be drawn on the map; they stay available as Real-world proposals (SHR-005, decision 0042) and can be opened as proposals of their own (decision 0056). Clicking a project SHALL show its name, status, expected opening, stops and source link.

### SVC-018 Lines under construction in the baseline
Status: Implemented · Verification: test

A curated project under construction (SVC-015) SHALL join today's services in the baseline (SVC-009) as an existing line at its stated headway and hours, with no capital cost (SVC-008) and run times estimated by SIM-007. It SHALL still be drawn as a project (SVC-016), but SHALL NOT offer "Add to my proposal" or open as a proposal (SHR-005), since it is already built in the model (decision 0044).

### SVC-019 Bus routes from listed feeds
Status: Implemented · Verification: test

A feed in the curated file MAY set `bus: true` and MAY give `routes`, a list of route ids or short names. For such a feed the build SHALL also keep routes whose `route_type` is 3, or an extended type from 200 to 209 or 700 to 716, and, when `routes` is given, only the listed ones. Each kept bus route SHALL become a line of mode `bus` (SIM-040) by the rules of SVC-005, and the representative day (SVC-003) SHALL count the kept routes' trips. A feed without `bus: true` SHALL keep only rail routes, as before.

Acceptance:
- A feed without `bus: true` yields no bus lines.
- A feed with `bus: true` and `routes: ["BRT"]` yields a `bus` line for route BRT and none for its other bus routes.

### SVC-020 Bus stop spacing
Status: Implemented · Verification: test

So that buses do not add hundreds of stations to the engine's routing (SIM-009), a bus line SHALL keep its first and last stop and, between them, only stops at least 2 km in a straight line from the last stop kept, dropping a kept stop within 2 km of the last stop. Segment times SHALL be measured between the kept stops (SVC-005). SIM-036's 2 km links let riders reach the dropped stops' areas from the kept ones. The 2 km is a placeholder, chosen to match SIM-036.

Acceptance:
- A bus line with stops every 400 m over 10 km keeps about one stop in five, including both ends.
- Segment times between kept stops add up to the line's scheduled run time.

## Open questions

- Decided 2026-11-28: RTD and Amtrak derived data are both published, each labelled with its own agency's terms (SVC-007). RTD's grant covers redistribution. Amtrak's 2026 FOIA reply says "no restrictions currently", but ties commercial use to an "intent to benefit Amtrak", so its terms may need revisiting.
- Parked 2026-11-28 (decision 0025): Amtrak has no written licence. Patrick chose to leave its feed published for now.
- RTD's agreement, linked from its GTFS page, is titled "GTFS Realtime License Agreement" and grants rights to "use, reproduce, and redistribute" but says nothing of modifying or sublicensing, and asks for no attribution. Derived timetables are published under RTD's terms only, never relicensed (SVC-017). Written confirmation from RTD that it covers the schedule feed and derived timetables would remove the doubt.
- Decided 2026-11-30 (decision 0054): intercity and corridor buses, starting with RFTA and Bustang, join the baseline as bus lines (SVC-019). Urban buses as feeders come later.
- RFTA's and Bustang's feeds state no licence; CDOT's GTFS index says its feeds are "provided as-is" and lists no licence agreement. They are published under the same approach as Amtrak's (decision 0025), until an agency objects or gives written terms.
- One representative weekday hides seasonal service such as ski trains, and the Winter Park Express in particular. See spec 001's open question on seasonal demand.
- Decided 2026-11-28: existing services are on by default (SVC-010). They lower the ridership of new lines that duplicate them, which is the honest result.

### SVC-022 Routes left out of a feed
Status: Implemented · Verification: test

A feed in the curated file MAY give `skipRoutes`, a list of route ids or short names. The build SHALL leave those routes out, whatever their route type, for services that are not part of the region's public transit network, such as an airport people mover (the PHX Sky Train in Valley Metro's feed).

Acceptance:
- A rail route listed in `skipRoutes` yields no line.

### SVC-021 Hand-entered existing lines
Status: Implemented · Verification: test

Where no agency feed covers a line running today (SVC-001), a curated project MAY have status `existing`: a line running today, hand-entered from public information (its route, main stops and approximate headway and hours), not from the feed. It SHALL join the baseline like a line under construction (SVC-018), SHALL be labelled "Running today (hand-entered)", and SHALL NOT be offered as a proposal. Its note SHALL say it is hand-entered and that its headway and hours are approximate. Decision 0053. Since decision 0061 the UTA, Rio Metro, Valley Metro and Sun Tran feeds replace the hand-entered lines in Utah, New Mexico and Arizona; the Oklahoma City Streetcar stays hand-entered until EMBARK's feed is listed.

### SVC-023 Large feeds
Status: Implemented · Verification: test

So that a national feed such as Switzerland's (171.6 MB zipped, every operator in the country) fits on a standard build runner (16 GB of memory), the build SHALL read a feed's `trips.txt` and `stop_times.txt` line by line instead of whole. It SHALL keep only the trips of the routes it keeps (SVC-002, SVC-019) and, after choosing the representative day (SVC-003), only the stop times of the trips that run that day. Small tables (`agency.txt`, `routes.txt`, `stops.txt`, `calendar.txt`, `calendar_dates.txt`) MAY still be read whole. The lines derived SHALL be the same as from reading every table whole. Decision 0062.

Acceptance:
- On the test feed, the lines derived after streaming equal those derived from the whole feed.
- Stop times of bus routes, of trips on other days and of unknown trips are not kept.

### SVC-024 Funiculars and cable cars in feeds
Status: Implemented · Verification: test

The rail filter (SVC-002) SHALL also keep funiculars (`route_type` 7 and 1400) and passenger aerial lifts (6 and 1300 to 1303) and give them the `cable` mode (SIM-043). Chair lifts, drag lifts and other ski lifts (1304 to 1306) SHALL stay out, as decision 0013 leaves ski lifts out. Their stops SHALL be matched to OSM stations as any other (SVC-004), and the build SHALL report how many cable lines it kept.

Acceptance:
- A feed with a funicular (1400), a gondola (1300) and a chair lift (1304) gives two `cable` lines and drops the chair lift.
