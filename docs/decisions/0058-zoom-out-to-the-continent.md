---
title: Zoom out to the continent
date: 2026-12-02
status: Accepted
phase: play
source: chat
requirements: WEB-002, DATA-004, DATA-015, SVC-014
specs: 004, 005, 006
prs: 
---

# 0058 Zoom out to the continent

## Question

Patrick asked to be able to zoom the map out further. The map stopped at zoom 6, which on a laptop is about the size of Colorado and its neighbours, so the served region could not be seen whole or in the context of the rest of North America. How far out should the map go, and what should still be drawn there?

## Options

- **Chosen:** Lowest zoom 3, in 2D and 3D. On a laptop screen that shows most of North America; on a phone, the whole region. Railway tiles and terrain tiles are built from zoom 3 too, so existing railways and hillshade stay on the map all the way out once the data is rebuilt
- **Rejected:** Lowest zoom 0 or 1, the whole world. The basemap and data cover only the served region, so most of the screen would be empty, and drawing gets harder at no gain until there are more regions
- **Rejected:** Lowest zoom 5, which needs no data rebuild since railway and terrain tiles already start there. It shows little more than zoom 6
- **Deferred:** Thinning or hiding population spikes when zoomed far out. Spikes keep their fixed screen scale (WEB-017, decision 0045), so at zoom 3 the clusters merge into a block over the region. Left as it is until Patrick decides

## Consequences

The map's lowest zoom drops from 6 to 3, and the opening view, fitted to the region's bounding box, is no longer held at zoom 6. Until the next data build, railway lines and hillshade disappear below zoom 5, because the published `rail.pmtiles` and `terrain.pmtiles` start at zoom 5; the basemap already starts at zoom 0. Outside the region the basemap is blank, since it is cut to the region's outline. Panning at zoom 3 was no slower than at the opening view in a software-rendered browser check.
