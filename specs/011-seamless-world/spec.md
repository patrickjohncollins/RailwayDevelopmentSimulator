# 011 Seamless world

Status: Draft
Owner: Patrick
Related: decision 0069 (this spec), decision 0032 (global data architecture), decision 0060 (global hosting), decision 0062 (several regions), specs 001, 004 and 005

## Purpose

Patrick, 5 December 2026: "i dont want a region picker. i want to see the whole world", then "there are no regions. there is only the planet earth", then "there must be no data borders". The simulator today serves two regions, Colorado with its neighbours and Switzerland. Each is built, released, loaded and scored on its own, and the user picks one. This spec replaces that with one world: a single map, one dataset cut into a uniform grid of tiles that load as the view moves, and proposals that can go anywhere and are scored seamlessly across tile edges. "Region" becomes a word for how the data build is split into jobs, and it never reaches the user.

This is stage 1 of three (decision 0069). It ships the seamless world using the data we already have, Colorado with its neighbours and Switzerland. Stage 2 extends coverage country by country, with a global population grid where official counts are missing. Stage 3 precomputes baselines so continental areas score quickly. Stages 2 and 3 get their own specs.

## Scope

In scope:
- one world map with no region picker, region names, outlines or per-proposal region (WLD-001);
- a world data release cut into 1° tiles, assembled from today's builds, with duplicates removed and ids unique worldwide (WLD-002 to WLD-005);
- one world railway layer for the map (WLD-006);
- loading tiles as the view moves, and a note where there is no data yet (WLD-007, WLD-008);
- scoring with no seams: the result depends only on the proposal and the data, never on where tile edges fall or which tiles happen to be loaded (WLD-009 to WLD-011);
- money shown in the currency of where each line runs, with mixed-currency totals (WLD-012);
- older links and saved proposals (WLD-013);
- size limits (WLD-014).

Out of scope (later stages):
- new countries, and a global population grid such as GHSL (stage 2);
- baselines precomputed per release, and scoring a whole continent's services (stage 3);
- variable-size tiles such as a quadtree. A uniform grid is simpler, and the 1° size can change later without changing these rules;
- cost parameters per country. Construction and operating costs stay the same placeholder figures everywhere, as today.

## Requirements

### WLD-001 One world, no regions
Status: Draft · Verification: test

The app SHALL show one world map and SHALL not show regions in any form: no region picker, region names, outlines, labels or region-specific tab titles, and no region stored in a proposal or in its link. The page title SHALL be "Railway Development Simulator". Proposals SHALL have no region: a user MAY draw stations anywhere on Earth, including across any border and outside the data's coverage (WLD-008). WEB-029's picker and per-region folders SHALL be retired when this requirement is implemented, and WEB-002's zoom range SHALL start at 1 so the whole world fits on screen.

Acceptance:
- With the world release, the page shows no picker, region name or outline at any zoom.
- A proposal with one line from Zürich to Denver can be drawn, saved, shared and reopened.

### WLD-002 World tiles
Status: Draft · Verification: test

The world data release SHALL cut its engine data into a uniform grid of tiles 1° of longitude by 1° of latitude, aligned on whole degrees. A tile is named by the whole degrees of its south-west corner, for example `tiles/47/8.json` for 47°N to 48°N and 8°E to 9°E, and `tiles/-34/-71.json` in the southern and western hemispheres. The tile size is a placeholder: at 47°N a tile is about 76 km by 111 km. Each tile file SHALL hold:
- the places (DATA-010) whose point lies in the tile, a point on an edge belonging to the tile to its north and east;
- the pieces of every railway (DATA-012) inside the tile, cut exactly at the tile's edges so the pieces of one railway join end to end, each piece keeping its railway's id;
- the ids of today's services (SVC-008) that stop in the tile, with the tile that holds each service (WLD-004);
- the services whose first stop lies in the tile, whole: every stop and timetable, even when they run through other tiles;
- the tile's elevation grid (DATA-006) at the same resolution as today, cut to the tile's edges.

Tiles with no places, railways or services SHALL not be written.

