# 005 Web app, phase 1: tasks

Plan: [plan.md](plan.md)

Each task names the requirements it serves. Tests come before the code they cover. Tasks start once the spec is Accepted.

## Engine

- [x] T001 Set up npm workspaces with `packages/engine` (TypeScript, `node:test` through `tsx` or compiled output) (WEB-009)
- [x] T002 Port the engine to TypeScript and move the SIM and SHR tests, all passing unchanged (WEB-009)
- [x] T003 Write SIM-019 tests with a small fixture region, then make region data an input (SIM-019)
- [x] T004 Make the prototype build inline the compiled engine and confirm it still works (WEB-009)
- [x] T005 Add a grid index for nearest-railway lookups and a performance test for 10 lines and 100 stations (WEB-013)

## Data

- [x] T006 Write the data build script for Colorado: download, filter, export (WEB-010)
- [x] T007 Build `rail.pmtiles` and `region-colorado.json`, and record sources and licences (WEB-010, DATA-008)
- [x] T008 Extract the Colorado basemap PMTiles and measure its size against hosting limits (WEB-002, WEB-015)
- [x] T009 Write tests for corridor reuse weights on a fixture: active, disused, abandoned, heritage, siding (WEB-008)

## App

- [x] T010 Scaffold `apps/web` with Vite, React and MapLibre, and show the basemap with attribution (WEB-001, WEB-002, WEB-004)
- [x] T011 Add the hostname-scan and bundle-size tests to CI (WEB-003, WEB-013)
- [x] T012 Add the railway layers, legend and click details (WEB-005)
- [x] T013 Add the stations and towns layers with population placeholders (WEB-006)
- [x] T014 Draw lines with snapping order and OSM station ids (WEB-007)
- [x] T015 Add the scorecard, busiest trips and scenarios (WEB-011)
- [x] T016 Add saving, samples, share codes, `#p=` links and comments (WEB-011)
- [x] T017 Add dragging and inserting stations, plus undo and redo (WEB-012)
- [ ] T018 Do an accessibility pass in both themes (WEB-014)

## Ship

- [x] T019 Add a GitHub Pages deploy workflow from main (WEB-015). Retired 2026-11-28: Cloudflare Pages now deploys main
- [ ] T020 Walk through the manual checks, set statuses to Implemented, and update the README (all). Partly done 2026-11-28: WEB-002, WEB-004, WEB-010, WEB-011 and KB-006 checked on the deployed site; WEB-005 clicks, WEB-006 tooltips, WEB-007, WEB-012, SVC-010 and SVC-014 remain
- [x] T021 Add bend points that shape a line without a station (SIM-021, WEB-016)
