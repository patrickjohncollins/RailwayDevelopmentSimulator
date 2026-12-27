# 008 Construction and operations interface

Status: Implemented in part (UI-001 to UI-008 and UI-013 to UI-022 are built; UI-009 to UI-012 are Draft)
Owner: Patrick
Related: constitution principles 2, 4, 5, 6 and 9; specs 001 (SIM-003 to SIM-008, SIM-012), 002 (MAP-003 to MAP-008, MAP-012), 003 (SHR-001, SHR-002), 005 (WEB-012, WEB-014, WEB-016), 007 (CAL-004)

## Purpose

Building a line should feel like a game: pick a tool, see what the next click costs and whether it works before committing, then click anything on the map to learn about it. This spec borrows interaction patterns from the train game OpenTTD (construction tool bar, cost preview, errors at the cursor, station and vehicle windows, catchment highlight, orders and timetables) and adapts them to a planning tool on a real map.

Background: the "What to borrow from OpenTTD's interface" note (28 Nov 2026) and the "Railway Simulator UI Review" (29 Nov 2026), which also drew on Mini Metro, Cities: Skylines, Transport Fever 2, NIMBY Rails, Remix and Conveyal. UI-013 to UI-022 come from that review.

## Scope

In scope:
- a tool bar on the map with keyboard shortcuts;
- previews and warnings at the cursor while drawing;
- station and line cards opened from the map;
- a catchment preview while placing a station;
- a service window per line for its operating plan;
- the layout around the map: a heads-up strip, a tabbed side panel, a bottom sheet on phones, a grouped legend and a first-run screen;
- results that separate today's network from what the proposal changes.

Out of scope:
- OpenTTD's art, graphics, sounds, window style or any other part of its look; only interaction ideas are borrowed;
- track-level signalling and freight;
- a running clock that changes results (results stay steady-state, SIM-016).

## Parameter status

The 600 px and 900 px breakpoints, the bottom sheet heights (UI-020), the town population cut-off at low zoom (UI-018), the 250 ms hover delay, the minimum station spacings (UI-003) and the catchment radii are **placeholders** until checked with users or cited sources.

## Requirements

### UI-001 Map tool bar
Status: Implemented · Verification: manual

The web app SHALL show a tool bar on the map with these tools and keys: Select (V), High speed line (1), Regional line (2), Tram line (3), Bus rapid transit line (4), Add station (S), Bend point (B) and Remove (Delete). The active tool SHALL stay active until another is chosen or Escape returns to Select. Keys SHALL be ignored while a text field has focus. From 900 px wide the tool bar SHALL be a column along the map's left edge, so the top edge is free for the heads-up strip (UI-013); under 900 px wide (placeholder) it SHALL be a row along the bottom of the map, above the bottom sheet (UI-020). The side panel SHALL NOT repeat the line tools (UI-014). Every tool SHALL have a visible label or tooltip naming it and its key (WEB-014). With a line tool, a click starts a new line of that mode; Enter finishes it and the next click starts another. Add station, Bend point and Remove work on the selected line: Add station inserts a station where the line is clicked or adds one at its end, Bend point adds a bend where the line is clicked, and Remove deletes the station or bend point clicked, each as one undoable step. With no line selected, a click on a line selects it.

Acceptance:
- Given the Select tool, when the user presses 2, then the Regional line tool is active and the next map click starts a regional line.
- Given the comment box has focus, when the user types 1, then no tool changes.

### UI-002 Cost preview at the cursor
Status: Implemented · Verification: test

While a line is being drawn, the app SHALL show beside the cursor the segment from the last station to the cursor: length in km, run time in minutes, steepest grade in percent, tunnel and viaduct length in km and construction cost, computed with the same engine functions as committed segments (SIM-003 to SIM-007), plus the line's total cost if the click were committed. The preview SHALL NOT change the proposal or the undo history.

Acceptance:
- Given a line with one station, when the cursor rests on a point, then the preview's cost equals the cost the line detail shows after clicking that point.

### UI-003 Limit warnings at the cursor
Status: Implemented · Verification: test

