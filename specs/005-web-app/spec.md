# 005 Web app, phase 1: Colorado on a real map

Status: Implemented in part (WEB-005, WEB-006, WEB-007 and WEB-012 are built and await their manual checks; WEB-014 is not built yet, task T018; WEB-029 and WEB-030 are Draft)
Owner: Patrick
Related: specs 001 to 004, [plan.md](plan.md), [tasks.md](tasks.md)

## Purpose

Turn the prototype into a real web app: the same drawing, costing and scoring, but on a proper zoomable map built from OpenStreetMap data, with real railways and stations to build on. Colorado is the first region. Everything is built so a second region can be added by running the same data build with a different extract (constitution principle 1).

Phase 1 is a single-player static site. It has no accounts and no server, and costs nothing to host. Publishing and discussion on a server come in phase 2 (spec 003, SHR-007 onward).

## Scope

In scope:
- a static web app with a MapLibre GL map and self-hosted vector tiles for Colorado;
- real OSM railways, stations and towns, and corridor reuse measured against real track;
- the simulation engine as a TypeScript package shared by the app and the tests;
- the drawing, scorecard, saving and share-code features of specs 002 and 003, on the new map;
- a reproducible data build for Colorado.

Out of scope for phase 1:
- accounts, a server, published proposals, votes (phase 2);
- regions other than Colorado (the data build supports them, but we ship one);
- a real population grid (DATA-007). Phase 1 uses OSM town populations. Elevation (DATA-006) is in scope through WEB-018 to WEB-021;
- mobile app wrappers.

## Requirements

### WEB-001 Static site
Status: Implemented · Verification: test

The app SHALL build to static files (HTML, JavaScript, CSS, tiles, JSON) that run from any static host with no server code. The build SHALL be reproducible with `npm ci && npm run build` from a clean checkout plus the data files from WEB-010. The only server code in the deployment SHALL be the data route of WEB-023, which serves the same files, so the app also runs from a static host with the data files copied beside it.

### WEB-002 Map and basemap
Status: Implemented · Verification: manual

The app SHALL show a MapLibre GL map of the served region (DATA-017; Colorado and Wyoming since decision 0053, bounding box 111.06°W to 102.04°W, 36.99°N to 45.01°N) with a basemap of roads, water, place names and land cover. The basemap SHALL come from Protomaps' hosted API when the build is given a key in `VITE_PROTOMAPS_KEY`, and otherwise from the region's own PMTiles file, which the project builds and hosts (decision 0067). The key is public in the page; Protomaps limits it to the site's origins. Pan, zoom, rotation lock and a scale bar SHALL be available. Zoom SHALL be limited to 3 through 16, so the region can be seen within its continent (decision 0058). With the hosted basemap the whole world is drawn; with the region's own file, the basemap outside the region is blank, since it is cut to the region (DATA-018).

### WEB-003 No volunteer tile servers
Status: Implemented · Verification: test

The built app SHALL NOT contain or request tile, API or data URLs on volunteer-run servers: any host under `openrailwaymap.org`, `tile.openstreetmap.org`, `tile.osm.org`, `api.openstreetmap.org` or `overpass-api.de`. Plain links for people to follow, such as the OSM copyright page, are allowed. Fonts, data and every tile except the basemap's SHALL be served from the app's own site; the basemap may come from Protomaps' hosted API, a paid service that is free for non-commercial projects (WEB-002, decision 0067). A test SHALL scan the build output for the banned hosts.

### WEB-004 Attribution
Status: Implemented · Verification: manual

The map SHALL always show "© OpenStreetMap contributors" linked to the OSM copyright page, plus the basemap schema's attribution, satisfying MAP-002 and DATA-005.

### WEB-005 Existing railways
Status: Accepted · Verification: manual

