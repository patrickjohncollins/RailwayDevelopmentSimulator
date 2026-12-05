---
title: Take the basemap from Protomaps' hosted API
date: 2026-12-05
status: Accepted
phase: hosting
source: chat
requirements: WEB-002, WEB-003
specs: 005
prs: 104
size: small
---

# 0067 Take the basemap from Protomaps' hosted API

## Question

Each region's data release carries its own basemap, cut from the Protomaps planet build: 1.15 GB for Colorado and its neighbours and 0.6 GB for Switzerland. R2 keeps the two newest releases of each region, so basemaps take about half of the roughly 6.2 GB used, against the 10 GB free tier. Patrick asked whether the project needs to host them at all, since the browser draws the map itself. Where should the basemap's tiles come from?

## Options

- **Chosen:** Protomaps' hosted API. It serves the same v4 tiles that the app's style already draws, worldwide to zoom 15, through Cloudflare's CDN. It is free for non-commercial use, which this project is, with a soft limit of one million tile requests a month. The key is public in the page and limited to the site's origins (Patrick, 5 December 2026)
- **Deferred:** OpenFreeMap: free with no key, but its tiles follow the OpenMapTiles schema, so the map would need a new style. It is the fallback if Protomaps' terms or service change
- **Rejected:** A lighter self-hosted basemap at low zoom. It still grows with every region and goes blank when zoomed in to place stations
- **Rejected:** No basemap, only the project's own layers over coastlines and borders. Without roads, water and place names, stations are hard to place

## Consequences

The Protomaps account that holds the key is Patrick's own: he signed in to Protomaps with his personal GitHub account on 5 December 2026. Anyone who needs to replace or rotate the key needs that account, or a new key from another account entered in the same Cloudflare variable. The basemap URL is chosen when the app is built. With `VITE_PROTOMAPS_KEY` set (a Cloudflare Pages variable for Production and Preview, or `.env.local` for development), the app loads Protomaps' API; without it, the app uses the region's own `basemap.pmtiles`, as before. The key's allowed origins are `https://railsimulator.pages.dev`, `https://*.railsimulator.pages.dev`, `http://localhost:5173` and `http://localhost:4173`. An origin check binds only browsers, so a copied key could use up the monthly allowance, and Protomaps may block a key that does; a new key replaces it. Protomaps has no public status page, and a search of its issue trackers since December 2025 found no reports of the hosted API being down. Confidence in its uptime is low to medium, since there is no measured record. The data build keeps cutting basemaps until the hosted one has run well for a few weeks; dropping them then frees about 3.5 GB of R2 and makes a world view possible without a new data build.

## Sources

- Project chat, 5 December 2026: Patrick: "it would be a good idea to record that I signed into Protomaps using my personal github account"
- Project chat, 5 December 2026: Patrick: "the tile server adds a lot of data storage. arguably, this is not needed", then "free only for non-commercial use - this project meets that criteria"; and the key form's "List of allowed CORS origins"
- [Protomaps API](https://protomaps.com/api) and [FAQ](https://protomaps.com/faq)
- [OpenFreeMap terms](https://openfreemap.org/tos/)
