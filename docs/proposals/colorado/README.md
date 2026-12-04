# Connecting Colorado

A draft proposal that connects Colorado's communities by rail and bus rapid transit: [colorado-statewide.json](colorado-statewide.json). It has 11 lines, draws 102,400 new riders a day, costs $41.0B to build and comes to $41 a trip over its life, which is a D.

Open it in the simulator from [links.md](links.md), or from the proposal list in the Share tab. The file uses the current proposal format (SHR-001) with one station per text line. Like every proposal, it stores copied coordinates only (decision 0035) and is CC BY-SA 4.0 (decision 0036). The Summit County and central mountains drafts that came before it were removed on 29 November 2026 (decision 0051); the statewide draft holds all their lines.

**Every figure here is a placeholder.** The engine's costs, speeds and demand model are not yet calibrated (SIM-017, spec 007), so the figures compare options with each other; they are not forecasts. They come from the engine in this commit, with the data release `data-colorado-20261127` and its elevation grid, plus the curated commuters, parking minutes and Snowmass visitors of decision 0055, which reach the app with the next data build, seasons on (CAL-004), shared catchments (SIM-034), and today's services plus East Colfax Bus Rapid Transit, which is under construction, plus RFTA's and Bustang's buses (SIM-040), as the baseline (SVC-018, decisions 0044 and 0054): "new riders" is the whole network's riders with the proposal minus without it.

## The network

Following the brief (high speed between cities, regional rail between towns, trams in cities, bus rapid transit where a tram would have too little to carry):

| Line | Mode | Route | km | Time | Build cost | Riders per day |
| --- | --- | --- | --- | --- | --- | --- |
| Front Range high speed | High speed, every 30 min | Fort Collins, Loveland, Longmont, Boulder, Denver Union Station, Castle Rock, Colorado Springs, Pueblo | 291 | 1 h 41 | $21.1B | 80,000 |
| Greeley regional | Regional, every 30 min | Greeley, Brighton, Denver Union Station, on the UP Greeley Subdivision | 97 | 52 min | $0.9B | 11,200 |
| Colorado Springs tram | Tram, every 10 min | Manitou Springs, Old Colorado City, downtown, Citadel | 16 | 24 min | $1.0B | 6,900 |
| College Avenue tram | Tram, every 10 min | Old Town Fort Collins to Harmony Road | 8 | 15 min | $0.3B | 2,100 |
| Boulder tram | Tram, every 10 min | Pearl Street, the university, Boulder Junction | 5 | 9 min | $0.2B | 1,500 |
| I-70 Mountain Rail | Regional, hourly | Denver Union Station, Golden, Idaho Springs, Georgetown, Silverthorne, Frisco, Copper Mountain, Vail, Avon, Edwards, Eagle, Eagle County Airport, Gypsum, Glenwood Springs | 312 | 3 h 45 | $13.0B | 8,000 |
| Roaring Fork BRT | Bus rapid transit, every 15 min | Glenwood Springs, Carbondale, El Jebel, Basalt, Brush Creek, Aspen, along CO 82 | 75 | 1 h 01 | $1.2B | 2,400 |
| Snowmass BRT | Bus rapid transit, every 15 min | Snowmass Village, Brush Creek, Aspen, along Brush Creek Road and CO 82 | 18 | 15 min | $0.4B | 700 |
| Blue River BRT | Bus rapid transit, every 15 min | Breckenridge, Farmers Korner, Frisco, Silverthorne, along CO 9 | 24 | 21 min | $0.6B | 1,200 |
| Snake River BRT | Bus rapid transit, every 15 min | Silverthorne, Dillon, Keystone, along US 6 | 13 | 12 min | $0.3B | 600 |

The network draws 102,400 new riders a day for $41.0B and grades D ($41 a trip), with fares covering 88% of running costs. The Front Range line carries most of the riders: scored on its own it is a B ($15 a trip). The mountain lines are F on their own ($121 to $259 a trip) and pull the network down.

### The mountain lines