The map SHALL draw OSM railways (DATA-001) styled by type and status, with a legend:
- mainline (kind `main` of DATA-009: `railway=rail|narrow_gauge` with `usage=main`) as a heavy line;
- every other active heavy railway (kind `branch`: branch, industrial, military or untagged usage) as a lighter line;
- light rail, tram and subway each in their own colour;
- disused (`railway=disused`) dashed, abandoned (`railway=abandoned`) as a faint dotted trace, hidden below zoom 9;
- heritage (`railway=preserved`, or `usage=tourism`) dotted;
- sidings, yards and spurs (`service=siding|yard|spur|crossover`) hidden below zoom 12;
- lines under construction and proposed as SVC-014 describes, and railways in tunnels as WEB-020 describes;
- any other `railway` value (for example `razed` or `platform`) as a thin grey dashed line from zoom 10, with no legend entry.

Clicking a railway SHALL show its name, operator, usage (or `service` when it has no usage), `railway` type, gauge, electrification and maximum speed where tagged, as text (SHR-004).

### WEB-006 Stations and towns
Status: Accepted · Verification: manual

The map SHALL show OSM stations and stops (DATA-002) from zoom 9, and towns from OSM `place=city|town|village` with their `population` tag. A place without a population tag SHALL use a placeholder of 50,000 for a city, 5,000 for a town and 500 for a village, flagged as estimated in its tooltip. A station's tooltip SHALL show its name and a plain description of its kind (railway station, halt or tram stop), not the data source's tag names; the source is credited in the map attribution (WEB-004). Resort towns SHALL keep the visitor multipliers from the prototype, stored in a region data file. In the United States the towns also include every census-designated place, with 2020 Census populations (DATA-013, DATA-014), and a town's tooltip SHALL name the population's source.

### WEB-007 Drawing on the real map
Status: Accepted · Verification: manual

Drawing SHALL behave as in MAP-003 to MAP-007, with these differences:
- a click SHALL snap, within 14 screen pixels, first to an OSM station, then to a town, then to a station already in the proposal, else create a free stop named after the nearest place;
- a new station at an OSM station SHALL keep that station's OSM id and name.

### WEB-008 Corridor reuse on real track
Status: Implemented · Verification: test

The existing-corridor share of SIM-003 SHALL be measured against OSM railways of the region: active and disused railways count, abandoned railways count at half weight, and heritage lines, sidings and yards do not count. This requires SIM-019.

### WEB-009 Engine package
Status: Implemented · Verification: test

The engine SHALL be a TypeScript package with no runtime dependencies, used by the app and by the tests. Every SIM, SHR-001, SHR-002 and SHR-003 test SHALL run against it. The prototype SHALL keep working, built from the same engine.

### WEB-010 Data build
Status: Implemented · Verification: manual

A documented script SHALL build the region's data from public sources:
- download the Geofabrik Colorado extract;
- filter railways, stations and places with osmium;
- write railway and station vector tiles and the engine's region file (towns and simplified rail geometry, under 2 MB gzipped);
- build or extract the basemap PMTiles for the region bounding box.

Large outputs SHALL NOT be committed to git. They SHALL be published as files on the static host, as release assets, or in the project's object storage (WEB-023), with the OSM data date shown in the app's About panel.

### WEB-011 Scorecard and proposals
Status: Implemented · Verification: manual

The app SHALL include the scorecard and busiest trips (MAP-008), local saving, the Colorado draft (SHR-005), share codes and safe import (SHR-002, SHR-003) and anchored comments (SHR-006). Opening a URL whose fragment is `#p=` followed by a share code SHALL load that proposal, so a proposal can be shared as a link.

### WEB-012 Line editing
Status: Accepted · Verification: manual

Beyond MAP-007, a user SHALL be able to drag a station of the selected line to move it and insert a station by clicking on a segment of the selected line. Undo and redo SHALL cover the last 50 edits.

### WEB-013 Performance
Status: Implemented · Verification: test

On a mid-range laptop, recomputing the scorecard for a proposal with 10 lines and 100 stations SHALL take under 50 ms, so results update while the pointer moves. The app's JavaScript SHALL be under 1.5 MB gzipped, excluding tiles and region data.

