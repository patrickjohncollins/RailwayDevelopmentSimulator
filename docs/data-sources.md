# Data sources

| Dataset | Used for | Source | Licence | Attribution | Retrieved |
| --- | --- | --- | --- | --- | --- |
| Colorado towns, populations, elevations, visitor multipliers | Prototype demand and terrain | Hand-entered approximations | CC BY 4.0 (this project) | none needed | 2026-11-28 |
| Colorado rail corridors and mountain ranges | Prototype map and corridor reuse | Hand-drawn approximations, loosely following OpenStreetMap | CC BY 4.0 (this project) | none needed | 2026-11-28 |

| OpenStreetMap Colorado extract | Railways, stations and places for the web app (WEB-010) | [Geofabrik](https://download.geofabrik.de/north-america/us/colorado.html) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/) | © OpenStreetMap contributors | Each data build; the date is in the release's `SOURCES.md` |
| Protomaps basemap | Basemap tiles for the web app (WEB-002) | [Protomaps daily builds](https://maps.protomaps.com/builds/) | ODbL 1.0 (OpenStreetMap data) | © OpenStreetMap contributors; Protomaps | Each data build |
| Colorado visitor multipliers and terrain ranges | Engine demand and terrain until DATA-006 and DATA-007 | `data/curated/colorado.json`, hand-entered placeholders | CC BY 4.0 (this project) | none needed | 2026-11-28 |
| Noto Sans glyphs | Map labels in the web app, served from the app's own site (WEB-003) | [Protomaps basemaps-assets](https://github.com/protomaps/basemaps-assets) | SIL Open Font License 1.1 | `apps/web/public/fonts/OFL.txt` | 2026-11-28 |

The prototype contains no data copied from OpenStreetMap. The web app's data comes from the build in `data/` and is published as GitHub releases, never committed to git. OpenStreetMap-derived files keep the ODbL and its attribution.
