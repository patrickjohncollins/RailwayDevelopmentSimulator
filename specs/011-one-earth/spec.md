# 011 One Earth

Status: Draft
Owner: Patrick
Related: decision 0069 (this spec); decisions 0032 (global data architecture) and 0060 (global hosting), which it replaces for data; decision 0062 (several regions), whose picker it retires; specs 001, 004, 005, 006 and 007

## Purpose

Patrick, 5 December 2026: "i dont want a region picker. i want to see the whole world", "there are no regions. there is only the planet earth", "there must be no data borders", and "i want a start-from-blank-slate approach. i want one region, this is the earth."

The simulator today is built region by region: per-region manifests, per-state OpenStreetMap extracts, US Census and Swiss BFS populations, hand-curated files per state, one release per region and a picker to choose between them. This spec starts again from a blank slate. One pipeline builds one dataset for the whole Earth from planet-wide sources and publishes it as tiles, and one app shows and scores it. Region does not exist as a concept in the code, data, URLs or interface.

Today's Colorado and Switzerland data and code are kept only as test fixtures and as references for calibration (WLD-012).

## Scope

In scope:
- one map of the Earth, with no regions in the interface, URLs or proposals (WLD-001);
- one build from planet-wide sources: railways from OpenStreetMap, population from a global grid, elevation from Mapterhorn, and timetables wherever open feeds exist (WLD-002 to WLD-007);
- one data format of uniform tiles (WLD-003);
- scoring anywhere on Earth with no seams (WLD-008 to WLD-011);
- calibration that generalises beyond one country, and says how sure it is (WLD-012);
- money by country (WLD-013), cost and size limits (WLD-014), and what is reused and what is retired (WLD-015);
- a staged path to a first useful release (see Stages).

Out of scope:
- construction and operating costs per country: one set of placeholder costs is used everywhere, as today;
- freight, and timetables from sources that are not open.

## Stages

Each stage is a release someone can use. Stage A2 comes before B because riders belong to services, so stage B's demand and calibration are built on services rather than on lines. Effort is Claude's working time; Patrick's review comes on top.

| Stage | What a user gets | Main work | Effort |
| --- | --- | --- | --- |
| A. Rails and terrain | The whole Earth's railways on one map. Draw a line anywhere and get its route, grades, tunnels, run time and construction cost. No ridership yet | Planet railway build on GitHub Actions (WLD-002), tiles (WLD-003), elevation read from Mapterhorn (WLD-005), the app without regions (WLD-001) | 2 to 3 weeks |
| A2. Railways and services | Railways and services drawn and costed apart: build track once, run several services over it and over existing railways, and see construction, maintenance, trains and crews separately (spec 012, Patrick, 6 December 2026) | Engine split, route finding over the railway network, proposal format with old links still opening, two drawing tools | 2 to 3 weeks |
| B. People | Ridership and cost per trip anywhere, from a global population grid, labelled by how well calibrated the country is | Population grid (WLD-004), demand from grid zones (WLD-009), recalibration against US, Swiss and other open counts (WLD-012) | 3 to 4 weeks |
| C. Today's services | Today's timetabled rail services as the baseline wherever an open feed exists, and "No timetable data here yet" elsewhere | Global feed build (WLD-006), baselines worked out in the build (WLD-010) | 3 to 4 weeks |
| D. Continental scale | Fast scoring in dense networks such as Europe and Japan | Profiling, baselines per tile, possibly WebAssembly (decision 0032) | 2 to 3 weeks |

The current site stays live, unchanged, until stage B scores at least as well as today in Colorado and Switzerland. Then the region build, the region files and the picker are retired together.

## Requirements

### WLD-001 One Earth, no regions
Status: Draft · Verification: test

The app SHALL show one map of the Earth, zoomable from 1 (the whole Earth) to 16. It SHALL not show regions in any form: no region picker, region names, outlines or labels, and no region in a proposal, link, file name or data release name. A user MAY draw stations anywhere on Earth, across any border. Where the data has no railways, population or timetables, the map and scorecard SHALL say what is missing, such as "No timetable data here yet", and SHALL not hide the place.

Acceptance:
- No string in `apps/web/src` or `packages/engine/src` names a region, and no data file name names a place.
- A proposal with one line from Zürich to Denver can be drawn, saved, shared and reopened.

### WLD-002 Planet railways
Status: Implemented · Verification: manual