When the previewed segment breaks a mode limit, the preview SHALL name the limit with both the value and the limit, in plain words. The limits are:

- the mode's maximum grade (SIM-004): with the terrain index, "Grade 4.8%, regional limit 3.0%: needs 4.8 km of tunnel"; with real elevation (SIM-022), where the fitted track never exceeds the limit, "Ground too steep for the regional limit of 3.0%: needs 2.1 km of tunnel and 0.4 km of viaduct";
- a minimum distance between neighbouring stations, placeholders of 15 km for high speed, 2 km for regional and 300 m for tram: "Stations 4.3 km apart, high speed minimum 15.0 km".
 A warning SHALL NOT block the click: the user may still build, and the line detail SHALL keep showing the warning.

### UI-004 Station card
Status: Implemented · Verification: manual

Clicking a station with the Select tool SHALL select its line and open a card showing: its name; the lines and modes that call there, each opening its line card; whether riders can change lines there (SIM-009 transfer); trips per day to and from it, summed over the station pairs of SIM-011 in both directions; the station's construction cost, one platform per calling line (SIM-008); its catchment (UI-006) for the widest-reaching mode that calls there; and comments pinned to it (SHR-006). At most one card SHALL be pinned on the map at a time; opening another replaces it. Escape or a close button SHALL close it.

Acceptance:
- Given two lines that share a station, when the user clicks it, then the card lists both lines and says riders can change there.

### UI-005 Line card
Status: Implemented · Verification: manual

Clicking a line that is not selected, with the Select tool, SHALL select it and open a line card showing its mode, length, stations, end-to-end time, daily riders, capital cost, operating cost per year, trains needed, headway and round trip time (SIM-008), its stations in order, each opening its station card, its limit warnings summarised (UI-021) and comments pinned to it. The line card is the one home for a line (UI-014): it SHALL also hold the line's editable name, its height profile (WEB-021), its segment table (MAP-007) and buttons to open the service window (UI-007), add stations at the end, remove the last station and delete the line. Choosing a line in the side panel's list SHALL open its card. The card follows the one-card rule of UI-004.

### UI-006 Catchment preview
Status: Implemented · Verification: test

While drawing a line, with a line tool, or with the Add station tool and a line selected, the app SHALL draw a circle of the mode's catchment radius around the point a click would place, and state first the people the ridership model would give a station alone at that point (the SIM-012 urban kernel), then the people in towns whose centre lies inside the circle and how many towns that is. When no town centre is inside, it SHALL say so in words ("no town centre within 3 km") rather than "0 people", because a point inside a large town is often more than the radius from that town's centre. The station card SHALL also show the people the ridership model gives that station from its shared catchment (SIM-034), so the two can be compared. Radii are placeholders: 1 km for tram, 3 km for regional and 10 km for high speed.

### UI-007 Service window
Status: Implemented · Verification: test

Each line SHALL have a service window for its operating plan (constitution 4), opened from the line card and the line's detail in the side panel. It SHALL let the user set headway and hours of service, set the stopping pattern by marking intermediate stations as passed (SIM-033; the ends are always stops), and show end-to-end time, round trip, trains needed and operating cost (SIM-008). It SHALL show a time-distance diagram over one hour: stations by distance on one axis, minutes on the other, one trace per train in each direction, trains leaving each end every headway, with trains already running at minute 0 included. Run times SHALL come from the engine, never typed in. Until ridership has time-of-day demand (CAL-004), a line SHALL have one headway; UI-009 adds time bands later.

### UI-008 Remove and freehand gestures
Status: Implemented · Verification: test

Ctrl-click (Cmd-click on macOS), or a click with the Remove tool, on a station or bend point of the selected line SHALL remove it as one undoable step. Shift-drag while drawing SHALL lay a freehand path from the line's last station; where the drag ends becomes the next station, and the path becomes bend points (WEB-016) of that segment, thinned so no two bend points, nor a bend point and the stations either side, are closer than 200 m (placeholder). Shift-drag SHALL NOT zoom to a box while this applies.

### UI-009 Headway by time of day
Status: Draft · Verification: test

