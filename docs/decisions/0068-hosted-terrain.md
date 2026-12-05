---
title: Read 3D terrain from Mapterhorn's hosted tiles
date: 2026-12-05
status: Accepted
phase: hosting
source: chat
requirements: WEB-018, DATA-015, WEB-023
specs: 004, 005
prs: 107
size: small
---

# 0068 Read 3D terrain from Mapterhorn's hosted tiles

## Question

Each data release stores its own `terrain.pmtiles` for hillshade and the 3D view: 1.2 GB for Colorado and its neighbours and 0.06 GB for Switzerland, twice over because R2 keeps two releases of each region. After moving the basemap to a hosted service (decision 0067), Patrick asked whether terrain could come from free public elevation tiles in the same way. He first chose AWS Terrain Tiles, then asked for a closer look at Mapterhorn after finding its migration note from AWS.

## Options

- **Chosen:** Mapterhorn's hosted tiles at `tiles.mapterhorn.com`: terrarium encoding, so the 3D view reads them as before, at 512 pixels in WebP. They cover the world to zoom 12 from Copernicus GLO-30, and go much deeper where national lidar models exist: USGS 3DEP (1 m and 10 m) covers all of the US to zoom 16, and swissALTI3D (0.5 m) covers Switzerland to zoom 17, with sources gathered in 2025 and 2026. Its FAQ allows commercial and non-commercial use under the sources' licences, with no rate limit or key. Tiles are cached for a week. From the live site, a first load took 0.4 to 1.2 s and a repeat about 0.08 s. A 512-pixel tile of about 170 KB covers the area of four AWS tiles of about 120 KB each. It is run by Leichter als Luft GmbH, a small company, funded by an NLnet grant from December 2024 to September 2026 and now by sponsors on Open Collective, so it could disappear (Patrick, 5 December 2026: "analyze Mapterhorn further", after "switch to AWS Terrain Tiles")
- **Deferred:** AWS Terrain Tiles, read straight from the public `elevation-tiles-prod` bucket, kept as the first fallback behind a build setting. It is the data the build already copies, at 256 pixels to zoom 15 worldwide with no key, but it has not been refreshed since about 2018, has no CDN, and outside the US is much coarser than Mapterhorn
- **Rejected:** MapTiler terrain: a key, a limited free tier and zoom 12 only
- **Rejected:** Esri World Elevation: LERC encoding, which MapLibre's terrain does not read, and terms that do not clearly allow this use

## Consequences

The app reads Mapterhorn up to zoom 14 and lets MapLibre overzoom beyond it. Every served region (the US states and Switzerland) has data that deep. Elsewhere Mapterhorn has no tiles past zoom 12, so a world view would need a lower limit outside the regions.

A build with `VITE_TERRAIN_SOURCE=aws` switches to AWS Terrain Tiles, and one with `VITE_TERRAIN_SOURCE=region` switches to the stored file. The data build keeps making `terrain.pmtiles` for now. Once the hosted tiles have run well for a few weeks, dropping the stored files frees about 2.5 GB of R2.

The engine's elevation grid (DATA-006) is unchanged and stays in each release, because scoring reads it. It is still cut from AWS Terrain Tiles, so the About panel credits both sources.

The same change shortens the cache time of region, services and elevation files to five minutes, because they keep their URL when the app moves to a new release. It also names the region in the browser tab.

## Sources

- Project chat, 5 December 2026: Patrick: "free public elevation tiles used by many web maps, the same approach as Protomaps for the base map. - investigate", then "switch to AWS Terrain Tiles", then "analyze Mapterhorn further"
- [Mapterhorn FAQ](https://mapterhorn.com/faq) and [attribution](https://mapterhorn.com/attribution) (source list in `download.mapterhorn.com/attribution.json`)
- [Mapterhorn on NLnet](https://nlnet.nl/project/Mapterhorn/)
- [Mapterhorn, on the Protomaps blog](https://protomaps.com/blog/mapterhorn-terrain/)
- [Terrain Tiles on the Registry of Open Data on AWS](https://registry.opendata.aws/terrain-tiles) and [attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- [Terrain sources compared](https://terrain-viewer.iconem.com/docs/features/terrain-sources/)