The automated test SHALL time the median of several runs. On shared CI runners it SHALL allow twice the budget (100 ms), because those machines are slower and noisier than a laptop; a slowdown of 2x or more still fails there.

### WEB-014 Accessibility
Status: Accepted · Verification: manual

All panel controls SHALL be usable by keyboard with a visible focus, text SHALL meet WCAG 2.2 AA contrast in light and dark themes, and controls SHALL be at least 44 px tall.

### WEB-015 Hosting
Status: Implemented · Verification: review

The app SHALL be deployed from the main branch to Cloudflare Pages, at a free `*.pages.dev` address until the owner registers a domain, and SHALL stay within Cloudflare's free tiers. The app SHALL NOT also be deployed to GitHub Pages, which was retired once the Cloudflare deployment passed the manual checks of WEB-002, WEB-005 and WEB-018. Any paid hosting, storage or domain SHALL need the owner's approval first, and the owner creates and holds the accounts.

### WEB-023 Region data in object storage
Status: Implemented · Verification: manual

Region data files (WEB-010: PMTiles, region JSON, elevation grid) SHALL be stored in a Cloudflare R2 bucket, so the 1 GB static site limit no longer caps the number of regions. Tiles SHALL be cached for an hour and the region, services and elevation files for five minutes (both placeholders), since those keep their URL when the app moves to a new release:
- the data workflow SHALL upload each release under its own prefix, `<release tag>/<file name>`, or `<release tag>-r<run number>/<file name>` when a rebuild reuses a tag, and SHALL NOT overwrite a file under an existing prefix. A separate workflow SHALL copy an existing GitHub release to R2 the same way;
- the site SHALL serve the files of one chosen release at the same paths as today, `data/<file name>`, through a Pages Function bound to the bucket, so the app's requests stay on its own site (WEB-003) and its code does not change;
- the prefix served SHALL be set in one place, `apps/web/data-release.json`, so moving to a new data release is a reviewed change, and the R2 binding SHALL be declared in `wrangler.toml` rather than only in the dashboard;
- the data route SHALL support HTTP range requests (status 206 with `Content-Range`), `HEAD`, and `ETag` with `If-None-Match`, and SHALL answer 404 for any file not in the chosen release;
- the GitHub release assets SHALL stay as the public, citable copy of each data release.

Manual check: on the deployed site the basemap, railways, terrain and region file load, and a range request for the first bytes of `data/basemap.pmtiles` returns 206.

Free tier limits apply: Pages Functions count as Workers requests (100,000 a day on the free plan), so one map session of a few hundred tile requests uses about 0.3% of a day. When traffic nears that limit, the owner chooses between the $5 a month Workers Paid plan and serving R2 from a custom domain with caching.

### WEB-024 Pull request previews
Status: Accepted · Verification: manual

Every pull request from a branch of this repository SHALL get a preview deployment on Cloudflare Pages, rebuilt on each push and reported on the pull request as a check with its URL. Previews SHALL use the same data route and release as production (WEB-023). Once the app stores anything on a server (spec 003, SHR-007 onward), previews SHALL use a separate test store and SHALL NOT write to production data. Pull requests from forks get no preview, because their workflows get no secrets; a maintainer can push such a branch here to get one.

Previews SHALL be built in GitHub Actions and uploaded to the Pages project with `wrangler pages deploy`, not built in Cloudflare's own build queue, so that a stuck build at Cloudflare cannot hold up other previews or production (decision 0070). A newer push to a pull request SHALL cancel its older preview build. A pull request that changes only specs and documentation (Markdown anywhere, and files under `specs/` or `docs/`) SHALL get no preview; a change under `knowledge/` still gets one, since the app shows those articles. The preview SHALL be reported as a commit status that links to it, not as a pull request comment. Build variables such as `VITE_PROTOMAPS_KEY` SHALL come from GitHub secrets, never from the repository. Production stays on Cloudflare's Git build of `main`.

