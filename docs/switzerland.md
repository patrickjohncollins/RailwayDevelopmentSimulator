# Adding Switzerland as a second region

An analysis of what it would take to add Switzerland as the simulator's first region outside the US, the step recommended in [global-expansion.md](global-expansion.md) and decision [0031](decisions/0031-a-second-contrasting-region.md). Written on 3 December 2026 at Patrick's request. This is analysis only: nothing here is a requirement, and no code changes with it.

Measured figures are marked as measured or come with a source. Everything else is an estimate or a placeholder, and is labelled as such (AGENTS.md rule 8).

## Summary

- **The data is excellent and open.** One national GTFS feed covers every train, tram, bus, boat and cable car in the country. Population comes on a 100 m grid, and SBB publishes boardings for every station. The timetable and SBB's counts are free to use with the source named; the population terms are still to confirm.
- **The region is small.** The OpenStreetMap extract is 524 MB, against several GB for the eight states. A release should be about 0.2 to 0.4 GB (estimate), so it fits beside the eight states in R2's free 10 GB.
- **Three things in today's code need work before it runs.** The GTFS reader loads whole files into memory, which the national feed's timetable will not fit. The engine routes every pair of stations, and Switzerland's baseline has several times more stations than the eight states. And the app can serve only one region at a time.
- **It is the best test there is of the ridership model.** SBB's station counts give the first real check of the engine's predictions, in a country where people use trains far more than in the US.
- **Patrick's choices for the first release (decision 0062):** trams are included as rail, money shows in each region's own currency (francs in Switzerland), and funiculars and cable cars become a mode of their own.
- **Effort: about 3 to 5 weeks** of work through project threads (estimate), at no extra running cost. The new mode and francs add about a week to the first estimate.

## 1. Data sources and licences

