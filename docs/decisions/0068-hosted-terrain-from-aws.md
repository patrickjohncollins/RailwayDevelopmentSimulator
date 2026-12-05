---
title: Read 3D terrain from AWS Terrain Tiles directly
date: 2026-12-05
status: Accepted
phase: hosting
source: chat
requirements: WEB-018, DATA-015, WEB-023
specs: 004, 005
prs: 
size: small
---

# 0068 Read 3D terrain from AWS Terrain Tiles directly

## Question

Each data release stores its own `terrain.pmtiles` for hillshade and the 3D view: 1.2 GB for Colorado and its neighbours and 0.06 GB for Switzerland, twice over because R2 keeps two releases of each region. That file is cut from AWS Terrain Tiles at build time. After moving the basemap to a hosted service (decision 0067), Patrick asked whether terrain can come from free public elevation tiles the same way.

## Options

- **Chosen:** AWS Terrain Tiles, read straight from the public `elevation-tiles-prod` bucket. It is the data the build already copies, in the same terrarium encoding, so the 3D view needs no change. It covers the world to zoom 15, needs no key, and a request from the live site worked on 5 December 2026. The data has not been refreshed since about 2018, and the bucket is not behind a CDN (Patrick, 5 December 2026)
- **Deferred:** Mapterhorn, an open, community-run terrarium tileset as PMTiles: the world to zoom 12 from Copernicus GLO-30, and much sharper in parts of Europe. It would suit the Alps. It is newer and grant-funded, and zoom 13 and above need a small custom protocol, so it is the upgrade to consider for Switzerland
- **Rejected:** MapTiler terrain: a key, a limited free tier and zoom 12 only
- **Rejected:** Esri World Elevation: LERC encoding, which MapLibre's terrain does not read, and terms that do not clearly allow this use

## Consequences

The app reads `https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png`. A build with `VITE_TERRAIN_SOURCE=region` goes back to the region's own `terrain.pmtiles`, which the data build keeps making for now as the fallback. Once the hosted tiles have run well for a few weeks, dropping the stored files frees about 2.5 GB of R2. The engine's elevation grid (DATA-006) stays in each release, because scoring reads it. The terrain credit now links to the full list of Terrain Tiles sources, since regions outside the US use European and other data. The same change shortens the cache time of region, services and elevation files to five minutes, because they keep their URL when the app moves to a new release, and names the region in the browser tab.

## Sources

- Project chat, 5 December 2026: Patrick: "free public elevation tiles used by many web maps, the same approach as Protomaps for the base map. - investigate", then "switch to AWS Terrain Tiles"
- [Terrain Tiles on the Registry of Open Data on AWS](https://registry.opendata.aws/terrain-tiles)
- [Terrain Tiles attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- [Mapterhorn, on the Protomaps blog](https://protomaps.com/blog/mapterhorn-terrain/)
- [Terrain sources compared](https://terrain-viewer.iconem.com/docs/features/terrain-sources/)