Acceptance:
- Joining every tile's railway pieces by id gives back each railway's geometry, with no gap or overlap at a tile edge.
- Every place and every service appears in exactly one tile.

### WLD-003 World index
Status: Draft · Verification: test

The release SHALL include `world.json`, which lists every tile written (its name and size in bytes), each country present with its ISO 3166-1 alpha-2 code and currency (WEB-030), the outline of the part of the world with data (for WLD-008), and each build area's OpenStreetMap date and other data dates. The app SHALL read `world.json` once at start and SHALL request only tiles it lists.

### WLD-004 Assembly from build areas
Status: Draft · Verification: test

The data build SHALL keep running one job per build area, as today (DATA-017, DATA-018), since one job cannot download the whole world. A build area is the list of OpenStreetMap extracts, census files and timetable feeds that one job downloads, today "Colorado and neighbouring states" (eight Geofabrik state extracts) and "Switzerland" (one country extract). It is a unit of work for the build and is never shown to users. A further assembly step SHALL combine the latest build of every build area listed in a world manifest into one world release, cut into tiles (WLD-002):
- Geofabrik keeps every way that crosses an extract's border whole, so two build areas that share a border both hold the railways crossing it. Today's two build areas are about 8,000 km apart and share nothing, and within one build area `osmium merge` already keeps one copy of each object (DATA-018), so today's data has no duplicates; this rule is for build areas added next to each other, such as Germany beside Switzerland. Places, railways and services found in more than one build area SHALL be kept once, matched by OpenStreetMap id for places and railways and by feed and trip id for services. Where two copies differ, the copy from the build area listed first in the world manifest SHALL win, and the build SHALL warn;
- a railway or service that crosses from one build area into another SHALL be joined into one, so nothing is cut where two build areas meet;
- each place SHALL carry its country code (WLD-003).

Acceptance:
- Assembling two test build areas that overlap by one tile gives one copy of each place, railway and service in the overlap, and the same tiles as assembling one build area that covers both.
- Assembling Colorado with its neighbours and Switzerland gives the same places, railways and services as the two current releases, apart from ids (WLD-005).

### WLD-005 Ids unique worldwide
Status: Draft · Verification: test

Every place, railway, service, stop and seasonal profile (CAL-003) in the world release SHALL have an id unique worldwide: the OpenStreetMap type and id where one exists, such as `n240109189`, and otherwise the country code, source and source id, such as `US-census-0820000`. Commuter home places (SIM-038), profile assignments (CAL-003) and every other reference between records SHALL use these ids, so they still resolve when the records sit in different tiles. The assembly SHALL fail if any reference does not resolve.

### WLD-006 One world railway layer
Status: Draft · Verification: manual

The map's railway layer (WEB-008) SHALL be one vector tile file for the world, `rail.pmtiles`, merged from the build areas' files with each railway kept once (WLD-004), so railways draw continuously across every tile and build-area edge at every zoom. Check by viewing a railway that crosses a build-area edge in a test release, at zooms 4, 8 and 14.

### WLD-007 Loading tiles in view
Status: Draft · Verification: test

From zoom 6 (a placeholder, roughly a region of 500 km across), the app SHALL load every listed tile (WLD-003) that the view touches, plus a margin of one tile on every side, and draw their towns, population spikes and today's services as one layer with no edges. Below zoom 6, only the railway layer (WLD-006) is drawn. Tiles SHALL load in order of distance from the view's centre, at most 6 at a time, and SHALL stay in memory up to 400 tiles (a placeholder, about 200 MB), dropping the least recently used tile that no proposal or scoring area (WLD-009) needs.

Acceptance:
- Panning from one tile to the next at zoom 8 requests only the new tiles.
- A town on a tile edge is drawn once.

### WLD-008 No data yet
Status: Draft · Verification: test

Where the view at zoom 6 or more touches no part of the world with data (WLD-003), the map SHALL say "No rail data here yet". Drawing SHALL stay allowed there. A station with no places in reach gets no riders, and the scorecard SHALL say how many of the proposal's stations lie outside the data's coverage, as WEB-029 does today for stations outside a region.