The ski towns are linked to Denver by I-70, not by rail; today's only mountain passenger train is the California Zephyr through the Moffat Tunnel. I-70 Mountain Rail is 312 km with 59 km of tunnel in the model. How the terrain shaped it:
- **Under the Continental Divide** the line leaves Georgetown through Silver Plume and Bakerville, then takes a base tunnel to Silverthorne, about 30 km in the model. Going over Loveland Pass at 3% gave as much viaduct as tunnel and a longer route.
- **Vail Pass** is drawn on the surface. The model gives about 24 km of viaduct where Black Gore Creek drops faster than 3%; a tunnel is the obvious variant to test.
- **The valleys** (Clear Creek, Tenmile Canyon, Eagle River) were routed along the valley floors with a least-cost path on the elevation grid, then simplified to the planner's bend points. Glenwood Canyon is drawn by hand along I-70 and the river, because the elevation grid is too coarse to see the canyon floor, so its tunnel and viaduct figures are overstated.
- **Regional rail, not high speed.** High speed allows 3.5% but needs gentle curves and pays more per km; over the Divide it would add tunnel and save little time.

Summit County's towns sit in one Y-shaped valley around Dillon Reservoir, at 2,700 to 3,000 m. The Blue River and Snake River BRT lines cover it and meet I-70 rail at Silverthorne. On their own they are too small for the model, but they gain riders as the local half of the I-70 line. Trams on the same roads would cost about three times as much for about 200 more riders a day. The Roaring Fork BRT does the same job for Aspen and the Roaring Fork Valley from Glenwood Springs.

Tested and left out in the mountains: a Moffat Tunnel regional train to Winter Park and Granby (65 riders a day for $3.8B, since the Zephyr already serves the same stations) and a Tennessee Pass link from Leadville to Avon on the dormant line (30 riders a day). Park County (Fairplay) has no realistic rail route to Summit: Hoosier Pass is 3,500 m, and the county is better served by bus to Breckenridge.

### Changes after review

The first version of this draft drew 99,600 riders for $39.5B and graded D ($43 a trip). Each option below was scored by changing one thing in the full network; the kept ones were then combined, which gave a C ($29 a trip). Patrick then asked for the Glenwood Springs and Aspen changes below, which bring it back to D.

| Change | Riders per day | Cost per trip | Kept? |
| --- | --- | --- | --- |
| Greeley every 30 minutes instead of hourly | +4,200 | −$1.3 | Yes |
| Drop the Roaring Fork and Western Slope line (660 riders for $3.0B) | −700 | −$4.9 | Yes |
| Drop the Colfax tram, which East Colfax BRT already covers | +500 | −$2.4 | Yes |
| Summit trams as bus rapid transit, on the same streets | −200 | −$3.2 | Yes |
| End I-70 rail at Eagle County Airport, without Gypsum and Glenwood Canyon | −400 | −$1.7 | Yes, then reversed (see below) |
| Start the Snake River line at Frisco, since I-70 rail already serves Copper Mountain | about 0 | −$0.5 | Yes, later moved to Silverthorne (see below) |
| I-70 every 30 minutes | +4,700 | +$0.8 in the final network | No, it tips the network back to D. Worth adding if the costs come down |
| Front Range every 20 minutes | +8,700 | +$1.1 in the combination | No, for the same reason. It's the best way to add riders |
| Roaring Fork only, Aspen to Glenwood Springs | −400 | −$2.7 | No, dropping the whole line saves more |
| End I-70 rail at Avon or at Frisco | −1,300 or −2,200 | −$2.2 or −$6.0 | No, it leaves Eagle County unserved |
| Drop the Snake River line entirely | −400 | −$0.5 | No, it is Keystone's only link |
| Colorado Springs tram or College Avenue tram as BRT | −800 or −400 | under $0.5 better | No |
| Drop the College Avenue or Boulder tram | −1,400 or −600 | no change | No, although MAX overstates College Avenue (see below) |
| Drop the Greeley line | −7,600 | +$2.6 | No |

### Glenwood Springs and Aspen

