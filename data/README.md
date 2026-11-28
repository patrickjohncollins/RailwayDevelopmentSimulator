# Region data

Builds a region's data from OpenStreetMap for the web app (spec 005, WEB-010) and the engine (SIM-019).

| Output | What it is | Used by |
| --- | --- | --- |
| `region-<id>.json` | Places (OSM, plus US Census places with 2020 populations), railways (simplified), named stations and terrain ranges, in the engine's region format | Engine, for costs and ridership |
| `rail.pmtiles` | Vector tiles with layers `rail` (every railway line, with its tags and `kind`) and `stations` | Map (WEB-005, WEB-006) |
| `basemap.pmtiles` | Basemap extracted from a Protomaps daily build for the region's bounding box | Map (WEB-002) |
| `terrain.pmtiles` | Terrarium-encoded lossless WebP elevation tiles, zoom 5 to 12, rounded to whole metres (DATA-015) | Map hillshade and 3D (WEB-018) |
| `elevation-<id>.dem` | Elevation grid every 1/400° in the format of DATA-006 | Engine grades and tunnels (SIM-022) |
| `services-<id>.json` | Today's rail services derived from GTFS (RTD, Amtrak), each labelled with its agency's terms, plus curated projects (spec 006). No OSM names or positions: stations are OSM ids joined from the region file (SVC-017) | Engine baseline and map |
| `gtfs-match-report.md` | How each GTFS station matched an OSM station (SVC-004) | Mappers and maintainers |
| `SOURCES.md` | Data dates, versions, file sizes, and the licence of each file | About panel, `docs/data-sources.md` |

Outputs are not committed to git. They are published as a GitHub release named `data-<region>-<osm date>`.

## Run it

On GitHub: **Actions → Build Colorado data → Run workflow**. It takes about 15 to 30 minutes (an estimate).

Locally, with `osmium-tool`, `tippecanoe` and `pmtiles` installed, follow the steps in [`.github/workflows/data-colorado.yml`](../.github/workflows/data-colorado.yml). The converter alone runs with Node:

```sh
node data/scripts/osm-to-region.mjs features.geojsonseq out/ \
  --id colorado --name Colorado --bbox -109.06,36.99,-102.04,41.00 --curated data/curated/colorado.json
```

## Files here

- `scripts/build-terrain.py`: downloads AWS Terrain Tiles for the bounding box and writes `terrain.mbtiles` (convert it with `pmtiles convert`) and the elevation grid. Needs Python with numpy and Pillow. Rules are in spec 004, DATA-006, DATA-015 and DATA-016.
- `scripts/osm-to-region.mjs`: the converter. Rules are in spec 004, DATA-009 to DATA-014.
- `scripts/fit-profiles.mjs`: reads FHWA TMAS continuous count volumes for one state and fits the seasonal demand profiles (CAL-008). The converter adds them to the region file when given `--profiles`. The data build reads FHWA's twelve monthly `*_ccs_data.zip` files from the release `tmas-YEAR`, because FHWA refuses downloads from GitHub's servers; attach them there by hand. If the release is missing or the fit fails, the build carries on with placeholder profiles.
- `scripts/census-places.mjs`: reads the places and 2020 populations from the Census redistricting data's geographic header file into an official places file (DATA-013). The converter merges it with OSM places when given `--places` (DATA-014).
- `curated/<region>.json`: inputs OpenStreetMap doesn't have, such as visitor multipliers for resort towns and terrain ranges. All values are placeholders.

## Adding a region

Copy the workflow, change `REGION`, `REGION_NAME`, `BBOX`, `EXTRACT_URL` and `CENSUS_STATES` (the redistricting data's state folder and file prefix, such as `Colorado:co`, or empty outside the US), and add a `curated/<region>.json`. The curated file can be `{}` to start.