Manual check: open a pull request that changes visible text and confirm that the preview shows the change and the "Preview" status links to it; push again and confirm that the older build is cancelled; open a docs-only pull request and confirm that it gets no preview.

### WEB-025 Sign-in route
Status: Draft · Verification: test

To sign people in with GitHub (SHR-016), the deployment SHALL add a second Pages Function, at `/api/github/`. It SHALL check a random `state` value on GitHub's callback, exchange the code for a user token with the GitHub App's client secret held as a Cloudflare secret, seal the token into the cookie of SHR-016, and forward to GitHub only an allowlisted set of API calls needed by SHR-017 to SHR-021, SHR-024, SHR-026 and SHR-027, and serve proposal files from public repositories for SHR-026. It SHALL hold no database. Pull request previews (WEB-024) SHALL use a separate test GitHub App. When this requirement is implemented, WEB-001's list of server code SHALL be amended to name this route beside the data route. The route SHALL stay within the free tier of WEB-015.

### WEB-016 Bend points
Status: Implemented · Verification: manual

A user SHALL be able to shape a line's path without adding a station, using the bend points of SIM-021:
- on the selected line, pressing on a segment and dragging SHALL add a bend point there and move it with the pointer. A click without dragging still inserts a station (WEB-012);
- dragging a bend point SHALL move it, and double-clicking it SHALL remove it;
- bend points SHALL show as small hollow dots on the selected line only, and SHALL NOT snap to stations or towns;
- inserting a station into a segment SHALL keep the bend points on the path before the new station on the first half and move those after it to the second half, keeping their order. Removing the last station SHALL drop the bend points that led to it;
- bend points SHALL be kept in saved proposals, share codes and `#p=` links, and links without them SHALL keep working;
- every bend point edit SHALL be covered by undo and redo.

### WEB-017 Population spikes
Status: Implemented · Verification: test

A "Population spikes" switch, in the map legend and in the panel's map section (the legend is hidden on narrow screens), SHALL draw every place as a cluster of vertical columns (six-sided extrusions) at its position, and tilt the map to a 50° pitch; switching it off SHALL remove the columns and return the map to a flat view. Town circles and labels stay in both views.
- Each full column SHALL stand for 20,000 people and stand 50 screen pixels tall (2.5 pixels per 1,000 people) at the zoom and latitude where the columns were built; the people left over SHALL make one shorter column, so a place under 20,000 people is a single column proportional to its population. The scale SHALL be the same everywhere on the map, so heights compare any two places.
- A cluster SHALL hold at most 61 columns. Above 1,220,000 people the 61 columns SHALL share the population equally, so each stands taller and the cluster stays proportional to population.
- Columns SHALL be laid out on a hexagonal grid centred on the place, 6 screen pixels apart, filling the centre first and then ring by ring, so 61 columns make a hexagon four rings out. Base radius SHALL be 2.5 screen pixels.
- Columns SHALL be rebuilt to those screen sizes when a zoom ends, using the latitude of the map's centre. Clusters that would overlap a larger place's cluster SHALL be left out at that zoom (UI-025).
- The legend SHALL say how many people one spike stands for while spikes are on.
- Places with a placeholder population (`est`) SHALL be drawn in grey, and their tooltip SHALL say the figure is estimated.
- Hovering any column of a cluster SHALL show the same tooltip as the town.
- Heights SHALL be measured from the ground, so the columns stand on a terrain surface if one is added later.

The 20,000 people per column, the 50 pixel height, the 61 column cap, the 6 pixel spacing and the 2.5 pixel radius are display choices, not model parameters.

### WEB-018 Hillshade and 3D terrain
Status: Implemented · Verification: manual