Patrick asked to extend I-70 rail back to Glenwood Springs and to add a bus rapid transit line from Glenwood Springs to Aspen. The extension reuses the hand-drawn Glenwood Canyon route. The BRT follows CO 82, with bend points from a shortest path along the road in the base map, and stops at Glenwood Springs (the I-70 station), Carbondale (at CO 133), El Jebel, Basalt and Aspen.

| Network | Riders per day | Build cost | Cost per trip | Grade |
| --- | --- | --- | --- | --- |
| Before (I-70 to Eagle County Airport, no BRT) | 102,990 | $30.2B | $28.9 | C |
| I-70 to Glenwood Springs only | 103,350 | $31.7B | $30.6 | D |
| Roaring Fork BRT only | 103,930 | $31.4B | $30.7 | D |
| Both, as drafted | 104,300 | $32.9B | $32.3 | D |

Together they add about 1,300 riders a day for $2.7B, and the network drops from C to D. On its own the BRT draws about 950 riders a day at $221 a trip. RFTA's VelociRFTA buses already run on CO 82 and are not in the baseline, so the model overstates what the BRT adds. Grand Junction stays unserved.

### Existing railways and the 200 m test

Patrick asked whether the lines reuse existing rights of way, and whether the Greeley line follows the Union Pacific track. It did not: it was drawn on average 2.7 km from the track, yet the engine counted 82% of it as reuse, because any railway within 3 km counted. The engine now counts a railway only within 200 m of the drawn path, and a line can declare its right of way: on an existing railway, a new alignment, or beside a road (SIM-041, decision 0065). The line card's Follow railways button redraws a line along the railways in the map data (UI-025). The Greeley line now follows the UP Greeley Subdivision this way.

| Step | Riders per day | Build cost | Cost per trip | Grade | Greeley | Front Range | I-70 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Before: 3 km test, RFTA and Bustang buses in the baseline | 102,925 | $33.2B | $33.5 | D | $1.0B | $15.2B | $13.2B |
| 200 m test, lines as drawn | 102,925 | $42.1B | $42.0 | D | $1.9B | $21.1B | $15.1B |
| Greeley follows the UP Greeley Subdivision, as drafted | 102,374 | $41.0B | $41.4 | D | $0.9B | $21.1B | $15.1B |

Following the railway makes Greeley 7 km longer and 4 minutes slower, so it loses about 550 riders but costs $1.0B less than as drawn. The Front Range line was left on its own alignment: following the freight railways would cut its cost to $12.7B, but it would be 7 minutes slower and lose 3,700 riders a day, and a 300 km/h line cannot use freight track's curves. That makes $21.1B its honest new-build price in the model. Most of I-70 has no railway to follow; only the Eagle Valley and Glenwood Canyon stretches do, and they were already drawn on the track.

### Roaring Fork demand

Patrick judged the Roaring Fork BRT's 949 riders a day too low. RFTA's VelociRFTA buses on the same road carried about 3,100 a day in 2025. Four gaps in the model explained most of the difference, and decision 0055 fixed them:

- **Buses crawled on the highway.** Every BRT ran at 50 km/h, its city speed, so Glenwood Springs to Aspen took 94 minutes. RFTA publishes "about one hour". Outside cities buses now run at 80 km/h, which gives 61 minutes (SIM-037).
- **No commuters.** The Aspen to Snowmass area takes in about 7,500 workers a day from down the valley, and Glenwood Springs about 2,400 (Greater Roaring Fork Regional Housing Study). The gravity model only counted residents and visitors. It now adds these commuters, spread over the valley towns they live in (SIM-038).
- **Free parking in Aspen.** Car trips into Aspen now take 15 extra minutes to park, and trips into Snowmass Village 10 (SIM-039).
- **No Snowmass.** Snowmass Village got a visitor multiplier of 6, like Copper Mountain. A Snowmass BRT now meets the Roaring Fork BRT at the Brush Creek park and ride, a new stop.