The build SHALL read every railway on Earth from OpenStreetMap's own planet file in one job, with no extract per area. That covers main lines, branches, sidings, urban rail (trams, metros, light rail), funiculars, cable cars and gondolas, with the tags that set their kind and status (DATA-009, WEB-008), and every station and stop. The planet file, about 96 GB in December 2026, does not fit a GitHub-hosted runner's 14 GB disk, so the build SHALL stream it twice from OpenStreetMap's official mirror on AWS (`osm-planet-eu-central-1`) without storing it:
- first pass: `osmium tags-filter` keeps the railway and aerial lift ways and the station nodes, without the nodes the ways refer to;
- second pass: `osmium getid` keeps exactly the nodes those ways refer to, since a planet file holds every node before any way;
- the two results are merged into one small file, and each pass's MD5 checksum SHALL match the mirror's, or the build fails.

Each railway and station SHALL keep its OpenStreetMap id. Overture Maps' rail segments were checked first (decision 0069). They come from OpenStreetMap, and reading them was quick, but they leave out stations, aerial lifts, and the `usage`, `service` and heritage tags that DATA-009 uses to tell main lines from branches, sidings and heritage lines. So they were not used.

Check by the build's summary: both checksums match, and the counts of railway ways, stations and engine tiles are in line with the previous build. The first run, on 6 December 2026 from the planet file of 30 November, took 1 h 45 min (44 and 46 min for the two passes). It kept 4.2 million ways and 0.26 million station nodes, which refer to 39 million nodes, and wrote 4.1 million railway features and 0.21 million stations for the map, 2.4 million simplified railway lines in 5,390 engine tiles, and a release of 1.1 GB.

### WLD-003 One tile format
Status: Implemented · Verification: test

The release SHALL be one set of files for the Earth:
- `rail.pmtiles`: railways and stations as vector tiles, zoom 2 to 14, for the map, in the layers `rail` and `stations` as today (WEB-005, WEB-006). Each railway SHALL first appear at the zoom its kind allows: main lines from zoom 2, lines under construction from 6, branch lines from 7, heritage and disused lines from 8, urban rail and funiculars and cable cars from 9, abandoned, razed and proposed lines, platforms and other kinds from 11, and sidings and yards from 12 (placeholders), so the file stays under GitHub's 1.9 GB limit per release file (DATA-019) and tiles zoomed out stay under tippecanoe's tile size limit without dropping pieces of main lines. A main line SHALL be drawn whole at every zoom, with no pieces dropped to fit a tile;
- `tiles.pmtiles`: the engine tiles, one PMTiles archive of gzip-compressed JSON tiles at zoom 8 of the Web Mercator tile grid, so a tile is about 156 km across at the equator and 107 km at 47°N (a placeholder). Each tile holds what the engine needs there: in stage A its railways (simplified to 50 m, as DATA-012) and its stations, and later its population cells (WLD-004) and services (WLD-006). A railway goes into every tile that one of its segments touches, split into one piece per run of consecutive segments in that tile, so a segment that crosses an edge is in both tiles. Duplicates on a tile edge are harmless, since corridor reuse takes the best railway near a point (SIM-003), and WLD-008's join removes them by id and position;
- `world.json`: the release date, the data date of every source, the tile zoom and the number of engine tiles, and, once later stages add them, countries with their currencies (WLD-013) and where each kind of data exists (WLD-001).

Acceptance:
- A railway crossing a tile edge appears in both tiles, and together its pieces hold every one of its points.
- A station lies in exactly one tile.
- A branch line is absent from the map's tiles below zoom 7, and a main line is present from zoom 2.

Every id SHALL be unique on Earth: an OpenStreetMap type and id where one exists (`w123456`), and otherwise the source and its id (`ghsl-<cell>`, `gtfs-<feed>-<trip>`).

### WLD-004 Population from a global grid
Status: Draft · Verification: test

Population SHALL come from one global grid for the whole Earth: the Joint Research Centre's GHS-POP at 30 arc-seconds (about 1 km; about 650 MB for one epoch), using the latest epoch that is an estimate rather than a projection, credited as its licence requires. Each tile SHALL hold its cells that have more than 0 people. Settlements SHALL come from GHSL's settlement model (urban centres and clusters), named from OpenStreetMap places. They supply town names and labels, and the population mass of SIM-011. Census and BFS counts SHALL no longer be inputs, only calibration references (WLD-012).

### WLD-005 Elevation from Mapterhorn
Status: Draft · Verification: test

The engine SHALL read ground elevation for grades, tunnels and viaducts (SIM-022) from Mapterhorn's terrain tiles (WEB-018) at zoom 12, about 38 m per pixel at the equator. The app SHALL fetch the tiles a line passes through, and the scoring worker SHALL decode them. No elevation grid SHALL be stored in the release. A proposal's figures SHALL record the Mapterhorn data date they used. Where Mapterhorn cannot be reached, the scorecard SHALL say that grades are unavailable, rather than guess.