Terrain tiles SHALL come from Mapterhorn's hosted terrarium tiles (512-pixel WebP), read up to zoom 14 and overzoomed beyond, so every region has terrain without storing it (decision 0070). A build with `VITE_TERRAIN_SOURCE=aws` SHALL use AWS Terrain Tiles instead (256-pixel PNG, to zoom 15), and one with `VITE_TERRAIN_SOURCE=region` the region's own `terrain.pmtiles` (DATA-015). When the region has terrain tiles, the map SHALL show hillshade from them under the railways at every zoom, and a "3D" control SHALL turn on MapLibre terrain from the same tiles with an exaggeration of 1.5 (placeholder), tilt the map to 45°, and allow tilting up to 60°. Turning 3D off SHALL return the map to north-up and flat, or to the spikes view's tilt while population spikes (WEB-017) are on; turning spikes off while 3D is on SHALL keep a 45° tilt. On the flat map rotation SHALL stay locked and the map north-up; while 3D is on the map SHALL rotate and tilt as WEB-026 describes. The terrain credit of DATA-016 SHALL be shown while terrain is drawn. A region without terrain tiles SHALL show no hillshade and no 3D control.

### WEB-019 Drawing while tilted
Status: Implemented · Verification: manual

Drawing and editing (WEB-007, WEB-012, WEB-016) SHALL work up to 50° of tilt, the tilt of the population spikes view (WEB-017), snapping by screen distance as on a flat map. Above 50° a click SHALL NOT add a station or bend point, and the app SHALL show a hint to tilt the map down to draw.

### WEB-020 Tunnels, viaducts and grades on the map
Status: Implemented · Verification: manual

When SIM-022 applies, each proposal segment SHALL be drawn as its runs: tunnels dashed and faded, viaducts with a dark casing, and surface track in the line's colour. OSM railways tagged `tunnel=yes` (or any `tunnel` value other than `no`) SHALL be drawn dashed and faded in the same way, which requires the `tunnel` and `bridge` tags in the railway tiles.

### WEB-021 Elevation profile
Status: Implemented · Verification: manual

When SIM-022 applies, the panel of the selected line SHALL show its elevation profile from the first station to the last: ground and track height against track distance, tunnels and viaducts marked, stations labelled, and the line's largest grade compared with the mode's maximum.

### WEB-022 Seasonal demand control
Status: Implemented · Verification: manual

The assumptions panel SHALL have a "Seasonal demand" checkbox, on by default, that runs the engine with CAL-004 day types. While it is on, the scorecard SHALL label riders as average daily riders and SHALL show the busiest day type, with riders and days per year for every day type in an expandable list, and the separate ski traffic checkbox SHALL be hidden because winter weekends already carry ski traffic. While it is off, the ski traffic checkbox SHALL work as before.

Manual check: with a Denver to Breckenridge line, the busiest day is a winter weekend; turning seasons off brings back the ski checkbox.

## Decisions

