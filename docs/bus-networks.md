# Bus networks: an investigation

Date: 30 November 2026. Status: investigation only, nothing built. The choices it raises are in [decision 0054](decisions/0054-bus-networks.md).

## Why it matters

The model has rail, trams and bus rapid transit (decision 0043), but no ordinary buses. Two things go wrong without them:

- **Proposals are scored against too little.** Decision 0050 notes that RFTA's VelociRFTA buses already run on CO 82 and are not in the baseline, so the Roaring Fork BRT is scored against cars alone. The Colfax tram had the same problem until East Colfax BRT joined the baseline (decision 0044). Buses carry most transit trips in Colorado: RTD's 2024 National Transit Database profile gives 44.0 million bus trips against 11.2 million on light rail and 8.3 million on commuter rail, out of 64.3 million in all ([FTA NTD profile, RTD 2024](https://www.transit.dot.gov/sites/fta.dot.gov/files/transit_agency_profile_doc/2024/80006.1.pdf)).
- **Feeders are missing.** A rail station's catchment is a 30 km/h straight-line access time (SIM-034) for everyone. Real riders reach stations by bus, and networks where modes feed one another should score better (constitution, principle 2).

When raising the Roaring Fork BRT's riders after [decision 0050](decisions/0050-glenwood-springs-and-aspen.md), Patrick chose to fix resort demand first and add RFTA to the baseline later (29 November 2026). This investigation is that later step, and the wider question behind it.

## What data exists

| Source | What it gives | Size and terms |
| --- | --- | --- |
| [Colorado GTFS index](https://colorado-gtfs.trilliumtransit.com), kept by Trillium for CDOT | About 45 static GTFS feeds and about 58 GTFS-Flex feeds: RTD, Bustang, Bustang Outrider, RFTA, Summit Stage, Transfort, Mountain Metro, Vail, Steamboat, Durango, Pueblo, Greeley-Evans, Winter Park and county services. One zip per agency, no merged statewide feed | The licence column reads "None" on every row read; the terms say data "may be available through a license agreement or without" and is "provided as-is". Counts are a hand tally |
| RTD GTFS (already used, rail only) | All RTD bus routes are already in the feed the build downloads; SVC-002 filters them out | RTD's licence agreement, as for rail (SVC-007) |
| Bustang | Its own feed, `bustang-co-us.zip` on RTD's file server, plus Outrider on Trillium's | Terms not checked yet |
| RFTA ([Mobility Database mdb-2278](https://mobilitydatabase.org/feeds/gtfs/mdb-2278)) | 19 bus routes, including VelociRFTA; producer URL `rfta.com/RFTAGTFSExport.zip`; current feed covers 23 November 2026 to April 2027, so it has the winter timetable | 4.1 MB zipped, 31.7 MB unzipped. No licence stated |
| OpenStreetMap `route=bus` relations | Route geometry and stop positions, sometimes an `interval` tag. No timetables | ODbL, so anything derived from it stays apart from the GTFS-derived services file (SVC-017) |
| National Transit Database | Annual trips per agency and mode, for calibration. Route-level counts are not in it | Public domain |

Not checked: route-level ridership for RTD or RFTA. RFTA's 2024 Year in Review gives about 5 million riders a year systemwide but no figure per route (Colorado rail connections thread, 29 November 2026).

## How buses could enter the model

Three uses, in rising order of cost:

1. **Intercity and corridor buses as baseline lines.** Bustang, Outrider, VelociRFTA, Summit Stage's county routes and similar fit the existing-service line format (SHR-001, SVC-005) unchanged: a few stops between towns, a headway and scheduled segment times. They would be a new baseline-only mode, `bus`, scored by the same rules as other existing lines (SVC-008, SVC-009). The engine cost is small: a few dozen lines and a few hundred stops. Effect: rail or BRT that duplicates a bus is scored only on what it adds. The Roaring Fork BRT's riders, and the I-70 and Front Range lines' riders where Bustang runs, would fall, and their cost per trip and grade would get worse. That is the honest result, as with Colfax.
2. **Urban buses as feeders, not as routed lines.** RTD alone has more than a hundred bus routes and thousands of stops (an estimate; not yet counted from the feed). Putting every stop into the all-pairs routing of SIM-009 would multiply its work many times over and slow drawing. Instead, the build could turn urban bus service into an access layer: for each rail, tram or BRT station, the bus-served area around it and a frequency-weighted access time, so SIM-034's catchment reaches further where good buses meet the station. This raises riders on lines that connect to the bus network, which rewards feeder planning. It needs a new requirement in SIM-034 and a placeholder access speed for buses.
3. **Buses a proposal can change.** Planners truncate or remove bus routes that a new railway duplicates and spend the savings elsewhere. Letting a proposal withdraw a baseline bus line would credit its operating cost saving to the proposal, which improves farebox recovery and cost per trip. This changes SVC-008 and the proposal format, and is the most work.

Transfers to proposed rail and BRT come for free in use 1 (shared stations, SIM-009's 5-minute change penalty) and approximately in use 2 (the access layer).

## Effect on cost per trip and grades

- Baseline buses cost nothing to a proposal, since SVC-009 subtracts the baseline. Their operating cost appears on both sides.
- Lines that duplicate buses lose riders and get a higher cost per trip; lines that buses feed gain riders. For the statewide draft, use 1 likely lowers the Roaring Fork BRT and parts of I-70 rail, and use 2 likely raises Denver light rail extensions and trams. Neither has been run.
- Use 3 is the only one that lowers a proposal's operating cost.

## Data size and hosting

- Raw feeds stay out of git and releases (SVC-007); the build downloads them each time in GitHub Actions (decision 0009). RFTA is 4 MB; RTD's full feed is the largest in the state (size not measured, since the feed host was not reachable from this workspace).
- Use 1 adds a few dozen lines to `services-colorado.json`, well under SVC-006's 500 KB gzipped limit.
- Use 2 adds one small number per station, a few KB. Drawing every bus route on the map would add more, roughly a few hundred KB of shapes gzipped for the state (an estimate). It could be its own optional file loaded when the bus layer is switched on.
- Hosting stays on Cloudflare R2's free tier (decision 0022): a few MB more per release, no egress fees. Cost: none expected.
- Licences are the real cost: each agency's terms must be checked and labelled (SVC-007), and feeds with no stated licence, such as RFTA's, need the same treatment as Amtrak's (decision 0025) or a written yes from the agency.

## Suggested order of work

1. **Use 1 for RFTA and Bustang**, with a spec change in 006 (a `bus` baseline mode, a bus filter in SVC-002 for listed routes, terms per feed) and an engine change for the mode. Check the Roaring Fork BRT against VelociRFTA's figure before and after. This finishes the work the Colorado rail connections thread deferred.
2. **The remaining intercity and resort buses** from the Trillium index, feed by feed, after checking each one's terms.
3. **Use 2, urban feeders,** starting with RTD, as a spec change to SIM-034 and a build step; show before and after for the statewide draft.
4. **Draw bus routes on the map** as an optional layer, from GTFS shapes, or from OSM where no feed exists.
5. **Use 3, editable buses,** once proposal format v2 settles (decision 0027).

Outside Colorado, the same approach works wherever a region lists feeds (SVC-001); the Mobility Database covers most of the world, and OSM bus routes fill the gaps for geometry only.
