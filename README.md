# Railway Development Simulator

An open source, spec-driven sandbox for proposing, costing and discussing how the world's railways could grow. It encourages high speed rail between cities, regional rail between towns, and trams in urban areas, building on the existing network as mapped in OpenStreetMap.

**Status:** early prototype. The first demo region is the Colorado Front Range and the I-70 mountain towns.

## Try the prototype

Open [`prototype/index.html`](prototype/index.html) in a browser. No build or server is needed.

Pick High speed, Regional or Tram, click towns to add stations, and watch cost, tunnels, fleet, riders and the grade update. Try the I-70 Mountain challenge: connect Denver to Breckenridge, Vail and Winter Park for under $8B.

All data in the prototype is hand-entered and approximate, and every cost and ridership parameter is a placeholder. See the specs for the formulas.

## How the project works

Behavior is defined in [`specs/`](specs/) as numbered, testable requirements, guided by the [constitution](specs/000-constitution.md). Tests name the requirements they verify, and a traceability test keeps the two in step.

| Spec | Area | Status |
| --- | --- | --- |
| [001](specs/001-simulation-engine/spec.md) | Simulation engine: cost, operations, ridership, scoring | Implemented (prototype) |
| [002](specs/002-map-and-drawing/spec.md) | Map and drawing | Implemented (prototype) |
| [003](specs/003-proposals-and-discussion/spec.md) | Proposals, sharing and discussion | Partly implemented |
| [004](specs/004-osm-data-pipeline/spec.md) | OpenStreetMap data pipeline | Draft |
| [005](specs/005-web-app/spec.md) | Web app, phase 1: Colorado on a real map | Accepted |

Background: [docs/design.md](docs/design.md).

## Develop

Requires Node 22.18 or later. The only dependency is TypeScript, for type checking.

```sh
npm ci            # install TypeScript
npm test          # engine tests and spec traceability
npm run build     # rebuild prototype/index.html from prototype/src/
npm run check     # what CI runs
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md).

## Licences

- Code: [AGPL-3.0](LICENSE)
- Model parameters and documentation: CC BY 4.0
- User proposals: CC BY-SA 4.0
- OpenStreetMap-derived data (when added): ODbL, © OpenStreetMap contributors
