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

Game elements: challenge scenarios with budgets and goals, grades, and later phased construction and badges.

## Sharing and discussion

A proposal works like a pull request on the world's rail network: people fork it, change it and comment on specific stations or segments. Each published proposal is a GitHub repository its author owns: others star it, remix it by forking, and merge proposals together in the app. Viewing and drafting need no account (spec 003, decision 0033).

## Data

Existing railways come from OpenStreetMap, the same data OpenRailMap renders. We build and host our own vector tiles rather than hot-linking volunteer tile servers, keep OSM-derived data separate from user content, and show attribution everywhere (spec 004). Relevant policies: [OSM licence](https://osmfoundation.org/wiki/Licence), [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/), [OpenRailMap](https://www.openrailwaymap.org/).

## Architecture (target)

| Layer | Choice | Why |
| --- | --- | --- |
| Map | MapLibre GL JS | Open source vector maps |
| UI | React + TypeScript, Vite | Familiar to contributors |
| Simulation | Pure TypeScript package, run in the browser and in the proposal indexer | One engine, two places |
| Proposals | GitHub repositories, one per proposal, with a sign-in Pages Function and a GitHub Actions indexer writing the gallery to R2 | Stars, forks, history and pull requests come free; no database (decision 0033) |
| Tiles | Planetiler to PMTiles on object storage behind a CDN | Static files, no tile server |

The simulation runs in the browser while drawing. When a proposal is published, an indexer re-runs the same engine on it, so published scores can be trusted (decision 0033).

## Roadmap

1. **Prototype (done):** single-file Colorado sandbox in `prototype/`.
2. **Phase 1:** web app with MapLibre and real OSM rail for one or two regions; engine as a package.
3. **Phase 2:** sign in with GitHub, proposals published as repositories, remixes, merging, stars and a gallery.
4. **Phase 3:** global data: planet-wide tiles, elevation, population, regional cost indexes.
5. **Phase 4:** phased construction, GTFS overlays of real service, live co-editing, mobile wrapper.
