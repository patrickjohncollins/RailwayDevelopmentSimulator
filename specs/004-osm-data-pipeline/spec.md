# 004 OpenStreetMap data pipeline

Status: Implemented in part (DATA-003, DATA-005 and DATA-007 are Draft; DATA-018 waits for its first multi-state build)
Code: [`data/scripts/`](../../data/scripts/), run by [`.github/workflows/data-region.yml`](../../.github/workflows/data-region.yml) for the region manifests in [`data/regions/`](../../data/regions/)
Related: constitution principles 1, 3 and 7

## Purpose

Replace the prototype's hand-entered Colorado data with real, global data: existing railways and stations from OpenStreetMap (the data OpenRailMap renders), a basemap, elevation and population, while respecting every licence and usage policy.

## Requirements

### DATA-001 Railway extraction
Status: Implemented · Verification: test

The pipeline SHALL take a Geofabrik regional extract, filter it with `osmium tags-filter` to every way with a `railway` tag (so `rail`, `light_rail`, `tram`, `subway`, `narrow_gauge`, `disused`, `abandoned`, `construction`, `proposed`, `preserved` and any other value), the stations of DATA-002 and the places of DATA-010, and export the result with `osmium export` as GeoJSON sequence with each feature's OSM type and id. The converter SHALL then:
- write every railway way to the railway tiles (WEB-005) with its engine kind (DATA-009), or its `railway` value when it has none, and its `railway`, `usage`, `service`, `name`, `operator`, `gauge`, `electrified`, `maxspeed`, `ref`, `tunnel` and `bridge` tags where present (WEB-020 needs `tunnel` and `bridge`);
- write the classified, simplified railways to the engine's region file (DATA-009, DATA-012).

The data is published as files (WEB-010, WEB-023); there is no database.

### DATA-002 Stations and stops
Status: Implemented · Verification: test

The pipeline SHALL extract `railway=station|halt|tram_stop` and `public_transport=station` nodes. It SHALL leave out stations of aerial lifts and other non-rail transport: any node tagged `aerialway=*`, `station=aerialway`, or `public_transport=station` without a `railway` tag and without `train`, `light_rail`, `tram` or `subway` set to `yes`. In other words, a `public_transport=station` node counts only when it is also tagged `railway=station|halt|tram_stop`, or when one of `train`, `light_rail`, `tram` or `subway` is `yes`. Only named stations go into the region file; all rail stations go into the tiles.

### DATA-003 Weekly refresh
Status: Draft · Verification: manual

Data SHALL be refreshed at least weekly using OSM replication diffs or fresh extracts.

### DATA-004 Self-hosted tiles
Status: Implemented · Verification: review

Railway and station tiles SHALL be built from the converter's output with tippecanoe into `rail.pmtiles`, from zoom 3 (the map's lowest zoom, WEB-002) to 14, and the basemap SHALL be cut for the region's bounding box from a Protomaps daily planet build with `pmtiles extract` into `basemap.pmtiles` (WEB-010). Both SHALL be served from our own object storage through the app's own site (WEB-023). The app SHALL NOT request tiles from tile.openstreetmap.org, OpenRailMap or other volunteer-run servers.

### DATA-005 Licence separation and attribution
Status: Draft · Verification: review

OSM-derived data SHALL be stored and published separately from user proposals, under ODbL, with "© OpenStreetMap contributors" shown on every map view and in every export that includes it.

### DATA-006 Elevation
Status: Implemented · Verification: test

The data build SHALL produce an elevation grid for each region, `elevation-<region>.dem`, that the engine samples for grades and tunnels (SIM-022):
- the grid SHALL cover the region's bounding box with points every 1/400 of a degree in longitude and latitude (about 280 m north to south; a placeholder spacing chosen to keep Colorado's file to a few MB), or a coarser spacing for a large region (WEB-028);
- each point SHALL hold the ground elevation in whole metres, sampled from the AWS Terrain Tiles terrarium tiles at zoom 12 (USGS 3DEP data in the United States, SRTM and other national sources elsewhere);
- the file SHALL be a 64-byte header (the ASCII magic `RDSDEM1`, a zero byte, then west, south, east and north as little-endian 64-bit floats, then the column and row counts as little-endian 32-bit unsigned integers, then zero padding) followed by the zlib-compressed points as little-endian 16-bit signed integers, rows from north to south, each row stored as its first value followed by the differences between neighbours;
- the engine SHALL read the decompressed points through `parseElevationGrid`, and the app SHALL decompress them in the browser. A region without the file SHALL keep the terrain index of SIM-019.

