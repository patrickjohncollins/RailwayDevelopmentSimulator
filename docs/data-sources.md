# Data sources

| Dataset | Used for | Source | Licence | Attribution | Retrieved |
| --- | --- | --- | --- | --- | --- |
| Colorado towns, populations, elevations, visitor multipliers | Prototype demand and terrain | Hand-entered approximations | CC BY 4.0 (this project) | none needed | 2026-11-28 |
| Colorado rail corridors and mountain ranges | Prototype map and corridor reuse | Hand-drawn approximations, loosely following OpenStreetMap | CC BY 4.0 (this project) | none needed | 2026-11-28 |

| OpenStreetMap Colorado extract | Railways, stations and places for the web app (WEB-010) | [Geofabrik](https://download.geofabrik.de/north-america/us/colorado.html) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/) | © OpenStreetMap contributors | Each data build; the date is in the release's `SOURCES.md` |
| US Census 2020 places and populations | Every incorporated place and census-designated place in US regions, with its 2020 population (DATA-013, DATA-014) | [2020 redistricting data (PL 94-171)](https://www2.census.gov/programs-surveys/decennial/2020/data/01-Redistricting_File--PL_94-171/), geographic header `POP100` and internal points | Public domain (US Government work) | "US Census 2020" shown in the app | Each data build |
| AWS Terrain Tiles (Mapzen Joerd) | Terrain tiles for hillshade and 3D (DATA-015) and the engine's elevation grid (DATA-006) | [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles), terrarium tiles to zoom 12; USGS 3DEP in the United States | Per source, listed in the [Joerd attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md); 3DEP is public domain | "3DEP data courtesy of the U.S. Geological Survey" (DATA-016) | Each data build |
| Protomaps basemap | Basemap tiles for the web app (WEB-002) | [Protomaps daily builds](https://maps.protomaps.com/builds/) | ODbL 1.0 (OpenStreetMap data) | © OpenStreetMap contributors; Protomaps | Each data build |
| Colorado visitor multipliers and terrain ranges | Engine demand and terrain until DATA-006 and DATA-007 | `data/curated/colorado.json`, hand-entered placeholders | CC BY 4.0 (this project) | none needed | 2026-11-28 |
| FHWA TMAS continuous count stations, Colorado (state 08) | Seasonal demand profiles (CAL-008) | [FHWA Travel Monitoring Analysis System](https://highways.dot.gov/policy/policy-information/data-programs/tmas), monthly volume files | US government work (17 U.S.C. 105); FHWA states no licence | FHWA | Each data build; the year is in the release's `SOURCES.md` |
| Noto Sans glyphs | Map labels in the web app, served from the app's own site (WEB-003) | [Protomaps basemaps-assets](https://github.com/protomaps/basemaps-assets) | SIL Open Font License 1.1 | `apps/web/public/fonts/OFL.txt` | 2026-11-28 |

The prototype contains no data copied from OpenStreetMap. The web app's data comes from the build in `data/` and is published as GitHub releases, never committed to git. OpenStreetMap-derived files keep the ODbL and its attribution.