### WLD-009 Scoring area
Status: Draft · Verification: test

The engine SHALL export `reachKm(places)`: the farthest distance at which a place can change any figure for a station. It is the largest of the urban kernel's reach for the largest place given (SIM-012, SIM-020), the free-stop elevation reach (SIM-020) and the commuter reach (SIM-038) plus that kernel reach. The world index (WLD-003) SHALL carry the release's value. A proposal's scoring area SHALL be built from distances alone, never from tiles:
- the services in the baseline SHALL be every service of today's (SVC-008) with at least one stop within 150 km (a placeholder) of a station of the proposal, each taken whole;
- the places SHALL be every place within `reachKm` of a station of the proposal or of those services.

The app SHALL load every tile the scoring area touches before it scores, and SHALL pass the engine only the scoring area's places, railways, services and elevation, not every tile it happens to hold. The baseline the proposal is compared against SHALL be those same services scored on those same places, so a figure never mixes two areas. Until the 150 km rule has been compared with whole-network scoring in Switzerland (to be recorded in `docs/engine-scaling.md`), it is a placeholder.

Acceptance:
- Scoring a proposal with only its scoring area loaded gives exactly the same result as with every tile loaded.
- Moving the tile grid by half a tile in each direction (in a test build) changes no result.

### WLD-010 One engine region from many tiles
Status: Draft · Verification: test

The app SHALL join the scoring area's tiles into one engine Region (SIM-019): places in order of their world id (WLD-005), so the order, and so every sum (SIM-016), is the same however the tiles arrived; railway pieces in order of railway id and then position; seasonal profiles by id; and every tile's elevation grid. The engine SHALL accept several elevation grids and read each point from the grid that holds it (SIM-022). A point in no grid SHALL fall back to the terrain function, as a region without a grid does today.

### WLD-011 No region-wide fallbacks
Status: Draft · Verification: test

No engine rule SHALL read the whole Region where it could read only what lies within `reachKm` (WLD-009), since in a world of tiles "the whole region" depends on what is loaded. SIM-020's free-stop elevation, which uses every town when none lies within 100 km, SHALL instead use the terrain function at that point. The golden fixtures (SIM-019) SHALL be checked for any change this makes and the change recorded.

### WLD-012 Money by location
Status: Draft · Verification: test

Each line SHALL show money in the currency of the country where most of its stations lie, the first station's country breaking a tie, and a station outside any country with data counting as US dollars. The proposal's totals SHALL be in that currency when every line has the same one. Otherwise, totals SHALL be in US dollars, labelled "Mixed currencies, shown in US dollars", and each line SHALL still show its own currency. The engine keeps computing in US dollars and grades stay the same in every currency (WEB-030).

Acceptance:
- A proposal of two lines in Switzerland shows its totals in francs.
- A proposal with one line in Switzerland and one in Colorado shows totals in dollars with the mixed-currencies label, the Swiss line in francs and the Colorado line in dollars.

### WLD-013 Older links
Status: Draft · Verification: test

A link with `?region=<id>` for a region the site once served SHALL open the map fitted to that region's former bounding box and then drop the parameter from the address. A proposal saved before this spec SHALL open unchanged, since proposals keep coordinates (decision 0035), and the map SHALL fit it.

### WLD-014 Size
Status: Draft · Verification: test

No tile file SHALL exceed 5 MB (a placeholder), and the build SHALL warn about any tile over 2 MB. Above that size the tile is too slow to load on a phone, which would argue for smaller tiles in dense areas. The world release SHALL keep within DATA-019's limits, so two releases and the live one fit in R2's 10 GB free tier.

## Open questions

- The 1° tile size: smaller tiles load less at a time, larger ones mean fewer requests. To be measured with the Swiss data.
- The 150 km baseline radius (WLD-009): Switzerland's network is connected end to end. Results should be compared with whole-network scoring before the figure is fixed.
- Whether population spikes and town labels should show below zoom 6 from a coarse world summary, so the zoomed-out map is not bare.