### WLD-006 Timetables wherever open
Status: Draft · Verification: manual

Today's services (SVC-008) SHALL come from every open GTFS feed in the Mobility Database catalogue that has rail, tram, metro, funicular or aerial lift routes. They SHALL be read in one build, one feed at a time, so no two feeds have to fit in memory together. Bus routes stay out, as today (decision 0054). A service that runs through the areas of several feeds SHALL be kept once, matched by its stops and times. `world.json` SHALL say where timetables exist. Check by listing the countries covered after the first build.

### WLD-007 One build
Status: Draft · Verification: manual

One workflow SHALL build the whole release from the sources above, with no input per area, and publish it once. Jobs MAY run in parallel, by tile or by feed, for speed. That only splits the work, and SHALL produce the same files as one job would. Check by building twice and comparing the files.

### WLD-008 Scoring with no seams
Status: Draft · Verification: test

A proposal's scoring area SHALL be set by distance alone, never by tiles:
- The engine SHALL export `reachKm()`, worked out from its own constants for catchments, commuting and elevation. It is the farthest distance at which any datum can change a figure for a station.
- The scoring area SHALL hold every population cell within `reachKm()` of a station of the proposal.
- It SHALL also hold every service with a stop within 150 km (a placeholder) of one of those stations, taken whole, with its own stations' cells.

The app SHALL load every tile the area touches, join them into one engine input in id order (SIM-016), and pass the engine only the scoring area. No engine rule SHALL fall back to reading "the whole region".

Acceptance:
- A proposal scored with only its scoring area loaded gives exactly the same result as with every tile around it loaded.
- Shifting the tile grid by half a tile in a test build changes no result.

### WLD-009 Demand from grid zones
Status: Draft · Verification: test

SIM-011's gravity demand SHALL use settlements (WLD-004) as origins and destinations. Each station's catchment (SIM-034) SHALL share out the population cells near it by access time. Where cells give the real spread of a town's people, SIM-012's urban kernel, which spreads them around the town's centre, is no longer needed. Visitor multipliers, commuting into job centres, parking times and seasonal profiles come from curated files per state today. They SHALL come instead from global rules or global open data, with an override file keyed by OpenStreetMap id. Each rule SHALL say whether it is a placeholder.

### WLD-010 Baselines in the build
Status: Draft · Verification: test

The build SHALL score today's services in each tile, so the map can show today's riders without scoring in the browser. A proposal SHALL still be scored in the browser against the baseline of its own scoring area (WLD-008), so results stay exact.

### WLD-011 Scoring time
Status: Draft · Verification: test

A proposal of up to 3 lines in the densest scoring area of the release SHALL score in under 10 s on a mid-range laptop (a placeholder). That time includes fetching its tiles on a fast connection.

### WLD-012 Calibration that generalises
Status: Draft · Verification: test

Demand parameters (CAL-002) SHALL be fitted once for the Earth, with a factor per country for car ownership taken from open data (World Bank or OECD). The fit SHALL use every open ridership source for stations or lines that the project gathers, starting with the US (Amtrak, NTD), Switzerland (SBB station counts) and Great Britain (ORR station usage). Today's Colorado and Swiss figures SHALL become validation fixtures (CAL-006), and the new model must match them within their bands before the region build is retired. The scorecard SHALL label a country "calibrated" when it has validation figures within band, and "estimated" otherwise.

### WLD-013 Money by country
Status: Draft · Verification: test

Each country SHALL show money in its own currency (WEB-030), at a dated placeholder rate. Each line SHALL show the currency of the country that holds most of its stations. A proposal whose lines all use one currency SHALL show its totals in that currency. Otherwise its totals SHALL be in US dollars, labelled "Mixed currencies, shown in US dollars". The engine keeps computing in US dollars.

### WLD-014 Cost and size
Status: Draft · Verification: test

A release SHALL be under 4 GB in total (DATA-019), so it and the one before it fit in R2's 10 GB free tier. The base map and terrain stay with Protomaps and Mapterhorn (decisions 0067 and 0068), so they take no space. The build runs on GitHub-hosted runners, free for a public repository, and SHALL finish within their 6-hour job limit. It SHALL fail before publishing if a limit is broken.

### WLD-015 Reuse and retirement
Status: Draft · Verification: review

Kept:
- the engine's geometry, costs, run times and routing (SIM-001 to SIM-010, SIM-021, SIM-022, SIM-033, SIM-041 to SIM-043), and the mode parameters;
- the proposal format with coordinates (decision 0035), and sharing;
- scoring in a worker (WEB-031) and money (WEB-030);
- the knowledge base and the decision log;
- the hosted base map and terrain.