| Step | Riders per day | Build cost | Cost per trip | Grade | Roaring Fork BRT |
| --- | --- | --- | --- | --- | --- |
| Before | 104,297 | $32.9B | $32.3 | D | 948 |
| Buses at highway speed outside cities | 104,720 | $32.9B | $32.2 | D | 1,127 |
| Plus commuters, parking and Snowmass visitors | 106,553 | $32.9B | $31.5 | D | 2,853 |
| Plus the Brush Creek stop and the Snowmass BRT, as drafted | 107,625 | $33.3B | $31.7 | D | 3,420 |

The Roaring Fork and Snowmass lines now draw about 4,500 riders a day between them. That is against about 3,100 on VelociRFTA and 2,500 on RFTA's local valley route in 2025. The faster buses also lift the Blue River and Snake River lines. RFTA's buses were not yet in the baseline for these figures. With RFTA and Bustang in the baseline (SIM-040), the Roaring Fork BRT carries 2,446 riders a day and the Snowmass BRT 721, and the network counts only riders beyond today's buses.

### Summit County lines along the highways

Patrick suggested that the Blue River line follow CO 9 and the Snake River line follow US 6. The lines had been drawn by hand along Dillon Dam Road, and Farmers Korner sat 2.7 km west of CO 9, in the forest. Now:

- **Blue River:** Breckenridge, Farmers Korner (moved onto CO 9 at Swan Mountain Road), Frisco, then beside I-70 and CO 9 to Silverthorne. It no longer stops at Dillon.
- **Snake River:** Silverthorne, Dillon and Keystone along US 6. Silverthorne is the change with the Blue River line and I-70 rail.

The highway routes lose about 80 riders a day (103,070 to 102,990), which is within the model's noise, and save $0.1B, so the cost per trip falls from $29.1 to $28.9. Starting the Snake River BRT at Frisco instead, sharing I-70 with the Blue River BRT, gained 20 riders but cost more per trip ($29.2), so it was not kept.

**Why the Colfax tram went.** RTD is building East Colfax Bus Rapid Transit on the same street, every 4 minutes, and it is in the baseline. The tram carried 15,400 riders a day, but almost all of them would have taken the buses: on its own it changed the network's riders by about −1,200 a day. The small loss is a model artefact: shared catchments (SIM-034) split people between nearby stops by walking time alone, so the every-8-minutes tram took people from the every-4-minutes BRT. A tram on Colfax is worth testing only as a replacement for the BRT, which the model cannot yet express (SHR-015).

Tested and left out, because the model gives them very few riders for their cost: the Moffat line extended to Steamboat Springs and Craig (174 a day, $8.3B), Pueblo to Avon through the Arkansas Valley and over Tennessee Pass (350 a day, $5.5B), and Pueblo to Trinidad (170 a day, $2.4B). These run on existing or dormant track, so they are better tested as extra trips on existing services (SHR-015) once proposals can change those.

## Why these places, routes and frequencies

The places, tram streets and frequencies in the statewide draft are Claude's judgement. Nobody's plan was copied, and Patrick has not chosen any of them. This section gives the reasoning behind the first version, what was tested, and how sure each call is. The changes made after review are listed under "Changes after review" above; notes below mark the calls they reversed. Populations are 2020 Census figures from the data release. The model figures are placeholders, as above, and come from varying one line at a time in the full network.

### Which places to connect

