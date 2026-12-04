# Expanding the simulator to the whole globe

An analysis of what it would take to grow the simulator from today's eight US states to the entire world. Written on 2 December 2026 at Patrick's request. This is analysis only: nothing here is a requirement, and no code changes with it. Decision [0060](decisions/0060-expand-to-the-whole-globe.md) records the open choices.

Figures measured from the repository or its releases are marked as measured. Everything else is an estimate scaled from them, or a placeholder, and is labelled as such (AGENTS.md rule 8).

## Summary

- **Money is not the obstacle.** Hosting the whole world costs roughly $5 to $70 a month in Cloudflare storage and requests, depending on traffic (estimate). The free tier stops being enough, but the paid tiers are cheap.
- **The architecture is the obstacle.** Today the browser loads the whole region at once, the data build downloads every extract into one GitHub Actions job, and the engine routes every station pair in the network. All three break well before the globe. Decision [0032](decisions/0032-global-data-architecture.md) (tiled data, a population grid, a precomputed baseline) is the prerequisite, and it has not been specified yet.
- **Data quality is the long tail.** Shared place names, missing populations, missing timetables, local construction costs and calibration all have to be solved once in a general way, not by hand per state as the eight-state expansion did.
- **Recommended path:** prove the model outside the US with one small, contrasting region on today's pipeline first (decision [0031](decisions/0031-a-second-contrasting-region.md)), write the global data architecture as a spec while that runs, then go continent by continent, starting with Europe.

## Where things stand

Measured from the release `data-colorado-neighbours-20261201`:

| File | Size | What it holds |
| --- | --- | --- |
| `basemap.pmtiles` | 1.15 GB | Protomaps basemap to zoom 14, cut to the eight states |
| `terrain.pmtiles` | 1.19 GB | Terrain tiles, zoom 3 to 12 |
| `rail.pmtiles` | 28 MB | Railways and stations, zoom 3 to 14 |
| `region-colorado-neighbours.json` | 5.1 MB (1.07 MB gzipped) | 4,433 places, 41,125 railway pieces, 436 named stations, loaded whole by the browser |
| `elevation-colorado-neighbours.dem` | 6.6 MB | Elevation grid at 150 points per degree, loaded whole by the browser |
| Total | about 2.4 GB | |

The eight states cover about 1.95 million km², roughly 1.3% of the world's land (about 149 million km²). Scaling by land area alone gives a factor of about 75, but rail and population are far denser in Europe, India, China and Japan than in the Mountain West, so railway-related data grows faster than that.

The build takes 50 to 90 minutes on a standard GitHub runner, mostly downloading. One run hit the 90-minute job limit on a slow download and the limit was raised to 150 minutes (PR 79). The R2 upload of the 1.15 GB basemap timed out once and now retries.

## 1. Data sources and licences