Retired when stage B replaces them:
- region manifests and per-area builds (DATA-017, DATA-018);
- the US Census and Swiss BFS loaders, and the curated files per state;
- the region picker and per-region folders (WEB-029);
- the stored base map, terrain and elevation files (DATA-004, DATA-006, DATA-015);
- the urban kernel (SIM-012, SIM-020), where cells replace it.

`packages/engine/src/regions/colorado.ts` and the Colorado and Swiss releases remain only as test fixtures.

### WLD-016 The Earth at the site's home page
Status: Accepted · Verification: test

The One Earth app SHALL be the site's home page, `railsimulator.pages.dev` (`index.html`), as Patrick asked on 6 December 2026. Until stage B brings riders to the whole Earth, the region site SHALL stay, unchanged, at `/regions` (`regions.html`), built with the home page, so the ridership figures that stage B must match (WLD-012) stay visible. Nothing on the home page SHALL link to it, and an older link that names a region (`?region=<id>`) SHALL open it, keeping the rest of the address. The home page SHALL set itself apart before the app loads, then read the world release (WLD-003) from `data/world/`, which the data route SHALL serve from the R2 prefix named under `world` in `apps/web/data-release.json`. Pruning (WEB-027) SHALL keep that prefix. The home page SHALL:
- open on the whole Earth, zoomable out to zoom 1, with no region picker or region name, and with "Railway Development Simulator" alone as its title (WLD-001);
- show the base map's own place names (countries, regions, cities, towns and villages) as text without symbols, since it has no towns of its own until stage B;
- open a proposal that has stations, from a shared link or from the browser's storage, fitted to its stations and bends with a margin of a tenth of their extent, at zoom 12 at most, instead of on the whole Earth;
- load the engine tiles within 5 km of every line's path (SIM-041's widest corridor distance, plus a margin), so corridor reuse and following railways work anywhere (WLD-008);
- load Mapterhorn tiles at zoom 8 along every line, and at zoom 12 up to 200 tiles (a placeholder, about 100 MB), and read grades from the most detailed tile it holds (WLD-005);
- use, until the build works out local relief, a terrain index of 0 below 500 m rising to 1 at 3,000 m (a placeholder for SIM-006);
- say that riders, and so cost per trip and grades, come in stage B.

The world release SHALL be published and served before this page replaces the region site at the home page, so the home page never shows the site without its data.

Acceptance:
- A line drawn across a slope of hosted terrain gets its climb and tunnels from that terrain.
- The data route serves `data/world/tiles.pmtiles` from the world prefix.
- `index.html` is the Earth, and `regions.html` the region site.
- A shared link to a line from Zürich to Chur opens on that line, not on the whole Earth.

### WLD-017 Today's services on the Earth until the global build
Status: Implemented · Verification: test

Until the global timetable build (WLD-006) replaces it, the home page SHALL show the timetabled rail services already derived for the published releases (SVC-005), joined into one set for the Earth by `data/scripts/world-services.mjs` and served with the site from `apps/web/public/services/`:
- `services.json`: every line but bus routes (as WLD-006), its feed with label and terms (SVC-007), and hand-entered lines running today (SVC-021), with matched stations by id only (SVC-017);
- `stations.json`: the names and positions of those stations, from OpenStreetMap under the ODbL, kept apart from the timetables. A line with a station that has none SHALL be left out.

They SHALL be drawn, clicked and credited as in SVC-010 and SVC-007, on by default. The control SHALL name the feeds they come from, say that some lines stop at the edge of the area built so far, and say there is no timetable data yet everywhere else (WLD-001). On a phone the map's attribution SHALL start collapsed behind its button while services are drawn, so the list of agencies does not cover the map. They SHALL NOT enter a proposal's results until stage B, since the Earth has no riders yet, and the page SHALL say so. The OpenStreetMap railways SHALL keep their full strength on the Earth (UI-018), since most of it has no services drawn. On any page, when no services are loaded, the control SHALL be unticked and disabled, with a note, never ticked and disabled.

Acceptance:
- `services.json` holds no bus line and no name or position of a matched station, and every line in it is drawn.
- With either file missing, the app runs with no services.

## Open questions

- The tile zoom of WLD-003, and the 150 km baseline radius of WLD-008.
- How far Mapterhorn can be relied on during scoring (WLD-005). The fallback is a coarse elevation grid stored in the tiles.
- Which ridership sources to add for calibration beyond the US, Switzerland and Great Britain.