Once CAL-004 provides demand by time of day, a line SHALL allow different headways in time bands (for example peak and off-peak), and riders and operating cost SHALL respond to each band. Until then the proposal format (SHR-001) SHALL accept a single headway, and share codes made before this requirement SHALL still open unchanged (SHR-002).

### UI-010 Finances over time
Status: Draft · Verification: manual

The scorecard SHALL open a finances view showing capital cost by category, operating cost and fare revenue year by year over the appraisal period as one chart. This needs a year-by-year engine output, specified separately in spec 001.

### UI-011 Map layers
Status: Draft · Verification: manual

The map SHALL offer layers the user can turn on and off: existing railways, proposed lines, population, terrain grade and riders per segment drawn as line width.

### UI-012 Moving trains
Status: Draft · Verification: manual

The map SHOULD animate trains along each proposed line, spaced by its headway and moving at the engine's modelled speeds. Animation is visual only: it SHALL NOT change any result (SIM-016) and SHALL stop when the user prefers reduced motion.

### UI-013 Heads-up strip
Status: Implemented · Verification: manual

The map SHALL show a strip along its top edge with the three figures a player watches while building: daily riders (the change the proposal makes, SVC-009, with a sign), capital cost, and lifetime cost per trip with its grade (SIM-015). It has no budget or goals since decision 0041. Activating the strip SHALL open the Results tab (UI-014). The strip SHALL announce changes to assistive technology as one short sentence, and SHALL NOT replace the full figures in the Results tab (constitution 9). Before any line has two stations it SHALL say "Draw a line to see results".

Acceptance:
- Given the Colorado statewide draft is open, then the strip shows riders, the capital cost and the cost per trip with its grade.

### UI-014 Tabbed side panel
Status: Implemented · Verification: manual

The side panel SHALL open with the app's name, then four tabs: **Lines** (undo, redo, show all of the region, how to draw, the list of the proposal's lines, today's services and planned projects), **Results** (UI-016, UI-017, the scorecard of MAP-008), **Share** (name, save, open, link, import, comments) and **Learn** (the knowledge base, map and model settings, and data credits). The tabs SHALL follow the WAI-ARIA tab pattern (arrow keys move between tabs). Each line in the Lines tab SHALL be one row showing its colour, name, mode, length, end-to-end time, headway, riders and capital cost, and a warning mark when it has warnings; choosing it selects the line and opens its line card (UI-005).

### UI-015 Grouped legend
Status: Implemented · Verification: test

The map legend SHALL group its entries as: **Your proposal** (high speed, regional, tram, and tunnel runs); **Today's services**, when shown (SVC-010), with one entry per distinct line colour naming the lines drawn in it by their short names where they have them ("W Line"), at most 12 entries plus "and N more"; **Under construction**, when shown (SVC-014, SVC-016); and **Railway map (OpenStreetMap)** with an entry for every style the map draws, including tram and subway. No two entries in different groups SHALL use the same swatch. The legend SHALL collapse to a single "Legend" button and SHALL start collapsed under 900 px wide (placeholder). Swatches SHALL be readable in light and dark themes (UI-022).

Acceptance:
- Given today's services are on, when the legend opens, then RTD's lines appear in their own colours under Today's services, and Tram and Subway appear under Railway map.

### UI-016 Today, with the proposal, and the change
Status: Implemented · Verification: test

When today's services are included (SVC-010), the Results tab SHALL open with three figures side by side: average daily riders on today's network, on the network with the proposal, and the change between them (SVC-009). The change SHALL be the same number the heads-up strip shows. Without today's services the tab SHALL show only the proposal's own riders. Today's network is scored once the proposal has a line (SIM-042), so the three figures appear with the first line. The Results tab SHALL list the proposal's changes, one row each: a new line names its mode and station count; once SHR-015 adds changes to existing services, each SHALL be listed by its action. The grade SHALL be explained in words with its thresholds (SIM-015).

### UI-017 Busiest trips: your changes or the whole network
Status: Implemented · Verification: test