Copernicus GLO-30 is the planned source for regions with no national DEM in the terrain tiles. It is a surface model that includes tree and building heights, so bare-earth national data is preferred where it exists.

### DATA-007 Population
Status: Draft · Verification: test

Station catchment population SHALL come from a global population grid (GHSL or WorldPop) within a radius per mode: 0.8 km for tram, 5 km for regional and 25 km for high speed, replacing the prototype's town kernel.

### DATA-008 Licences recorded
Status: Implemented · Verification: review

Every dataset SHALL be listed in `docs/data-sources.md` with its source URL, licence, attribution text and retrieval date.

### DATA-009 Railway classification
Status: Implemented · Verification: test

The converter SHALL classify each OSM railway way into an engine railway kind (SIM-019, WEB-008), checking these rules in order:
1. `railway=rail|narrow_gauge` with `service=siding|yard|spur|crossover` → `siding`;
2. `usage=tourism`, or `railway=preserved` → `heritage`;
3. `railway=rail|narrow_gauge` with `usage=main` → `main`;
4. any other `railway=rail|narrow_gauge` → `branch`;
5. `railway=light_rail|tram|subway|monorail` → `urban`;
6. `railway=disused` → `disused`, and `railway=abandoned` → `abandoned`;
7. anything else (for example `construction`, `proposed`, `razed`, `platform`) → not included in the engine's region file. It may still be drawn on the map.

### DATA-010 Places and population
Status: Implemented · Verification: test

The converter SHALL take places from OSM `place=city|town|village` points with a name. Where an official places file covers the region (DATA-013), its populations take precedence as DATA-014 describes; everything below applies to places it does not cover. Population SHALL be the `population` tag read as a whole number, ignoring thousands separators and spaces. When the tag is missing or unreadable, population SHALL be the WEB-006 placeholder (50,000 city, 5,000 town, 500 village) and the place SHALL be flagged `est: true`. Visitor multipliers SHALL come from a curated file per region, matched by place name. Places without a curated multiplier SHALL get 0. Workers who come in each day, with the names of the places they live in (SIM-038), and extra parking minutes (SIM-039) SHALL come from the same file, keyed by place name under `commuters` and `parking`; places without them SHALL carry neither field.

### DATA-011 Place elevation
Status: Implemented · Verification: test

A place's elevation SHALL be its OSM `ele` tag in metres. Values with units such as "2925 m" or "9600 ft" SHALL be converted, and feet SHALL be multiplied by 0.3048. A place without a readable elevation SHALL get the inverse-distance-squared average of the 8 nearest places that have one, and SHALL be flagged `eleEst: true`.

### DATA-012 Simplified railway geometry
Status: Implemented · Verification: test

Railway lines in the engine's region file SHALL be simplified with the Douglas-Peucker algorithm at a 50 m tolerance, measured in a local projection, and SHALL keep both endpoints. Coordinates SHALL be rounded to 5 decimal places (about 1 m). Sidings, and features outside the region file per DATA-009, SHALL be left out.

### DATA-013 Official places file
Status: Implemented · Verification: test

A region MAY have an official places file: a list of places from a national statistics source, each with an id, name, kind, longitude, latitude and a whole-number population, plus the source's label, vintage and licence. For the United States it SHALL be built from the Census Bureau's 2020 decennial census:
- every incorporated place and census-designated place (CDP) in the region's state or states: the summary level 160 records of the 2020 redistricting data (PL 94-171) geographic header file, which needs no API key;
- position from the record's internal point (`INTPTLAT`, `INTPTLON`) and population from `POP100` (total population, the same count as table `P1_001N`);
- id `census/<GEOID>`; name without the legal suffix (" city", " town", " village", " CDP" and the like) and without the state; kind from that suffix (`city`, `town`, `village`, `cdp`, or `place` for any other);
- places with a population of 0 left out, and the build stopped if the file's layout is not as expected.

For Switzerland, when an area of the manifest (DATA-017) gives `places: "ch-bfs"`, it SHALL be built from Wikidata, whose Swiss municipal populations come from the Federal Statistical Office (BFS) (decision 0066):
- every current municipality of Switzerland (`Q70208`, without a dissolution date), queried from the Wikidata SPARQL service;
- id `bfs/<BFS number>` (`P771`); position from its coordinates (`P625`); population from its latest dated population statement (`P1082` with `P585`), or an undated one if none is dated; kind `municipality`;
- name: its official name (`P1448`), or else one of its German, French, Italian or Romansh labels, with the other labels, each also without a canton suffix such as " (SG)" and split at "/", as alternative names (`alt`);
- municipalities without a population or a label left out, and the build stopped if fewer than 1,000 are found.

