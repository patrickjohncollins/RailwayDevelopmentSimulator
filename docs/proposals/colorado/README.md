# Connecting Colorado: proposals at three scales

Three draft proposals that connect Colorado's communities by rail, each building on the one before:

| Scale | File | Lines | New riders per day | Build cost | Lifetime cost per trip | Grade |
| --- | --- | --- | --- | --- | --- | --- |
| Summit County | [summit-county.json](summit-county.json) | 2 trams | 1,300 | $4.4B | $403 | F |
| Summit and its neighbours | [central-mountains.json](central-mountains.json) | 2 trams, I-70 Mountain Rail | 5,600 | $17.3B | $373 | F |
| Colorado | [colorado-statewide.json](colorado-statewide.json) | 9 lines | 59,700 | $39.5B | $84 | F |

Open them in the simulator from [links.md](links.md). Files use the current proposal format (SHR-001) with one station per text line. Like every proposal, they store copied coordinates only (decision 0035) and are CC BY-SA 4.0 (decision 0036).

**Every figure here is a placeholder.** The engine's costs, speeds and demand model are not yet calibrated (SIM-017, spec 007), so the figures compare options with each other; they are not forecasts. They come from the engine in this commit, with the data release `data-colorado-20261127` and its elevation grid, seasons on (CAL-004), shared catchments (SIM-034), and today's services as the baseline: "new riders" is the whole network's riders with the proposal minus without it.

## Summit County

Summit County's towns sit in one Y-shaped valley around Dillon Reservoir, at 2,700 to 3,000 m. Two trams cover it, sharing Frisco to Dillon by Dillon Dam Road, so that stretch gets a tram every 7 to 8 minutes:

- **Blue River tram:** Breckenridge, Farmers Korner, Frisco, Dillon, Silverthorne (25 km, 34 min, every 15 min).
- **Tenmile and Snake River tram:** Copper Mountain, Frisco, Dillon, Keystone (30 km, 38 min, every 15 min).

Tram suits the steep grades (7% allowed) and short distances. On its own the county is too small for the model: 1,300 riders a day at about $80M per km. The trams earn their place as the local half of the I-70 line, where they gain riders.

## Summit and its neighbours

The neighbouring counties (Clear Creek, Eagle, Lake, Grand, Park) are linked to Summit by I-70, not by rail. Today's only mountain passenger train is the California Zephyr through the Moffat Tunnel and Grand County. The proposal adds:

- **I-70 Mountain Rail** (regional, hourly, 18 hours a day): Denver Union Station, Golden, Idaho Springs, Georgetown, Silverthorne, Frisco, Copper Mountain, Vail, Avon, Edwards, Eagle, Eagle County Airport, Gypsum, Glenwood Springs. 312 km, 3 h 45 min end to end, 59 km of tunnel, $13.0B, about 4,500 riders a day.

How the terrain shaped it:
- **Under the Continental Divide** the line leaves Georgetown through Silver Plume and Bakerville, then takes a base tunnel to Silverthorne, about 30 km in the model. Going over Loveland Pass at 3% gave as much viaduct as tunnel and a longer route.
- **Vail Pass** is drawn on the surface. The model gives about 24 km of viaduct where Black Gore Creek drops faster than 3%; a tunnel is the obvious variant to test.
- **The valleys** (Clear Creek, Tenmile Canyon, Eagle River) were routed along the valley floors with a least-cost path on the elevation grid, then simplified to the planner's bend points. Glenwood Canyon is drawn by hand along I-70 and the river, because the elevation grid is too coarse to see the canyon floor, so its tunnel and viaduct figures are overstated.
- **Regional rail, not high speed.** High speed allows 3.5% but needs gentle curves and pays more per km; over the Divide it would add tunnel and save little time.

Tested and left out at this scale: a Moffat Tunnel regional train to Winter Park and Granby (37 riders a day for $3.8B, since the Zephyr already serves the same stations) and a Tennessee Pass link from Leadville to Avon on the dormant line (30 riders a day). Park County (Fairplay) has no realistic rail route to Summit: Hoosier Pass is 3,500 m, and the county is better served by bus to Breckenridge.