The busiest trips list (MAP-008) SHALL have two views. **Your changes**, the default when today's services are included, SHALL list the station pairs whose daily trips the proposal increases most, each with the trips added and the rail and car times with the proposal. **Whole network** SHALL list the busiest pairs on the full network, labelled as including today's services. Pairs SHALL be matched in either direction by station key (SIM-009). Without today's services, only the whole-network view SHALL show, and it is then the proposal's own trips.

Acceptance:
- Given today's services and a proposal that adds no trips between two RTD stations, when the user opens Your changes, then that pair does not appear.

### UI-018 Map hierarchy
Status: Implemented · Verification: manual

The user's lines SHALL be the strongest marks on the map: cased, at least 4 px wide, drawn above every other railway. High speed SHALL also carry a light centre stripe and tram and bus rapid transit SHALL be drawn thinner, so modes differ by shape as well as colour. While today's services are shown, OpenStreetMap railways SHALL be drawn at reduced opacity so the services read above them, except on the Earth (WLD-017). Below zoom 8, town circles and names for places under 5,000 people (placeholder) SHALL be hidden. On the user's lines, stations SHALL be the strongest point marks: wider than the line, with a thick ring in the line's colour (7 px radius, or 5 px for tram and bus rapid transit, ring 3 px). Bend points (WEB-016) SHALL be clearly smaller and fainter than stations (2.5 px radius, a thin ring at reduced opacity), so they read as handles rather than stops (decision 0059). The sizes are placeholders.

### UI-019 First-run screen
Status: Implemented · Verification: manual

The app SHALL open on a blank proposal, with no lines, unless the address holds a shared proposal (WEB-011), which it SHALL open instead (decision 0047). On a first visit with no shared proposal in the address, the app SHALL also show a welcome screen. It SHALL offer a button that starts a blank proposal with the map in view, a link that opens the Colorado statewide draft (SHR-005), and a close button. Closing it any way SHALL record in browser storage that it was seen, so it does not come back; if storage is blocked it MAY show again. The Learn tab SHALL offer a way to show it again.

### UI-020 Phone bottom sheet
Status: Implemented · Verification: manual

Under 900 px wide (placeholder) the map SHALL fill the screen and the side panel SHALL become a sheet along the bottom with three heights: peek (the tab bar only), half (50% of the screen) and full (88%), placeholders. A handle SHALL cycle the heights and say which is next; choosing a tab from peek SHALL open the sheet to half. The tool bar (UI-001) and the drawing banner (UI-023) SHALL sit above the sheet. The map SHALL never be scrolled out of view, so a finger on the map always pans the map.

### UI-021 Grouped grade warnings
Status: Implemented · Verification: test

A line's grade warnings (UI-003) SHALL be summarised in one sentence: the number of segments too steep for the mode's limit and the total tunnel and viaduct needed, for example "6 segments too steep for the regional limit of 3.0%: needs 98.9 km of tunnel". The per-segment warnings SHALL stay available behind a disclosure. Station spacing warnings SHALL stay listed one by one. The cursor preview (UI-002, UI-003) is unchanged.

### UI-022 Theme-aware map and colours
Status: Implemented · Verification: test

The map SHALL follow the app's theme: the system's light or dark preference, unless the page sets `data-theme`. In the dark theme the basemap SHALL use a dark style; the hillshade SHALL use dark shadows and dimmed highlights; the sky above the 3D map SHALL use the theme's background colours; and railway, town, label, station fill, line casing and population spike colours SHALL switch to variants that keep WCAG 2.2 AA contrast for text (WEB-014). When the theme changes while the app is open, the map SHALL repaint in place, in 2D and 3D, keeping the view, the proposal and the layers shown. Interface colours SHALL come from the app's colour tokens, never from literal colours that work in one theme only. Numbers that update SHALL use tabular figures. Attribution SHALL stay visible (MAP-002) and SHALL use MapLibre's compact control under 900 px wide.

Acceptance:
- Given the app is open in the light theme with 3D terrain on, when the system switches to dark, then the basemap, hillshade, sky, labels and the proposal's stations turn dark without the view moving.

### UI-023 Drawing banner on the map
Status: Implemented · Verification: manual

