# 004 OpenStreetMap data pipeline

Status: Draft
Related: constitution principles 1, 3 and 7

## Purpose

Replace the prototype's hand-entered Colorado data with real, global data: existing railways and stations from OpenStreetMap (the data OpenRailMap renders), a basemap, elevation and population, while respecting every licence and usage policy.

## Requirements

### DATA-001 Railway extraction
Status: Draft · Verification: test

The pipeline SHALL extract OSM ways tagged `railway=rail|light_rail|tram|subway|narrow_gauge|disused|abandoned|construction|proposed|preserved` with their `usage`, `service`, `gauge`, `electrified`, `maxspeed` and `name` tags, from Geofabrik regional extracts, filtered with osmium, into PostGIS.

### DATA-002 Stations and stops
Status: Draft · Verification: test

The pipeline SHALL extract `railway=station|halt|tram_stop` and `public_transport=station` nodes. It SHALL leave out stations of aerial lifts and other non-rail transport: any node tagged `aerialway=*`, `station=aerialway`, or `public_transport=station` without a `railway` tag and without `train`, `light_rail`, `tram` or `subway` set to `yes`. Only named stations go into the region file; all rail stations go into the tiles.

### DATA-003 Weekly refresh
Status: Draft · Verification: manual

Data SHALL be refreshed at least weekly using OSM replication diffs or fresh extracts.

### DATA-004 Self-hosted tiles
Status: Draft · Verification: review

Basemap and railway tiles SHALL be built with Planetiler (or equivalent) into PMTiles files served from our own object storage and CDN. The app SHALL NOT request tiles from tile.openstreetmap.org, OpenRailMap or other volunteer-run servers.

### DATA-005 Licence separation and attribution
Status: Draft · Verification: review

OSM-derived data SHALL be stored and published separately from user proposals, under ODbL, with "© OpenStreetMap contributors" shown on every map view and in every export that includes it.

### DATA-006 Elevation
Status: Draft · Verification: test

The engine SHALL be able to sample elevation along any alignment from a global DEM (Copernicus GLO-30 or SRTM), replacing the prototype's terrain index for grade and tunnel estimates.

### DATA-007 Population
Status: Draft · Verification: test

Station catchment population SHALL come from a global population grid (GHSL or WorldPop) within a radius per mode: 0.8 km for tram, 5 km for regional and 25 km for high speed, replacing the prototype's town kernel.

### DATA-008 Licences recorded
Status: Draft · Verification: review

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

The converter SHALL take places from OSM `place=city|town|village` points with a name. Population SHALL be the `population` tag read as a whole number, ignoring thousands separators and spaces. When the tag is missing or unreadable, population SHALL be the WEB-006 placeholder (50,000 city, 5,000 town, 500 village) and the place SHALL be flagged `est: true`. Visitor multipliers SHALL come from a curated file per region, matched by place name. Places without a curated multiplier SHALL get 0.

### DATA-011 Place elevation
Status: Implemented · Verification: test

A place's elevation SHALL be its OSM `ele` tag in metres. Values with units such as "2925 m" or "9600 ft" SHALL be converted, and feet SHALL be multiplied by 0.3048. A place without a readable elevation SHALL get the inverse-distance-squared average of the 8 nearest places that have one, and SHALL be flagged `eleEst: true`.

### DATA-012 Simplified railway geometry
Status: Implemented · Verification: test

Railway lines in the engine's region file SHALL be simplified with the Douglas-Peucker algorithm at a 50 m tolerance, measured in a local projection, and SHALL keep both endpoints. Coordinates SHALL be rounded to 5 decimal places (about 1 m). Sidings, and features outside the region file per DATA-009, SHALL be left out.