| Need | Today (US) | Global source | Licence | Gap |
| --- | --- | --- | --- | --- |
| Railways, stations, places | OpenStreetMap via Geofabrik state extracts | Same, worldwide ([planet 89.5 GB](https://wiki.openstreetmap.org/wiki/Planet) as of 1 December 2026) | ODbL 1.0, already handled (DATA-008) | Tagging quality varies by country (status, `usage`, station placement) |
| Basemap | Protomaps daily build, cut per region | [Protomaps planet](https://docs.protomaps.com/basemaps/downloads), about 120 GB to zoom 15 | ODbL produced work, attribution | None; Protomaps asks users to copy rather than hotlink, which we already do |
| Terrain | AWS Terrain Tiles | Same, already global | Mixed sources listed in the Joerd attribution (DATA-016) | Lower quality at high latitudes; some national sources (such as EU-DEM) carry their own credit lines |
| Population | US Census 2020 places (public domain) | [GHSL GHS-POP](https://registry.opendata.aws/ghs-pop/) grid, 100 m and 1 km, or WorldPop | CC BY 4.0 | DATA-007 (population grid) is still Draft; OSM `population` tags are missing for many towns |
| Today's services and exact stop positions | GTFS from RTD, Amtrak, RFTA and Bustang; UTA, Rio Metro and Sun Tran left out over their terms, their lines hand-entered instead | [Mobility Database](https://mobilitydatabase.org/): 6,000+ feeds in 100+ countries | Per feed. Decision [0061](decisions/0061-use-agency-gtfs-feeds.md): the project uses any agency's feed without a licence check, names the source, and takes a feed down only if its agency objects | Many national rail operators publish no GTFS at all (much of Asia, Africa and South America) |
| Seasonal demand | FHWA traffic counts, US only | National traffic counter programmes, country by country | Varies | Outside the US, places keep the placeholder profiles |
| Construction costs | US-centred placeholders; HSR default $60M per km | [Transit Costs Project](https://transitcosts.com/), already cited in `docs/calibration.md` | Research data, cited | No per-country cost index in the engine: Spain builds high speed rail for about a third of the US default, the UK for over three times it |
| Ridership calibration | Open research, nothing fitted yet (spec 007) | National statistics (Eurostat, ministries, operators' annual reports) | Mostly open, citation only | A model fitted to one country's habits will be wrong in another; calibration needs at least two sources per world region, as `docs/calibration.md` already requires |

**What to change:** make GHSL the default population source everywhere outside countries with a national source in the same format (DATA-007 already says so); use every agency GTFS feed the Mobility Database lists for a region (decision 0061), for today's timetables and for exact stop coordinates, which ends name matching for every line a feed covers; fall back to OSM `route=train` relations for lines and stops where there is no usable feed (they give stops and routes but no frequencies, so headways would be placeholders); add a per-country cost multiplier from the Transit Costs data.

## 2. Build time and size

**The single-job build cannot reach the globe.** A standard GitHub runner for a public repository has 4 CPUs, 16 GB of RAM and a 14 GB SSD ([GitHub docs](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)), and a job may run at most 6 hours. The planet file alone is 89.5 GB. Even Europe's extract is far larger than the disk.

Estimated global sizes, scaled from the eight-state release (estimates, not measured):

| File | Global estimate | Notes |
| --- | --- | --- |
| Basemap | about 120 GB at zoom 15, about 60 GB at zoom 14 | Protomaps states each zoom roughly doubles the size |
| Terrain | about 90 GB at zoom 12, 23 GB at zoom 11, 6 GB at zoom 10 | 75 times the eight states' 1.19 GB; oceans compress to almost nothing, so this is an upper bound |
| Railway tiles | 2 to 5 GB | Rail density is far higher in Europe and Asia; placeholder range |
| Engine data (places, railways, elevation) | 100 to 300 MB gzipped if built as one file | Cannot be one file; see section 4 |
| Total | roughly 90 to 220 GB per release | Against 2.4 GB today |

GitHub release files are capped below 2 GiB, so releases as the store of record (WEB-010) stop working too: R2 has to become the only store, with releases holding only the small files and SOURCES.md.

**Options for the build:**

| Option | How | Cost | Verdict |
| --- | --- | --- | --- |
| A. A matrix of jobs by country | One Actions job per Geofabrik country extract filters railways and places (small output), then a final job merges them and runs tippecanoe | Free for a public repository | **Recommended for railways and places.** Fits DEC-0009 (build in Actions). Large countries (Germany, the US, Russia) split by state or region as the US already does. Geofabrik is a volunteer-run service, so weekly downloads of hundreds of extracts need to be spaced out and cached |
| B. A small persistent build server | Keep a filtered planet up to date with daily OSM change files; each build takes minutes | Roughly $20 to $60 a month for a machine with 200 GB of disk (estimate, not priced) | Faster and kinder to Geofabrik, but a server to maintain. Worth it once builds run weekly |
| C. GitHub larger runners | Same build on a bigger machine | Paid per minute, and needs a GitHub Team organisation | Not a fit for a personal public repository |

**Separate what changes from what doesn't.** The basemap and terrain are 95% of the bytes and change slowly. Copy the Protomaps planet and build global terrain once, refresh them every few months, and keep them outside the versioned releases. Only railways, places and services (a few GB) need a weekly build. That also ends the upload timeouts: the weekly upload becomes small.

One small finding: the workflow fetches basemaps from `build.protomaps.com`, while the Protomaps documentation now lists daily builds under `maps.protomaps.com/builds` and warns that URLs may change. Worth checking before the next build.

## 3. Hosting and tile costs

Today the site serves every data file, including every map tile, through a Cloudflare Pages Function that reads R2 (WEB-023). That has two costs:

- **Storage.** R2 charges $0.015 per GB-month after 10 GB free ([R2 pricing](https://developers.cloudflare.com/r2/pricing)). 150 to 220 GB for one copy of the world is about $2 to $3.30 a month. Two copies of the weekly files add pennies. Egress is free.
- **Requests.** Every tile request runs the Function, which counts against Workers' free 100,000 requests a day ([Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing)), and is an R2 read (10 million free a month, then $0.36 per million). A map session loads a few hundred tiles (placeholder: 300). That is only about 300 sessions a day on the free plan, today, before any global expansion.

| Traffic (sessions a day, placeholder 300 tiles each) | Workers | R2 reads | Storage | Total a month |
| --- | --- | --- | --- | --- |
| 300 | free | free | $3 | about $3 |
| 1,000 | $5 (paid plan, 10M included) | free | $3 | about $8 |
| 10,000 | $5 + $24 | $29 | $3 | about $60 |

Sources: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) ($5 a month with 10 million requests, then $0.30 per million). These are estimates; caching changes them a lot. Decision [0029](decisions/0029-publishing-and-accounts.md) already proposes moving tiles to an R2 custom domain with Cloudflare's cache before launch, which takes most tile reads off both meters. That needs a domain of the project's own (decision [0022](decisions/0022-cloudflare-pages-and-r2.md) deferred one, at roughly $10 a year). This is worth doing before any public launch, global or not.

## 4. Engine performance

SIM-020 made a scorecard's cost grow with the number of stations, not the number of towns, so drawing a line is not the problem. Three things are:

1. **Loading.** The browser loads the whole region file and elevation grid. Global versions would be hundreds of MB. The engine has to load places, railways and elevation in tiles around the proposal (decision 0032). The elevation grid alone would be about 270 million points at today's 150 per degree over land (estimate).
2. **Routing every pair.** `network()` runs a shortest-path search from every station to every other. With 436 stations that is quick. Europe's existing network has tens of thousands of stations, so scoring a proposal against the baseline that way would take minutes or hours. The baseline has to be precomputed per data release, and a proposal scored only on the trips it changes (station pairs within reach of its catchments). That is a change to the model, not only to the code, so it needs a spec. It is also the most likely trigger for revisiting Rust and WebAssembly (decision 0010): the earlier spike measured 1.7 to 2.8 times faster in WebAssembly, which helps a precompute but does not replace the algorithm change.
3. **Geometry.** `km()` measures the difference in longitude without wrapping at ±180°, so a line across the antimeridian (eastern Russia, Fiji, a Bering Strait proposal) would measure about 40,000 km. Easy to fix, but it needs a requirement and a test.

The commuter flows of SIM-038 are computed once for the whole region; they would need the same per-tile treatment.

## 5. User interface at world scale

- **Getting around.** The map stops at zoom 3 (decision 0058). The globe needs zoom 0 to 2, a way to jump to a country or city, and positions in the URL so a link opens the right place.
- **Search.** The app has no place search today. With 8 states you can pan; with the world you cannot. The public Nominatim service forbids heavy application use, so search needs our own index: a small per-tile file of place names (local name, `name:en` and alternative names) built with the data. Photon or Nominatim on our own server are heavier alternatives.
- **Clustering.** Decision 0059's rule (draw the largest places first and skip any that would touch) works at any scale, but today it runs over a GeoJSON source of every place. At world scale places must come from vector tiles, with the thinning done per tile at build time.
- **Scripts and languages.** The self-hosted fonts are Noto Sans, which covers Latin, Greek and Cyrillic but not Chinese, Japanese, Korean, Arabic, Hebrew or the Indic scripts. MapLibre loads glyphs in ranges, so adding Noto CJK and others costs storage, not page weight. The interface itself is English only, money is always shown in US dollars, and distances are in km.
- **Region choice.** Until the tiled architecture exists, the app serves one region named in `data-release.json`. A second region needs a region picker.

## 6. Proposal sharing and moderation at scale

Proposals are GitHub repositories their authors own, and an hourly GitHub Actions indexer re-scores them into a gallery in R2 (decision 0035, SHR-020, still Draft). At world scale:

- **Indexing.** Re-scoring every proposal every hour stops fitting once there are thousands. Re-score only proposals whose repository changed (a GitHub App webhook to a small Worker can queue them), plus everything after a data release. GitHub's API limits (5,000 requests an hour per installation) and search limits make discovery by search alone fragile, so the app's installation list is the better register.
- **Finding proposals.** The gallery needs to be split by area (country or map tile) and searchable, not one list.
- **Moderation.** GitHub moderates the repositories, but the gallery republishes their titles, descriptions and maps, so the project needs its own: a report button, a hide list kept in the repository (reviewable, with a reason per entry), a name filter, and eventually trusted moderators per region and language. In the EU, hosting other people's content brings notice-and-action duties under the Digital Services Act; indexing alone is lighter but still needs a contact point. This needs its own spec before a public launch.
- **Languages.** Proposals and discussion will be in many languages; the gallery should show the author's language and not assume English.

## 7. Data quality

The Farmington and Perry mix-up (a FrontRunner stop matched to Farmington, New Mexico, 500 km away) came from matching stop names to the biggest place with that name. PR 78 now picks the place nearest the line's other stops. Across the world, shared names are the norm (Springfield, San José, Newcastle, Victoria, and countless villages), so name matching has to go:

- **Never refer to a place by name alone.** Curated lines and commuter inputs should name stops by OSM id, Wikidata id or coordinates. The same "largest wins" lookup still exists in the engine: `commuterFlows()` resolves `jobsFrom` home towns by name, taking the largest place of that name. That is harmless with today's curated values, but it is the same class of bug.
- **Guard every build.** Fail the build when consecutive stops on a curated or derived line are implausibly far apart for the mode (the 150 km check suggested after the mix-up), when a stop falls outside the region's outline, or when a line's implied speed is impossible.
- **Take stops from the feeds.** With GTFS available everywhere an agency publishes one (decision 0061), today's lines come with exact stop coordinates, and the hand-entered lines of SVC-021 can be replaced by their agencies' feeds. Had UTA's feed been used, today's FrontRunner could not have stopped in New Mexico. Proposed lines that no feed holds, such as FrontRunner 2X, still need the rule above.
- **Report, don't hand-check.** The GTFS-to-OSM match report (SVC-004) is read by a person today. At world scale it needs thresholds that fail or flag automatically.
- **Expect uneven OSM.** Railway `status` and `usage` tags, station positions and place populations are excellent in Europe and Japan and patchy elsewhere. GHSL population fixes the worst of it; for rail, the map should say where the data is thin rather than hide it.
- **Cross-border joins.** The same station often appears in two countries' feeds with different ids. Joining by position (decision 0039) already handles most of this.

## 8. A phased path

Effort is in focused weeks of work through project threads, and is a rough estimate. Costs are monthly running costs.

| Phase | What | Effort | Running cost |
| --- | --- | --- | --- |
| 0. Groundwork | Tiles behind a custom domain with caching (0029); ban name-only references and add the build guards; antimeridian-safe distances; currency and units in the interface | 1 to 2 weeks | Domain, about $10 a year; Workers paid plan $5 once traffic passes about 300 sessions a day |
| 1. A second, contrasting region | Switzerland or the Netherlands (decision 0031) on today's pipeline, with a region picker: proves GHSL population, non-US costs and fares, a non-US timetable feed, and non-English names, all at a size today's build handles | 2 to 3 weeks | About the same as today; still inside R2's free 10 GB if the region is small |
| 2. Global data architecture | Spec and build decision 0032: tiled engine data, precomputed baseline and scoring by affected pairs, global basemap and terrain copied once, a country-matrix build, place search, R2 as the store of record | 6 to 10 weeks, design first | $5 to $10 (storage and Workers), plus $20 to $60 if a build server is chosen |
| 3. Continent by continent | Europe first (dense rail, high speed lines, open GTFS through national access points, good cost data), then Japan, Korea and Taiwan, then all of North America, then the rest. Each continent needs a cost index, its agencies' feeds added to the build and at least two calibration sources | 2 to 4 weeks per continent | Grows with traffic, about $10 to $70 |
| 4. Community at scale | Incremental gallery indexing, area-split gallery, moderation spec and tools, interface translation | 3 to 5 weeks | Small |

The phases overlap: phase 2's spec can be written while phase 1 runs, and phase 0's items are worth doing for the eight states anyway.

## Recommended first step

Add one small region outside the US on the current pipeline (phase 1), and write the global data architecture spec alongside it. The region surfaces the non-US problems (population, costs, names, timetables, currency) cheaply and before any money or architecture is committed, and the spec turns decision 0032 from a heading into a plan. Of the two candidates in decision 0031, Switzerland has one national timetable feed covering all its rail, dense lines and good cost data, which makes it the stronger test.

## Sources

- [OpenStreetMap wiki: Planet](https://wiki.openstreetmap.org/wiki/Planet), planet size as of 1 December 2026
- [Protomaps: basemap downloads](https://docs.protomaps.com/basemaps/downloads)
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing)
- [GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
- [GHSL population on the AWS Registry of Open Data](https://registry.opendata.aws/ghs-pop/)
- [Mobility Database](https://mobilitydatabase.org/), feed counts as of 7 October 2026
- [Transit Costs Project](https://transitcosts.com/)
- Measured sizes: GitHub release `data-colorado-neighbours-20261201` in this repository

All pages were read on 2 December 2026.
