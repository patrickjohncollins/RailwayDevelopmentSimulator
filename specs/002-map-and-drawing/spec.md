# 002 Map and drawing

Status: Implemented in the prototype. The web app carries these requirements onto a real map through spec 005 (WEB-002 to WEB-012); MAP-011 is Draft.
Code: [`prototype/src/app.html`](../../prototype/src/app.html)

## Purpose

Let anyone explore the existing rail network and sketch new lines quickly, with costs and ridership reacting as they draw.

## Scope

In scope for the prototype: a schematic Colorado map, drawing and editing lines, and the scorecard. Challenge scenarios were in scope until decision 0041 removed them.

Out of scope for the prototype, covered by later requirements: real OpenStreetMap vector tiles (MAP-010), other regions (MAP-011).

## Requirements

### MAP-001 Base map
Status: Implemented · Verification: manual

The map SHALL show mountain terrain, interstates, towns as circles sized by √population with names, and existing railways styled by status: active mainline, dormant line, urban rail and heritage line, with a legend.

Check: open the prototype and confirm each layer and the legend are visible.

### MAP-002 Attribution
Status: Implemented · Verification: manual

Every map view SHALL show a visible data attribution. Once OpenStreetMap data is used, it SHALL read "© OpenStreetMap contributors".

### MAP-003 Draw a line
Status: Implemented · Verification: manual

The user SHALL be able to choose high speed, regional or tram and then click to add stations. A click SHALL snap to a town within 14 screen pixels, else to an existing proposed station within 14 pixels, else create a free stop named after the nearest town.

### MAP-004 Live preview
Status: Implemented · Verification: manual

While drawing, a dashed preview SHALL run from the last station to the pointer, with a tooltip giving the next segment's length, run time, cost, tunnel length if any, and whether it reuses an existing corridor.

### MAP-005 Finish and undo
Status: Implemented · Verification: manual

Enter, Escape, a Done button, or clicking the last station again SHALL finish the line. Backspace or an Undo button SHALL remove the last station. A finished line with fewer than two stations SHALL be discarded.

### MAP-006 Pan and zoom
Status: Implemented · Verification: manual

The user SHALL be able to pan by dragging and zoom with the wheel or with +, − and Fit buttons. A drag of more than 4 pixels SHALL NOT add a station.

### MAP-007 Line details
Status: Implemented · Verification: manual

Selecting a line SHALL show its name (editable), headway (5, 8, 10, 15, 20, 30, 60 or 120 minutes), service hours (12, 16, 18, 20 or 24), a per-segment table (length, time, grade, tunnel, cost), fleet, train-km, and buttons to add stations, remove the last station, or delete the line.

### MAP-008 Scorecard
Status: Implemented · Verification: manual

A scorecard SHALL show the grade, daily riders, lifetime cost per trip, capital cost, operating cost, fare revenue, farebox recovery and CO2 avoided, recomputed after every change. It SHALL also list the six busiest station pairs with rail and car times, split into the proposal's changes and the whole network when today's services are included (UI-017).

### MAP-009 Scenarios
Status: Retired · Verification: manual

Retired by decision 0041: the app has no scenarios, budgets or goals, and proposals are judged by their scorecard alone (MAP-008). The requirement read: the user SHALL be able to choose a scenario with a budget and goals, and see each goal ticked when met:
- Sandbox: $40B budget, no goals;
- I-70 Mountain: $8B; connect Denver to Breckenridge, Vail and Winter Park; at least 10,000 riders a day;
- Front Range spine: $6B; connect Fort Collins, Denver, Colorado Springs and Pueblo; at least 30,000 riders a day;
- Urban trams: $1.5B; at least one tram line; at least 20,000 riders a day.

### MAP-010 OpenStreetMap vector map
Status: Implemented · Verification: manual

Met by the web app (WEB-002, WEB-003, WEB-005); the prototype keeps its schematic map. The map SHOULD use MapLibre GL with self-hosted vector tiles of the basemap and OSM railways (spec 004) in place of the schematic map, and SHALL NOT request tiles from openstreetmap.org or OpenRailMap servers.

### MAP-011 Any region
Status: Draft · Verification: manual

The user SHOULD be able to open any region in the world and draw on it, with towns, terrain and existing rail loaded from spec 004 data.

### MAP-012 Responsive layout
Status: Implemented · Verification: manual

Below 900 px wide the map SHALL fill the screen with the panel as a bottom sheet (UI-020). All controls SHALL be at least 44 px tall.
