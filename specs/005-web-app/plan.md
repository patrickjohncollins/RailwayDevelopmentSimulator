# 005 Web app, phase 1: plan

Spec: [spec.md](spec.md) · Tasks: [tasks.md](tasks.md)

Status: Draft, for discussion alongside the spec.

## Approach

Move from one HTML file to a small monorepo with npm workspaces, keeping the prototype working throughout.

| Path | What it is | Requirements |
| --- | --- | --- |
| `packages/engine/` | The simulation engine in TypeScript: pure functions, no DOM, no dependencies. Region data (towns, rail geometry, terrain) is passed in, not hard-coded (SIM-019) | WEB-008, WEB-009 |
| `apps/web/` | Vite + React + TypeScript app using MapLibre GL JS and the `pmtiles` protocol | WEB-001 to WEB-007, WEB-011 to WEB-014 |
| `data/` | Data build scripts and the hand-curated region file (visitor multipliers, terrain ranges for Colorado) | WEB-006, WEB-010 |
| `prototype/` | Unchanged for users; its build inlines the compiled engine | WEB-009 |
| `.github/workflows/` | CI (tests, build, hostname scan) and Pages deploy | WEB-003, WEB-015 |

## Engine

1. Port `prototype/src/engine.js` to TypeScript one requirement at a time, keeping the existing tests green.
2. Add SIM-019: `network(lines, options, region)` where `region` holds towns, railways and a terrain function. The Colorado region object reproduces today's prototype results exactly, so the SIM tests stay unchanged.
3. Speed up nearest-railway checks with a simple grid index over rail segments, needed for real OSM geometry (thousands of segments, not a dozen) and for WEB-013.

## Data build (WEB-010)

1. Download `colorado-latest.osm.pbf` from Geofabrik (about 300 MB, an estimate).
2. `osmium tags-filter` for `railway=*` ways and nodes and for `place=city,town,village` nodes.
3. Convert to GeoJSON with `osmium export`, then:
   - build railway and station vector tiles with tippecanoe into `rail.pmtiles`;
   - write `region-colorado.json` for the engine: places with population, and railway lines simplified to about 50 m tolerance with their type and status.
4. Basemap: use `pmtiles extract` on a Protomaps daily planet build for the Colorado bounding box, capped at zoom 15. If that build's licence terms or size don't suit, fall back to running Planetiler on the Colorado extract.
5. Record each source, its licence and the retrieval date in `docs/data-sources.md` (DATA-008).

The tools are run locally or in a manual GitHub Actions workflow. The outputs go to the Pages site, not into git.

## App

- MapLibre style with three sources: basemap, `rail.pmtiles`, and a GeoJSON source for the user's proposal.
- Drawing uses MapLibre's query features within a 14 px box for snapping (WEB-007), and MapLibre markers for draggable stations (WEB-012).
- The engine runs on the main thread at first. It moves to a Web Worker only if WEB-013 fails.
- State is kept in one store with an undo history of 50 edits. Proposals use the SHR-001 format, so share codes from the prototype open in the app.

## Testing

- The engine tests move to `packages/engine` and keep their requirement IDs.
- A build test scans `apps/web/dist` for banned hostnames (WEB-003) and checks the bundle size (WEB-013).
- Snapping and corridor reuse are tested with a small hand-made region fixture (WEB-007, WEB-008).
- The manual checks for WEB-002, WEB-004 to WEB-007, WEB-011, WEB-012 and WEB-014 are listed in a checklist in the pull request template.

## Risks and alternatives

- **Tile size on GitHub Pages.** If the Colorado basemap is too big, cap it at zoom 14 or cover only the Front Range and I-70 bounding box. The alternative is Cloudflare R2, which has a free tier but needs the owner's approval as an account and a possible cost.
- **OSM population tags are patchy.** The placeholders in WEB-006 cover gaps until DATA-007 brings population grids.
- **The terrain index is Colorado-only and crude.** It is acceptable for phase 1, and DATA-006 replaces it.
- **React is heavier than needed.** It is chosen for contributor familiarity. Preact is a drop-in fallback if WEB-013's size budget is tight.