While a line tool is active or a line is being drawn, a banner on the map SHALL say what the next click does, the line's name and station count, and the keys that finish and undo, with Done and Undo station buttons (MAP-005). It replaces the hint in the side panel.


### UI-024 Several proposals on the map
Status: Implemented · Verification: test

The Share tab SHALL list every proposal the app can open (SHR-005): the Colorado draft, the real-world proposals and those saved in the browser, grouped in that order. Each row SHALL have a box that shows or hides that proposal on the map, a swatch of its colour, its name and a way to open it. Each proposal SHALL keep one colour, given by its place in the list, so ticking another does not recolour the rest. Shown proposals SHALL be drawn beneath the open proposal, thinner than it and in their own colour, listed in the legend, and named when clicked. The open proposal SHALL stay the only one that can be edited and the only one scored; shown proposals SHALL NOT change any figure (decision 0046).

Acceptance:
- Given the Colorado statewide draft is open, when the user ticks two real-world proposals, then both draw on the map in two colours while the scorecard still shows the statewide draft alone.

### UI-025 Uncluttered places when zoomed out
Status: Implemented · Verification: test

When the map is zoomed out, town circles (WEB-006) and population spike clusters (WEB-017) SHALL NOT overlap each other. At each zoom, places SHALL be taken from the most populous down, and a place SHALL be drawn only if its mark, measured in screen pixels with a 1 pixel gap (placeholder), does not touch a mark already drawn; its name goes with it. A town's mark is its circle; a place's spike mark is the circle around its outer ring of columns. The places drawn SHALL be worked out again when a zoom ends, so every place reappears once zoomed in far enough. Places left out SHALL still be offered when drawing (WEB-007), and a hidden place's people SHALL NOT be added to a neighbour's spikes (decision 0059).

Acceptance:
- Given two towns 3 km apart at zoom 6, when the map is drawn, then only the larger one shows; zoomed in to 12, both show.

### UI-026 Easier clicks on lines
Status: Implemented · Verification: manual

A click, press or hover that hits no line, station or bend point under the pointer SHALL take the nearest one within 6 screen pixels (placeholder) of it, on every layer that can be clicked: the user's lines, shown proposals, today's services, projects and OpenStreetMap railways. A hit under the pointer SHALL still win over one nearby (decision 0059).

### UI-027 Right of way and following a railway
Status: Implemented · Verification: test

The line card SHALL let the user choose the line's right of way (SIM-041): "Automatic", "On an existing railway", "New alignment" or "Beside a road". It SHALL also offer "Follow railways", which, for each segment, replaces the bend points with the shortest path along the region's railways between the two stations, and sets the right of way to "On an existing railway". The path SHALL:
- use active, disused and abandoned railways;
- start and end at the railway points nearest each station, within 2 km;
- join a railway's end to any railway within 100 m of it, and bridge gaps between railway ends of up to 15 km at three times their length, because OpenStreetMap lines break at junctions and some stretches are missing;
- be kept only when it is no longer than 1.5 times the straight distance, and be simplified to at most 20 bend points (SIM-021).

A segment with no such path SHALL keep its bend points, and the card SHALL name it. One undo SHALL restore the line. The 100 m, 15 km, three times and 1.5 are placeholders (decision 0065).

Acceptance:
- Given a line from Greeley to Brighton drawn straight, when the user picks Follow railways, then its bend points follow the UP Greeley Subdivision and its existing-corridor share is above 0.8.

## Open questions

- Is one pinned card enough, or should a user be able to compare two stations side by side?
- Should limit warnings (UI-003) lower the scorecard grade, or only inform?
### UI-028 Funicular and cable car tool
Status: Implemented · Verification: manual

The tool bar (UI-001) SHALL offer a Funicular and cable car line tool, key 5, after Bus rapid transit, so a user can draw a `cable` line (SIM-043). Cable lines SHALL be drawn as straight segments between stations in their own colour, thinner than rail and with a dashed casing like a rope, in both themes (UI-022). Today's cable lines (SVC-024) SHALL show with the existing services (SVC-010). The Lines tab SHALL link the mode to its knowledge article (KB-007) once one exists.
