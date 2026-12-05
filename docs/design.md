# Design background

This is the product background behind the specs. Where this document and a spec disagree, the spec wins.

## Vision

A browser-based sandbox where anyone can sketch how the world's rail networks could grow, see a credible estimate of what it would cost and who would ride it, and discuss the proposal with others. It should feel like a game, but every number should be explainable enough to use with a planner or a city council.

## Core loop

1. **Explore** the map, with existing rail shown by status and towns sized by population.
2. **Draw** a high speed, regional or tram line by clicking stations onto towns or the map.
3. **Cost it** from mode, length, terrain, urban density and reuse of existing corridors. Tunnels appear where grades exceed what the mode allows.
4. **Run it** by choosing frequency and service hours. The app derives run times, fleet and operating cost.
5. **Estimate ridership** with a gravity model that compares rail and car travel times.
6. **Score and iterate** using capital cost, riders, cost per trip, farebox recovery and CO2 avoided.
7. **Share** the proposal, invite comments, and let others fork it.

Game elements: grades, and later phased construction and badges. Challenge scenarios with budgets and goals were tried in the prototype and removed (decision 0041).

## Sharing and discussion

A proposal works like a pull request on the world's rail network: people fork it, change it and comment on specific stations or segments. Each published proposal is a GitHub repository its author owns: others star it, remix it by forking, and merge proposals together in the app. Viewing and drafting need no account (spec 003, decision 0035).

## Data

Existing railways come from OpenStreetMap, the same data OpenRailMap renders. We build and host our own vector tiles rather than hot-linking volunteer tile servers, keep OSM-derived data separate from user content, and show attribution everywhere (spec 004). Relevant policies: [OSM licence](https://osmfoundation.org/wiki/Licence), [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/), [OpenRailMap](https://www.openrailwaymap.org/).

## Architecture

Today (phase 1):

| Layer | Choice | Where it is specified |
| --- | --- | --- |
| Map | MapLibre GL JS with PMTiles | WEB-002 |
| UI | React and TypeScript, built with Vite into static files | WEB-001 |
| Simulation | Pure TypeScript package with no dependencies, run in a Web Worker when there are today's services, on the page otherwise, and in the tests | WEB-009, WEB-031, SIM-016 |
| Data build | GitHub Actions: osmium filters a Geofabrik extract, a Node converter writes the region file, tippecanoe builds the railway tiles, the basemap is cut from a Protomaps planet build, terrain comes from AWS Terrain Tiles | WEB-010, DATA-001 to DATA-016 |
| Existing services | GTFS feeds turned into a services file at build time | spec 006 |
| Hosting | Cloudflare Pages on the free plan, with a preview per pull request | WEB-015, WEB-024 |
| Data storage | Cloudflare R2, one prefix per data release, served on the app's own site by a Pages Function | WEB-023 |
| Basemap | Protomaps' hosted API, free for non-commercial use. The key is held by Patrick's personal Protomaps account, which he signed into with his personal GitHub account. It lives in the Cloudflare Pages variable `VITE_PROTOMAPS_KEY` (Production and Preview), never in the repository, and is limited to `https://railsimulator.pages.dev`, `https://*.railsimulator.pages.dev`, `http://localhost:5173` and `http://localhost:4173`. Without the key, the region's own `basemap.pmtiles` is used | WEB-002, decision 0067 |
| Terrain | Mapterhorn's hosted terrain tiles for hillshade and 3D; AWS Terrain Tiles (`VITE_TERRAIN_SOURCE=aws`) or the region's own `terrain.pmtiles` (`VITE_TERRAIN_SOURCE=region`) as fallbacks | WEB-018, decision 0068 |

There is no server-side database. Proposals live in the browser and travel as share codes (spec 003).

Next (phase 2, decision 0035, all Draft): each published proposal is a GitHub repository its author owns, opened from its latest commit every time. A second Pages Function handles GitHub sign-in (WEB-025), and an hourly GitHub Actions indexer re-runs the same engine on every published proposal and writes the gallery to R2, so published scores can be trusted (SHR-012 to SHR-027). There is still no database. Pull request previews use a separate test GitHub App (WEB-024, WEB-025).

## Roadmap

1. **Prototype (done):** single-file Colorado sandbox in `prototype/`.
2. **Phase 1 (built, some manual checks open):** web app with MapLibre and real OSM rail for Colorado; engine as a package; elevation from a DEM (SIM-022); today's RTD and Amtrak services from GTFS (spec 006); seasonal day types (CAL-003, CAL-004).
3. **Phase 2:** sign in with GitHub, proposals published as repositories, remixes, merging, stars and a gallery.
4. **Phase 3:** global data: planet-wide tiles, elevation and population for every region, regional cost indexes.
5. **Phase 4:** phased construction, live co-editing, mobile wrapper.