Census data is in the public domain. Other countries keep OSM populations (DATA-010) until a national source or a global one such as GHSL (DATA-007) is written to the same format. The file SHALL be optional: a region without one builds exactly as before.

### DATA-014 Merging official places with OSM places
Status: Implemented · Verification: test

The converter SHALL match each official place (DATA-013) inside the bounding box to the nearest OSM place (DATA-010) that has the same normalised name (case, accents, punctuation and spaces ignored) as the official place or one of its alternative names and lies within 20 km (a large city's Census internal point can sit 10 km from its centre: Denver's is near the airport), each OSM place matching at most once, official places taken in order of falling population. Then:
- a matched place SHALL keep its OSM id, name, position and elevation, take the official population, drop any `est` flag and record the source in `popSrc`;
- an unmatched official place SHALL be added with its official id, name, position, kind and population, its elevation estimated per DATA-011;
- an unmatched OSM place SHALL be kept as DATA-010 describes.

The region file SHALL list each source label under `popSources`, keyed by the `popSrc` value. The converter SHALL print how many places were matched, added and kept from OSM alone.

### DATA-015 Terrain tiles
Status: Implemented · Verification: manual

The data build SHALL produce `terrain.pmtiles` for the region's bounding box for the map's hillshade and 3D view (WEB-018): 256-pixel raster tiles from zoom 3 (the map's lowest zoom, WEB-002) to 12, terrarium-encoded, with elevations rounded to whole metres and stored as lossless WebP. Colorado's file SHALL stay under 200 MB (the first build, on 2026-11-28, was 139 MB) so data releases stay quick to build, copy to R2 and download. Since decision 0068 the app reads AWS Terrain Tiles directly (WEB-018), and this file is kept only as the fallback.

### DATA-016 Elevation credits
Status: Implemented · Verification: review

The data build SHALL list the elevation sources and their required credits in `SOURCES.md`, and the map SHALL show a terrain credit beside the OpenStreetMap credit whenever terrain is drawn. For AWS Terrain Tiles in the United States the credit is "3DEP data courtesy of the U.S. Geological Survey"; the full list is the Joerd attribution document (https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

### DATA-017 Region manifest
Status: Implemented · Verification: test

Each region SHALL be described by one manifest, `data/regions/<region>.json`, holding its `id`, display `name`, and a list of `states` (or other areas), each with its Geofabrik extract URL, its Geofabrik `.poly` outline URL, optionally the name of its curated file in `data/curated/` and, in the US, its Census redistricting folder and prefix (DATA-013) and its FHWA state code and FIPS code (CAL-009). A manifest MAY give the region's `currency` (WEB-030). The region's outline SHALL be the union of its areas' boundaries, and its bounding box SHALL be derived from that outline. The build SHALL join the areas' curated files into one (feeds listed once by id; visitor multipliers, profile assignments, commuters and parking minutes (DATA-010) by town name, the first area winning, with a warning on a clash), so a state's curated inputs live in one file shared by every region that includes it. The data workflow SHALL read the manifest instead of hard-coded settings and SHALL refuse a manifest with a malformed id, URL or code before downloading anything. The web app SHALL take the served region's id from `apps/web/data-release.json`, which SHALL name a manifest, derive its data file names from that id, and take the region's name from the region file, so no data file name in the app's code names a place (constitution principle 1). Decision 0053.

### DATA-018 Multi-state build
Status: Accepted · Verification: manual

When a region has more than one area, the data build SHALL download each area's extract and merge them with `osmium merge` before filtering (DATA-001), read every area's Census places (DATA-013), and cut the basemap (DATA-004) to the region's outline rather than its bounding box, so neighbouring states outside the region are left out. Railways and stations need no cut, since each Geofabrik extract already ends at its area's outline; terrain is still built for the bounding box (DATA-015). The OSM date SHALL be read from the first extract, since a merged file does not keep it. Verified by the first data build of a region with two or more areas. Decision 0053.

### DATA-019 Size guards
Status: Implemented · Verification: test

For a region over 500,000 km² the basemap's highest zoom SHALL default to 14 (a placeholder chosen so the combined Colorado region fits the limits below; decision 0053). The region's area SHALL be measured from its outline (DATA-017), and a `basemap_maxzoom` input to the workflow SHALL override the default. The data build SHALL fail, before publishing, if any single file is over 1.9 GB (GitHub's limit per release file is 2 GiB), and SHALL warn if a release is over 4 GB in total, so two releases plus the live one fit in R2's 10 GB free tier (WEB-027).