- 2026-11-28: phase 1 covers the whole of Colorado (owner's choice). If tiles exceed hosting limits, cap the basemap zoom before shrinking the area.
- 2026-11-28: the app uses React with TypeScript (owner's choice).
- 2026-11-28: the app is hosted on GitHub Pages (owner's choice). WEB-015 becomes a SHALL.
- 2026-11-28: towns include all US Census places and CDPs with 2020 populations, and population can be shown as spikes (owner's request). Other countries keep OSM populations, or a global source such as GHSL later.
- 2026-11-28: terrain tiles and the elevation grid are built by the data workflow and hosted on GitHub Pages with the rest of the data, capped at zoom 12 to fit the 1 GB limit (owner's choice, from the 3D terrain analysis). External terrain tile hosts are not used, so WEB-003 is unchanged.
- 2026-11-28: the app moves to Cloudflare Pages, starting free on a `*.pages.dev` address, with region data in Cloudflare R2 and a preview per pull request (owner's choice, from the hosting and proposal storage analysis). This supersedes the GitHub Pages decision above once WEB-015's checks pass. A custom domain comes later and needs the owner's approval.
- 2026-11-28: the Cloudflare Pages project is `railsimulator`, served at https://railsimulator.pages.dev (`railsim.pages.dev` belongs to someone else). WEB-023 passed its manual check there: a range request for `data/basemap.pmtiles` returned 206, the region file loaded, a missing file returned 404, and the map rendered with data from R2.
- 2026-11-28: GitHub Pages is retired (owner's request). On https://railsimulator.pages.dev the map, existing railways and 3D terrain all loaded from R2, so WEB-015 is met. Pull request 32 got a preview at its own address, reported as a check, and that preview served the same data (WEB-024).
- 2026-11-28: population spikes scale to the places in view, so mountain towns stand out when zoomed in instead of being dwarfed by Denver (owner's choice, WEB-017).
- 2026-11-29: the view-based spike scale is reverted to a fixed scale, and a large place shows as a cluster of columns, one per 20,000 people, instead of one tall column (owner's choice, WEB-017, decision 0045).
- 2026-11-28: status sweep against the deployed site (part of T020). WEB-002 and WEB-005's map layers were checked when GitHub Pages was retired (WEB-015). On https://railsimulator.pages.dev the attribution reads "© OpenStreetMap contributors" with Protomaps and the terrain credit (WEB-004); the About panel shows the OSM date and the region file is 0.19 MB gzipped (WEB-010); the scorecard, busiest trips, four scenarios, samples, saving, share link and comments are all present (WEB-011). WEB-005's click details, WEB-006's tooltips, WEB-007 and WEB-012's dragging and inserting still need a person to try them on the map.
- 2026-12-03: R2 pruning keeps each region's newest two releases instead of the served release, the one before it and the upload, and trims every region in the bucket, not only the one built (owner's choice, WEB-027, decision 0063).
- 2026-12-05: previews move from Cloudflare's build queue to GitHub Actions with `wrangler pages deploy`, after one stuck Cloudflare build held up every other preview and a production deploy. Docs-only pull requests skip the preview, and the preview is reported as a status instead of a comment (owner's choice, WEB-024, decision 0070). WEB-024 returns to Implemented once its manual check passes.

### WEB-026 Rotating the 3D map
Status: Implemented · Verification: test

While 3D is on (WEB-018), the map SHALL rotate as well as tilt: right-drag (or Ctrl-drag) rotates and tilts, and on touch screens two fingers twist to rotate and drag up or down to tilt. Shift with the left and right arrow keys SHALL rotate the map by 15°, Shift with the up and down arrow keys SHALL tilt it by 10° within 0° to 60°, and N SHALL turn it back to north, unless the focus is in a text field. A compass button under the zoom buttons SHALL show the map's heading and turn it back to north when pressed, keeping the tilt; it SHALL be hidden on the flat map. Drawing and editing (WEB-019) SHALL work at any heading, since snapping is by screen distance and clicks are with the left button or one finger.


### WEB-027 Pruning old releases in R2
Status: Implemented · Verification: test

After a data build uploads a release to R2 (WEB-023), it SHALL keep each region's newest two releases in the bucket and delete that region's older release prefixes, so storage stays within R2's 10 GB free tier as regions grow. This applies to every region in the bucket, not only the one just built, so a region that is no longer served is trimmed too. It SHALL never delete the served prefix (read from `apps/web/data-release.json` on the default branch) or the one just uploaded, SHALL leave prefixes that are not release tags alone, and SHALL list what it deleted in the build summary. The served release is the rollback once the new upload is switched on. Decisions 0053 and 0063.

### WEB-028 Elevation grid in the browser
Status: Implemented · Verification: test

The elevation grid the app loads for grades and tunnels (DATA-006, SIM-022) SHALL stay under 12 MB for any region. The data build SHALL use the finest of 400, 300, 200, 150 and 100 points per degree whose grid over the region's bounding box has at most 8 million points (placeholders: about one byte per point compressed, from Colorado's 4.5 million points in 4.6 MB), and SHALL warn if the file still reaches 12 MB. Colorado keeps 400 per degree. Colorado with all seven neighbours (about 20.6° by 13.7°) gets 150 per degree, about 740 m north to south, which makes grades and tunnel lengths coarser. The engine reads any spacing from the file's header. Loading the grid in tiles is deferred to the global data architecture (decision 0032). Decision 0053.

### WEB-029 Several regions
Status: Implemented · Verification: test

The site SHALL serve several regions at once, so Switzerland can be added beside Colorado and its neighbours (decision 0062):
- `apps/web/data-release.json` SHALL list the served regions under `regions`, each with its id (DATA-017), display name and R2 prefix (WEB-023), and name the default region's id under `region`. The data route SHALL serve `data/<region id>/<file name>` from that region's prefix, and SHALL still serve `data/<file name>` from the default region's prefix, so older links and the static-host build (WEB-001) keep working;
- the app SHALL open the region named in the address (`?region=<id>`), or the default region if the address names none or one the site does not serve. It SHALL read the default region's files from `data/` and any other region's from `data/<region id>/`. When the site serves more than one region, it SHALL offer a region picker that reloads the app on the chosen region, keeping the rest of the address, including a proposal in the fragment, so a link opens the same place;
- proposals keep their copied coordinates (decision 0035), so a proposal opened in another region's map is scored against that region's data, and stations outside the region's bounding box are counted and reported in the Lines tab rather than dropped;
- WEB-027's pruning SHALL treat every served prefix in the list as served.

Acceptance:
- With two regions listed, `data/switzerland/region-switzerland.json` and `data/colorado-neighbours/region-colorado-neighbours.json` are each served from their own prefix, and `data/basemap.pmtiles` from the default region's.
- Opening `?region=switzerland` loads the Swiss region; choosing Colorado and its neighbours in the picker loads that region and updates the address.
- Pruning never deletes any listed prefix.

### WEB-030 Money in the region's currency
Status: Implemented · Verification: test

Each region SHALL show money in its own currency: US dollars in the US and Swiss francs in Switzerland (decision 0062). The engine SHALL keep computing in US dollars, so parameters stay comparable between regions. A region's manifest (DATA-017) SHALL give its currency code and the number of units to one US dollar, with the date of that rate and its source; the rate is a placeholder until a requirement fixes how it is refreshed. The data build SHALL copy the manifest's `currency` into the region file, and the data workflow SHALL refuse a manifest whose currency has a malformed code, rate, date or source. The app SHALL convert every amount it shows (capital cost, operating cost, revenue, cost per trip and the grade thresholds' labels) with that rate and label it with the currency: `$` before dollar amounts, as today, and the code and a space before any other, such as "CHF 1.2B". Grades stay computed in US dollars, so a proposal gets the same grade in every currency. A region without a currency, or with a malformed one, SHALL show US dollars, as today.

Acceptance:
- A US region shows "$1.2B" for a capital cost of 1,200 million dollars, as today.
- With a rate of 0.80 francs to the dollar, the same cost shows "CHF 960M".

### WEB-031 Scoring in the background
Status: Implemented · Verification: test

When a region has today's services (SVC-008), the app SHALL score the baseline and the proposal in a Web Worker, so the map shows and can be panned, zoomed and drawn on while scoring runs (decision 0064). The worker SHALL receive the region and its elevation grid once, and the baseline only when it or the scoring options change; each edit sends only the proposal's lines. While a scorecard is being worked out, the app SHALL keep showing the last one with a note that it is updating, and before the first one arrives it SHALL say that today's services are being scored. When several edits arrive while the worker is busy, it SHALL score only the newest, and the app SHALL ignore any result older than the one it shows. Results SHALL be the same as scoring on the page. A region without today's services SHALL keep scoring on the page, since its scorecard takes milliseconds (WEB-013).

Acceptance:
- Scoring a request in the worker gives the same result as `network()` on the page.
- Of several requests sent while the worker is busy, only the newest is scored.
- With the Swiss data, the map shows and responds while today's services are scored.
