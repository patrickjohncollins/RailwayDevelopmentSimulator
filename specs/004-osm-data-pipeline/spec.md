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

The pipeline SHALL extract `railway=station|halt|tram_stop` and `public_transport=station|stop_position` nodes with names.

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