| Need | Source | Licence | Notes |
| --- | --- | --- | --- |
| Railways, stations, places | OpenStreetMap, [Geofabrik extract for Switzerland](https://download.geofabrik.de/europe.html), 524 MB; Liechtenstein is a separate 3.3 MB extract | ODbL 1.0, as today | Swiss OSM data is among the best mapped anywhere. Railway status, gauge, electrification and `tracks` tags are well filled |
| Today's services and exact stop positions | [Swiss national GTFS feed](https://opendata.swiss/en/dataset/fahrplan-2026-gtfs2020/resource/bd027900-2f9e-4418-afce-6a54f9ed9b2b) from opentransportdata.swiss, 171.6 MB zipped, every operator in one feed | "Open use, must provide the source" | Used as decision 0061 sets out. A new feed is published for each timetable year and updated during it |
| Population | Federal Statistical Office (BFS) [STATPOP](https://www.bfs.admin.ch/bfs/en/home/services/geostat/swiss-federal-statistics-geodata/population-buildings-dwellings-persons/population-housholds-from-2010.html): residents per municipality, and on a 100 m (hectare) grid | BFS terms, to confirm before use ([conditions of use](https://www.bfs.admin.ch/bfs/en/home/services/geostat/conditions-use.html)) | Gives every municipality an official population, as the US Census does for American places |
| Station ridership, for checking the model | SBB [boardings and alightings per station](https://opendata.swiss/en/dataset/passagierfrequenz1/resource/a5539dde-939b-4423-a947-38b8a85c0997), CSV | "Open use, must provide the source" ([SBB terms](https://data.sbb.ch/conditions)) | Covers SBB stations; private railways (BLS, RhB, SOB and others) are not all included |
| Travel between places | The federal transport model NPVM 2017: [zones](https://ckan.opendata.swiss/en/dataset/vm-uvek-zones-2017) and [published model data](https://zenodo.org/records/3834830/files/01_NPVM_2017_Datenbezug.pdf) | Zones: commercial use allowed, reference required. Model data: to confirm | Origin to destination demand by zone. A strong check for the engine's gravity model, but heavier to use |
| Terrain | AWS Terrain Tiles, as today | Joerd attribution (DATA-016) | swisstopo's own elevation models have been free since 2021 and are much finer, if the AWS tiles prove too coarse in the Alps |
| Basemap | Protomaps, cut to the outline, as today | ODbL produced work | No change |
| Seasonal demand | No FHWA counts. The Federal Roads Office (ASTRA) publishes counts from its automatic counters | Open data | Places keep the placeholder profiles at first; resorts such as Zermatt, St. Moritz and Grindelwald need curated visitor multipliers like Breckenridge's |
| Construction costs | `docs/calibration.md` already cites the Alpine base tunnels and the EU unit cost study | Cited research | Swiss costs are high, and the engine's costs are US placeholders |

Nothing here should need a licence decision. The timetable, SBB's counts and the NPVM zones ask only that the source be named, and BFS's terms are expected to be similar but are not yet confirmed. Naming sources is what the release's `SOURCES.md` already does for each file (DATA-008).

## 2. What today's pipeline needs

The region manifest (DATA-017) already treats US Census and FHWA inputs as optional, so a Swiss manifest with a Geofabrik extract and outline builds as it is. The rest:

| Area | What breaks or is missing | Change | Size |
| --- | --- | --- | --- |
| **GTFS reader** | `readFeed()` reads each file whole into one string and then into objects. The national feed's `stop_times.txt` is likely well over 1 GB unzipped (estimate). That is past what Node can hold in one string, and past the runner's 16 GB once parsed | Stream `stop_times.txt`, keeping only rows for the trips of kept routes. A spec change to SVC-002 or SVC-005, with a test on a large synthetic feed | 1 to 2 days |
| **Route types** | The feed uses extended route types. The rail filter (SVC-002) already keeps types 100 to 117 (including 116, rack railways), 400 to 405 and 900 to 906, and drops funiculars (1400) and aerial lifts (1300). Metros (401, Lausanne's m2) come out as `reg` | Keep funiculars (1400, and basic type 7) and passenger aerial lifts (1300 to 1303, and basic type 6) as the new funicular and cable car mode; leave chair lifts and drag lifts (1304 to 1306) out, as decision 0013 does for ski lifts. Map metro to `tram` or `reg` by stop spacing | Half a day |
| **Services size** | SVC-006 limits the services file to 500 KB gzipped. Several hundred Swiss rail routes, plus trams if included, could pass it (estimate) | Trams are in (decision 0062) and urban buses stay out. Measure on the first build and raise the limit for large regions if needed, as DATA-019 does for the basemap | Measure first |
| **Engine baseline** | `network()` runs a shortest-path search from every station. The eight states' baseline has 436 named stations; Swiss rail alone has about 1,800 stations and stops, and the trams of Zürich, Basel, Bern and Geneva add hundreds more, and trams are in (estimates). Scoring could take seconds, against WEB-013's 50 ms | Benchmark first, though with trams in it is likely to be over budget. If it is, precompute the baseline's pairs once per data release and score a proposal only on the pairs it changes. This is the first slice of the global data architecture (decision 0032) and the main unknown | 3 to 5 days |
| **Population** | OSM `population` tags are patchy, and there is no Census | A small script that writes BFS municipality populations into the official places file format (DATA-013), as `census-places.mjs` does for the US. The hectare grid can come later with DATA-007 | 1 to 2 days |
| **Cross-border catchments** | Geneva, Basel, Lugano and Kreuzlingen draw riders from France, Germany and Italy. A region cut at the border misses them, and the Léman Express or Basel's S-Bahn would look weaker than they are | Accept it for the first release and say so in the app. A global population grid such as GHSL fixes it later | Note only |
| **The app** | `data-release.json` names one region, and the site serves only that one | Let the release list several regions, with a region picker and the region in the URL. Proposals already store coordinates (decision 0035), so they need no change | 2 to 3 days |
| **Currency** | Money always shows in US dollars (`money()` in `App.tsx`) | Each region shows its own currency: francs in Switzerland, dollars in the US (decision 0062). The simplest form keeps US dollars inside the engine, so parameters stay comparable across regions, and gives each region a display currency and an exchange rate, labelled as a placeholder and dated. Swiss cost figures quoted in francs are converted once, with the rate cited | 1 to 2 days |
| **Names and language** | Place and station names come in German, French, Italian and Romansh, some in two languages at once ("Biel/Bienne"). GTFS and OSM sometimes differ in form | Station matching (SVC-004) already strips accents and compares by position. The interface stays in English. The Noto Sans fonts cover every Swiss character | None |
| **Curated stops by name** | Curated lines name stops by place name (SVC-015). Switzerland has its share of shared names | Give curated Swiss stops by coordinates or OSM id from the start, as global-expansion.md recommends | None, if followed |
| **Distances** | `km()` uses a flat-earth approximation, which is accurate at Swiss latitudes | None | None |
| **Funiculars and cable cars** | The constitution names four modes (principle 2). The engine has no mode that climbs steeply, carries cabins on a rope, or ignores terrain between stations | A fifth mode, first class like the others (decision 0062): the constitution is amended first, in its own pull request, as decision 0043 did for bus rapid transit. Then the mode gets placeholder parameters in SIM-002 (speed, cost per km, cost per station, cabin capacity, and a grade limit far above rail's), run times from line speed rather than SIM-007's rail profile, a drawing tool, map styles, a knowledge article and the GTFS route types above. One mode covers both, since both are short, steep and priced by the line rather than by the terrain beneath; splitting them later stays open | 3 to 5 days |
| **Mountain railways** | Regional rail's maximum grade is 3% in the engine (SIM-004). Swiss metre-gauge lines climb at up to 7% by adhesion, and rack railways far more | Existing lines come with their timetabled times and cost nothing, so they are fine. A proposed mountain line will be costed with tunnels where a real one would climb. Worth noting in the app; a rack or metre-gauge option would be a later spec | Note only |

## 3. Expected sizes and build time

Estimated by scaling the Colorado release of 28 November 2026 (270,000 km²) to Switzerland's 41,300 km², and allowing for Switzerland's denser features. Not measured.

| File | Colorado (measured) | Switzerland (estimate) |
| --- | --- | --- |
| `basemap.pmtiles`, zoom 15 | 523 MB | 150 to 300 MB |
| `terrain.pmtiles`, zoom 3 to 12 | 145 MB | 25 to 40 MB |
| `rail.pmtiles` | 4.6 MB | 5 to 15 MB |
| `region-switzerland.json` | 0.9 MB | about 1 MB |
| `elevation-switzerland.dem` | 4.6 MB | about 1.5 MB (1.4 million points at 400 per degree) |
| `services-switzerland.json` | 9 KB | 100 to 500 KB |
| Total | 0.7 GB | 0.2 to 0.4 GB |

With two copies of each region kept (WEB-027), the eight states and Switzerland together come to about 5.5 GB, inside R2's free 10 GB.

The build should take 20 to 40 minutes (estimate): the OSM download is a fraction of the eight states', and the largest new step is reading the national GTFS feed.

## 4. Ridership and calibration

This is where Switzerland earns its place. The engine's demand model is placeholder throughout (spec 007), and nothing has yet been checked against real counts.

- **Check today's network against SBB's counts.** Run the baseline and compare each station's predicted boardings with SBB's published figures. A first, honest measure of how far off the model is, and in which direction.
- **Expect the model to undercount.** Its mode choice is set by a logistic curve on rail time against car time, with US placeholder values. Swiss travellers use rail far more than Americans for the same times, through frequency, the integrated clock-face timetable, the half-fare card and lower car ownership. The fit will probably need a per-country constant, which is exactly what spec 007 should learn from.
- **NPVM for flows.** Once station totals are close, the national model's zone-to-zone demand can check the gravity model's distances.
- **Costs.** Swiss tunnels and stations cost far more than the engine's defaults. A per-country cost multiplier from `docs/calibration.md` belongs with the global work, but Switzerland is a good first entry.

## 5. Step-by-step plan

Each step is one pull request, reported between steps. Effort is in working days through project threads, as a rough estimate.

| Step | What | Effort |
| --- | --- | --- |
| 1 | Choose Switzerland in decision 0031, and add Draft requirements for a Swiss region: manifest, streaming GTFS, BFS places, region picker | 0.5 day |
| 2 | Stream the GTFS reader, settle route types (metro, funiculars, aerial lifts), and test with a large synthetic feed | 1 to 2 days |
| 2a | Amend the constitution for a fifth mode, in its own pull request (waits for Patrick) | Half a day |
| 2b | The funicular and cable car mode: parameters, run times, drawing tool, map styles, knowledge article | 3 to 5 days |
| 2c | Francs: a display currency and dated placeholder exchange rate per region | 1 to 2 days |
| 3 | BFS municipality populations into the official places format | 1 to 2 days |
| 4 | `data/regions/switzerland.json` (Switzerland and Liechtenstein), a curated file with the national feed, resort visitor multipliers and terrain ranges, then a first test build with `publish` off | 1 day |
| 5 | Benchmark the engine on the Swiss baseline, trams included. If it is over 50 ms, as expected, precompute baseline pairs per release (first slice of decision 0032) | 3 to 5 days |
| 6 | The app serves several regions: release list, region picker, region in the URL | 2 to 3 days |
| 7 | Publish the build, check the match report, switch the site to serve both regions | 1 day |
| 8 | Compare the baseline with SBB station counts, write up the gap, and propose calibration changes in spec 007 | 2 to 3 days |
| | **Total** | **about 15 to 27 days** |

Steps 2, 2b, 2c, 3 and 6 can run in parallel once 2a has merged. Running costs stay at today's: the release fits the free tier, and Workers requests grow only with visitors.

## 6. Patrick's choices

Settled on 3 December 2026 (decision 0062):

- **Trams are rail.** The first release includes trams in the baseline. Urban buses stay out, as in the eight states.
- **Each region's own currency.** Money shows in Swiss francs in Switzerland and in US dollars in the US.
- **Funiculars and cable cars are included,** as a fifth mode in the first release, after a constitution amendment.

Still open: whether to start building, which is decision 0031's choice of a second region.

## Sources

- [Geofabrik: Europe downloads](https://download.geofabrik.de/europe.html), extract sizes read on 3 December 2026
- [Swiss public transport timetable 2026 in GTFS](https://opendata.swiss/en/dataset/fahrplan-2026-gtfs2020/resource/bd027900-2f9e-4418-afce-6a54f9ed9b2b), opendata.swiss
- [SBB boardings and alightings per station](https://opendata.swiss/en/dataset/passagierfrequenz1/resource/a5539dde-939b-4423-a947-38b8a85c0997), opendata.swiss; [SBB open data terms](https://data.sbb.ch/conditions)
- [BFS STATPOP geodata](https://www.bfs.admin.ch/bfs/en/home/services/geostat/swiss-federal-statistics-geodata/population-buildings-dwellings-persons/population-housholds-from-2010.html) and [conditions of use](https://www.bfs.admin.ch/bfs/en/home/services/geostat/conditions-use.html)
- [NPVM 2017 traffic zones](https://ckan.opendata.swiss/en/dataset/vm-uvek-zones-2017) and [data guide](https://zenodo.org/records/3834830/files/01_NPVM_2017_Datenbezug.pdf)
- Measured sizes: GitHub releases `data-colorado-20261128` and `data-colorado-neighbours-20261201` in this repository; the engine and pipeline code on main, 3 December 2026