## Colorado

Following the brief (high speed between cities, regional rail between towns, trams in cities), the statewide proposal keeps the mountain lines and adds:

| Line | Mode | Route | km | Time | Build cost | Riders per day |
| --- | --- | --- | --- | --- | --- | --- |
| Front Range high speed | High speed, every 30 min | Fort Collins, Loveland, Longmont, Boulder, Denver Union Station, Castle Rock, Colorado Springs, Pueblo | 291 | 1 h 41 | $15.4B | 36,100 |
| Greeley regional | Regional, hourly | Greeley, Brighton, Denver Union Station, on the UP Greeley Subdivision | 90 | 48 min | $0.9B | 5,000 |
| Roaring Fork and Western Slope | Regional, hourly | Aspen, Basalt, Carbondale, Glenwood Springs, New Castle, Rifle, Parachute, Grand Junction | 236 | 2 h 20 | $3.0B | 640 |
| Colfax Avenue tram | Tram, every 8 min | Lakewood (Wadsworth) to Anschutz Medical Campus along Colfax | 25 | 36 min | $1.3B | 20,500 |
| Colorado Springs tram | Tram, every 10 min | Manitou Springs, Old Colorado City, downtown, Citadel | 16 | 24 min | $1.0B | 4,200 |
| College Avenue tram | Tram, every 10 min | Old Town Fort Collins to Harmony Road | 8 | 15 min | $0.3B | 2,100 |
| Boulder tram | Tram, every 10 min | Pearl Street, the university, Boulder Junction | 5 | 9 min | $0.2B | 1,500 |
| I-70 Mountain Rail and the Summit trams | as above | | | | $17.3B | 7,200 |

With the cities connected, the mountain lines pick up riders too (I-70 rises from 4,500 to 5,500 a day), and cost per trip falls from $373 to $84 with fares covering 40% of running costs. The Front Range line and the Colfax tram carry most of the riders.

Tested and left out, because the model gives them very few riders for their cost: the Moffat line extended to Steamboat Springs and Craig (116 a day, $8.3B), Pueblo to Avon through the Arkansas Valley and over Tennessee Pass (260 a day, $5.5B), and Pueblo to Trinidad (105 a day, $2.4B). These run on existing or dormant track, so they are better tested as extra trips on existing services (SHR-015) once proposals can change those.

## What the model is missing

Three things surfaced while drafting these, and they matter more than any single line:

1. **Interchanges with today's services do not survive import.** The engine joins a proposal station to a station of today's services only by OSM id, and import keeps only town ids (SHR-003), while decision 0035 rules out storing map references at all. A proposal station placed on Denver Union Station then counts as a separate station that splits Union Station's catchment, so the network loses riders. Scored that way, the mountains proposal *loses* 3,900 riders a day and the statewide one gains only 10,500. The figures above join stations at exactly the same coordinates, which is what drawing in the app does today. Joining proposal stations to baseline stations by coordinates (for example within 25 m, as SHR-025 already does for merging) would fix it.
2. **SIM-022 mixed metres and kilometres.** The track-fitting step applied the maximum grade to distances in kilometres and heights in metres, so on real terrain almost every mountain line came out as tunnel (Castle Rock to Colorado Springs was 57 km of tunnel in 60). The same pull request fixes it and adds a test; until it is deployed, the live site prices these lines much higher.
3. **Existing tunnels are priced as new.** A line through the Moffat Tunnel or along the Zephyr's route pays for its tunnels again. Upgrades of existing track are cheaper in the model (SIM-003), but tunnels are not.

## How these were made

Stations are census places from the data release, or points placed by hand (tram stops, Denver Union Station, Farmers Korner). A station within 1 km of a station of today's services takes that station's coordinates, so it is the same interchange. Mountain lines got their bend points from a least-cost path on the elevation grid that penalises grades above 60% of the mode's maximum and climbing, simplified to at most 20 points per segment (SIM-021). Those weights are placeholders. The Divide tunnel, the Moffat Tunnel, Glenwood Canyon and the Summit tram routes were drawn by hand. Decision 0037 records the choices and what is still open.