| Call | Reasoning | Confidence |
| --- | --- | --- |
| A Front Range spine from Fort Collins to Pueblo | Most of Colorado's people live in a 300 km strip along I-25. The line's eight stations are eight of the state's twenty largest places: Denver (716,000), Colorado Springs (479,000), Fort Collins (170,000), Pueblo (112,000), Boulder (108,000), Longmont (99,000), Loveland (76,000) and Castle Rock (73,000). Trips between them are 50 to 150 km, the distance where high speed rail beats the car. The Front Range Passenger Rail District is studying the same end points, but on existing freight track at conventional speed. That cheaper option is worth scoring against this one. | High |
| North of Denver by Boulder and Longmont, not along I-25 | Boulder and Longmont together have 207,000 people, and RTD's unbuilt Northwest Rail line already plans for this corridor. The I-25 towns between Denver and Fort Collins are smaller. The I-25 route is shorter, though, and it was not scored. | Medium. Test the I-25 variant |
| No high speed stops in Denver's suburbs | Aurora (386,000), Thornton, Arvada and Westminster are large, but they are 10 to 20 km from Union Station and RTD's light rail and commuter rail already serve them. Stopping a high speed train every 15 km would lose most of its speed. | Medium |
| Greeley by regional rail on the Union Pacific line | Greeley (109,000) is the largest city off the spine. Union Pacific's Greeley Subdivision already runs there by Brighton, so in the model an upgrade costs about $0.9B, against several billion for a new high speed branch. | Medium |
| The I-70 mountain line | The ski towns are small (Breckenridge 5,100, Vail 4,800), but they draw visitors and workers from Denver, and I-70 is the state's best-known congestion problem. CDOT's I-70 Mountain Corridor decision of 2011 keeps room for a future transit system, and CDOT's 2014 study looked at a guideway along it. In the model the line only pays for itself as part of the network (F alone). | Low to medium |
| Roaring Fork and Western Slope | Grand Junction (66,000) is the largest place west of the Divide, and RFTA owns the old railway corridor from Glenwood Springs up the Roaring Fork Valley. But the line draws only 660 riders a day. RFTA's VelociRFTA bus rapid transit on Highway 82 and Bustang's I-70 coaches already serve these trips, and they are not in the model's baseline. | Low. It was included for coverage, not on the numbers. **Dropped after review; Patrick then added Glenwood Springs to Aspen back as bus rapid transit** |
| Lines left out | Steamboat and Craig, the Arkansas Valley over Tennessee Pass, and Pueblo to Trinidad were each scored and drew 170 to 350 riders a day for $2.4B to $8.3B (see above). Places such as Durango, Montrose and Sterling (14,000 to 20,000 each) were not tried: they are far from the network and small. | High for the left-out lines on these figures |

### The tram routes

The trams have two jobs: carry people along a city's busiest street, and bring them to the Front Range station. The streets were chosen from general knowledge of each city's main streets and destinations. **No ridership counts were checked, and no alternative streets were scored.**

- **Colfax Avenue:** Colfax is historically Denver's busiest bus corridor and was once a streetcar line, so it was the obvious first tram. RTD has since started building East Colfax BRT on the same street, so the tram now adds nothing in the model (see above). Today, a Colfax tram only makes sense as a later upgrade of the BRT. **Dropped after review.**
- **College Avenue, Fort Collins:** College Avenue is the city's main north to south street, from Old Town past Colorado State University to the shops at Harmony Road. **Transfort's MAX bus rapid transit has run on the parallel Mason corridor, a few blocks away, since 2014.** MAX is not in the baseline, so the model overstates this tram the same way it overstated Colfax before the BRT was added. Treat its 2,100 riders a day as an upper bound.
- **Colorado Springs:** Colorado Avenue and Platte Avenue run east to west from Manitou Springs (where the Pikes Peak Cog Railway starts) through Old Colorado City and downtown to the Citadel mall. That links the tourist west end to downtown and the east side. A north to south route along Nevada Avenue or Academy Boulevard would cover more of the city's growth and is the main untested alternative.
- **Boulder:** The tram links Pearl Street and the university with Boulder Junction, where RTD's Northwest Rail station would be. The Front Range station sits at Boulder's census centre point near the university, within 2 km of every tram stop, so riders reach it under SIM-036. Putting the high speed station at Boulder Junction instead is an untested alternative. The Flatiron Flyer buses on US 36 are not in the baseline either.

Confidence: low for the street choices, and low for College Avenue in particular because of MAX. The model's figures here mostly measure how many people live near the stops.

### The frequencies

