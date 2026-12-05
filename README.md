# Railway Development Simulator

An open source, spec-driven sandbox for proposing, costing and discussing how the world's railways could grow. It encourages high speed rail between cities, regional rail between towns, and trams in urban areas, building on the existing network as mapped in OpenStreetMap.

**Status:** early. The first demo region is Colorado, on a real map built from OpenStreetMap.

## Try the web app

The web app shows all of Colorado on a real map with every railway, station and town from OpenStreetMap. Draw high speed, regional and tram lines, drag stations, and share a proposal as a link.

**Open it at https://railsimulator.pages.dev**

Cloudflare Pages publishes the site from `main`, and the map data comes from Cloudflare R2. Every pull request gets its own preview address, which appears as a check on the pull request.

To run it locally:

```sh
npm ci
npm run data      # downloads the served region's latest data release (about 750 MB for Colorado and Wyoming)
npm run dev       # http://localhost:5173
```

The base map comes from Protomaps' hosted API when the build has a key (decision 0067). For local development, put `VITE_PROTOMAPS_KEY=<key>` in `apps/web/.env.local`, which git ignores. Without a key, the app uses the region's own `basemap.pmtiles` from `npm run data`.

## How the project works

Behavior is defined in [`specs/`](specs/) as numbered, testable requirements, guided by the [constitution](specs/000-constitution.md). Tests name the requirements they verify, and a traceability test keeps the two in step.

| Spec | Area | Status |
| --- | --- | --- |
| [001](specs/001-simulation-engine/spec.md) | Simulation engine: cost, operations, ridership, scoring | Implemented in part |
| [002](specs/002-map-and-drawing/spec.md) | Map and drawing (prototype) | Implemented in the prototype |
| [003](specs/003-proposals-and-discussion/spec.md) | Proposals, sharing and discussion | Implemented in part: no server yet |
| [004](specs/004-osm-data-pipeline/spec.md) | OpenStreetMap data pipeline | Implemented in part |
| [005](specs/005-web-app/spec.md) | Web app, phase 1: Colorado on a real map | Implemented in part: some manual checks open |
| [006](specs/006-gtfs-services/spec.md) | Existing services from GTFS | Implemented in part |
| [007](specs/007-ridership-calibration/spec.md) | Ridership calibration with observed travel data | Draft; seasonal day types implemented |
| [008](specs/008-construction-and-operations-ui/spec.md) | Construction and operations interface | Implemented in part |
| [009](specs/009-knowledge-base/spec.md) | Knowledge base | Implemented |

Background: [docs/design.md](docs/design.md).

### How it got here

Every decision so far, and the proposed next steps, are logged in [docs/decisions/](docs/decisions/) and drawn as a railway: the solid line is what was chosen, buffer stops are options turned down, dashed spurs were parked, and the branches after "today" are proposals still to decide.

[![Decision map of the Railway Development Simulator](docs/decisions/map.svg)](docs/decisions/)

## How this project is developed

[Patrick](https://github.com/patrickjohncollins) directs the project: he sets its goals and makes every decision. Most of the specs, code, data tooling and research are written by AI agents (Claude, through Claude Code), several working at once in separate threads, each on one task and each opening its own pull request. The work follows these rules:

- **Specs come first.** A change in behavior starts as a numbered requirement in [`specs/`](specs/). Tests name the requirement IDs they verify, and CI checks that every implemented requirement has a test. [AGENTS.md](AGENTS.md) holds the rules every agent follows.
- **Every choice is recorded.** A pull request that chooses between options adds a record to [docs/decisions/](docs/decisions/), including the options turned down or parked, and CI checks that the decision map above is regenerated from those records.
- **Pull requests open ready for review.** Pull requests that change only specs or documentation merge themselves once CI passes; Patrick reviews and merges code changes ([decisions 0012](docs/decisions/0012-how-pull-requests-merge.md) and [0034](docs/decisions/0034-docs-pull-requests-merge-themselves.md)).
- **Every pull request gets a preview.** Cloudflare Pages builds each pull request at its own address, so changes can be tried before they merge.
- **Data is built in GitHub Actions.** Region data is built from OpenStreetMap and other open sources by a workflow, published as a release and copied to Cloudflare R2, rather than built on anyone's machine.

AI-written work can be wrong. Numbers not yet calibrated against a cited source are labelled as placeholders, and corrections are welcome.

### Contributing

Anyone can take part: open an issue to question a requirement or a number, comment on a pull request, propose a feature as a draft spec, or build an accepted requirement. You may use AI tools too; the same rules apply. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Develop

Requires Node 22.18 or later. The engine has no runtime dependencies; the web app uses React, MapLibre GL and PMTiles.

```sh
npm ci            # install TypeScript
npm test          # engine tests and spec traceability
npm run build     # rebuild prototype/index.html from prototype/src/
npm run build:web # build the web app into apps/web/dist
npm run decisions # regenerate the decision log index and map
npm run check     # what CI runs
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md).

## Licences

- Code: [AGPL-3.0](LICENSE)
- Model parameters and documentation: CC BY 4.0
- User proposals: CC BY-SA 4.0
- OpenStreetMap-derived data: ODbL, © OpenStreetMap contributors
- Map fonts (Noto Sans): SIL Open Font License, see `apps/web/public/fonts/OFL.txt`
