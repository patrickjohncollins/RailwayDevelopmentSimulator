# Region data

Builds a region's data from OpenStreetMap for the web app (spec 005, WEB-010) and the engine (SIM-019).

| Output | What it is | Used by |
| --- | --- | --- |
| `region-<id>.json` | Places (OSM, plus US Census places with 2020 populations), railways (simplified), named stations and terrain ranges, in the engine's region format | Engine, for costs and ridership |
| `rail.pmtiles` | Vector tiles with layers `rail` (every railway line, with its tags and `kind`) and `stations` | Map (WEB-005, WEB-006) |
| `basemap.pmtiles` | Basemap extracted from a Protomaps daily build for the region's bounding box | Map (WEB-002) |
| `terrain.pmtiles` | Terrarium-encoded lossless WebP elevation tiles, zoom 3 to 12, rounded to whole metres (DATA-015) | Map hillshade and 3D (WEB-018) |
| `elevation-<id>.dem` | Elevation grid every 1/400° in the format of DATA-006 | Engine grades and tunnels (SIM-022) |
| `services-<id>.json` | Today's rail services derived from GTFS (RTD, Amtrak), each labelled with its agency's terms, plus curated projects (spec 006). No OSM names or positions: stations are OSM ids joined from the region file (SVC-017) | Engine baseline and map |
| `gtfs-match-report.md` | How each GTFS station matched an OSM station (SVC-004) | Mappers and maintainers |
| `SOURCES.md` | Data dates, versions, file sizes, and the licence of each file | About panel, `docs/data-sources.md` |

Outputs are not committed to git. They are published as a GitHub release named `data-<region>-<osm date>`.

## Run it

On GitHub: **Actions → Build region data → Run workflow**, with the region's id (`colorado`). It takes about 15 to 30 minutes (an estimate).

Locally, with `osmium-tool`, `tippecanoe` and `pmtiles` installed, follow the steps in [`.github/workflows/data-region.yml`](../.github/workflows/data-region.yml). The converter alone runs with Node:

```sh
node data/scripts/osm-to-region.mjs features.geojsonseq out/ \
  --id colorado --name Colorado --bbox -109.06,36.99,-102.04,41.00 --curated data/curated/colorado.json
```

## Files here

- `scripts/build-terrain.py`: downloads AWS Terrain Tiles for the bounding box and writes `terrain.mbtiles` (convert it with `pmtiles convert`) and the elevation grid. Needs Python with numpy and Pillow. Rules are in spec 004, DATA-006, DATA-015 and DATA-016.
- `scripts/osm-to-region.mjs`: the converter. Rules are in spec 004, DATA-009 to DATA-014.
- `scripts/world-services.mjs`: joins the services files of published releases into `apps/web/public/services/` for the One Earth page (spec 011, WLD-017), until the global timetable build. Run it with each release's `services-*.json` and `region-*.json`. `services.json` is under each agency's own terms and `stations.json` under the ODbL, not under this project's licences.
- `scripts/fit-profiles.mjs`: reads FHWA TMAS continuous count volumes for one state and fits the seasonal demand profiles (CAL-008). The converter adds them to the region file when given `--profiles`. The data build reads FHWA's twelve monthly `*_ccs_data.zip` files from the release `tmas-YEAR`, because FHWA refuses downloads from GitHub's servers; attach them there by hand. If the release is missing or the fit fails, the build carries on with placeholder profiles.
- `scripts/census-places.mjs`: reads the places and 2020 populations from the Census redistricting data's geographic header file into an official places file (DATA-013). The converter merges it with OSM places when given `--places` (DATA-014).
- `curated/<region>.json`: inputs OpenStreetMap doesn't have, such as visitor multipliers for resort towns, workers who commute into job centres and parking minutes (SIM-038, SIM-039), and terrain ranges. All values are placeholders unless a note cites a source.

## Adding a region

Add a manifest, `data/regions/<region>.json` (DATA-017), and a curated file, `data/curated/<region>.json`, which can be `{}` to start. The manifest lists the region's areas: for each, its Geofabrik extract and `.poly` outline, and in the US its Census redistricting folder and prefix (such as `Colorado:co`) and its FHWA TMAS FIPS code and postal code. A region of several areas merges their extracts and cuts the basemap to their joined outline (DATA-018). A region over 500,000 km² gets a basemap to zoom 14, and the build stops if any file is over 1.9 GB (DATA-019). After an upload to R2, older releases of the region are deleted, keeping the served one and the one before it (WEB-027).

To serve a region, add it to `regions` in `apps/web/data-release.json` with its id, name and R2 prefix; `region` names the default one (WEB-029). A manifest may give the region's `currency` (WEB-030), such as `{ "code": "CHF", "perUsd": 0.8, "date": "2026-12-04", "source": "https://..." }`; without one the app shows US dollars.