| Line | Chosen | Model test (whole network's new riders, cost per trip) | Reasoning and confidence |
| --- | --- | --- | --- |
| Front Range high speed | High speed, every 30 min | Fort Collins, Loveland, Longmont, Boulder, Denver Union Station, Castle Rock, Colorado Springs, Pueblo | 291 | 1 h 41 | $21.1B | 80,000 |
| Greeley regional | Regional, every 30 min | Greeley, Brighton, Denver Union Station, on the UP Greeley Subdivision | 97 | 52 min | $0.9B | 11,200 |
| I-70 Mountain Rail | Regional, hourly | Denver Union Station, Golden, Idaho Springs, Georgetown, Silverthorne, Frisco, Copper Mountain, Vail, Avon, Edwards, Eagle, Eagle County Airport, Gypsum, Glenwood Springs | 312 | 3 h 45 | $15.1B | 7,300 |
| Roaring Fork and Western Slope | Hourly | Under 1,000 riders a day at any frequency | Frequency does not rescue this line. |
| City trams | Every 8 to 10 min | Every 5 or 15 minutes changes the network by about +1,900 to −1,000 riders and the cost per trip by under $1 | European trams on main streets usually run every 5 to 10 minutes. The model is nearly indifferent across that range, so this is a guess that does little harm either way. Colfax was set to 8 minutes as the busiest street. |
| Summit trams (now BRT) | Every 15 min | 7.5 min: 1,200 riders alone. 15 min: 900. 30 min: 700 | Every 15 minutes on each tram gives every 7 to 8 minutes on the shared Frisco to Dillon stretch. Resort bus systems such as Summit Stage run less often, so this is generous. |

In short: the Front Range spine, the line left out and the 30 minute high speed service rest on the population figures and the model. The tram streets, the Western Slope line and the hourly I-70 and Greeley services are guesses, and two of them had evidence against them: College Avenue duplicates MAX, and Greeley does better every 30 minutes. The review changed Greeley and dropped the Western Slope line; College Avenue stays, with its figure treated as an upper bound.

## What the model is missing

Four things surfaced while drafting these; three are now fixed:

1. **Interchanges with today's services did not survive import.** The engine joined a proposal station to a station of today's services only by OSM id, and import keeps only town ids (SHR-003). A proposal station on Denver Union Station then counted as a separate station that split Union Station's catchment, and the mountains proposal *lost* 3,900 riders a day. The engine now joins a station to one of today's within 25 m (SIM-035, decision 0039), so the figures above hold after import too.
2. **SIM-022 mixed metres and kilometres.** The track-fitting step applied the maximum grade to distances in kilometres and heights in metres, so on real terrain almost every mountain line came out as tunnel (Castle Rock to Colorado Springs was 57 km of tunnel in 60). Fixed in pull request #47.
3. **A station could lower the network's riders.** Shared catchments (SIM-034) split a town's people between the stations near it by access time alone, so a city tram whose stops sat near a Front Range station, but not on it, took some of the town's people and stranded them: they could no longer reach Denver. Adding the Boulder tram cut Front Range riders by 11,000 a day, and the statewide network drew fewer riders than the Front Range line alone. Riders can now start or finish at any station within 2 km of theirs (SIM-036, decision 0040), so adding a line no longer loses riders. This also raises today's services from 112,000 to 142,000 riders a day in the model, which calibration (spec 007) should check.
4. **Existing tunnels are priced as new.** A line through the Moffat Tunnel or along the Zephyr's route pays for its tunnels again. Upgrades of existing track are cheaper in the model (SIM-003), but tunnels are not.

## How these were made

Stations are census places from the data release, or points placed by hand (tram stops, Denver Union Station, Farmers Korner). A station within 1 km of a station of today's services takes that station's coordinates, so the engine joins them as one interchange (SIM-035). Mountain lines got their bend points from a least-cost path on the elevation grid that penalises grades above 60% of the mode's maximum and climbing, simplified to at most 20 points per segment (SIM-021). Those weights are placeholders. The Divide tunnel, the Moffat Tunnel and Glenwood Canyon were drawn by hand. The bus rapid transit lines follow CO 9, I-70, US 6 and CO 82: their bend points come from a shortest path along those roads in the data release's base map (OpenStreetMap), simplified the same way. Decision 0038 records the first choices; decisions 0048 to 0051 record the review, the highway routes, Glenwood Springs and Aspen, and the removal of the smaller drafts; decision 0055 records the Roaring Fork demand fixes and the Snowmass line.
