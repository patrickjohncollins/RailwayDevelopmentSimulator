# 008 Construction and operations interface

Status: Implemented in part (UI-001 to UI-008 are built; UI-009 to UI-012 are Draft)
Owner: Patrick
Related: constitution principles 2, 4, 5, 6 and 9; specs 001 (SIM-003 to SIM-008, SIM-012), 002 (MAP-003 to MAP-008, MAP-012), 003 (SHR-001, SHR-002), 005 (WEB-012, WEB-014, WEB-016), 007 (CAL-004)

## Purpose

Building a line should feel like a game: pick a tool, see what the next click costs and whether it works before committing, then click anything on the map to learn about it. This spec borrows interaction patterns from the train game OpenTTD (construction tool bar, cost preview, errors at the cursor, station and vehicle windows, catchment highlight, orders and timetables) and adapts them to a planning tool on a real map.

Background: the "What to borrow from OpenTTD's interface" note (28 Nov 2026).

## Scope

In scope:
- a tool bar on the map with keyboard shortcuts;
- previews and warnings at the cursor while drawing;
- station and line cards opened from the map;
- a catchment preview while placing a station;
- a service window per line for its operating plan.

Out of scope:
- OpenTTD's art, graphics, sounds, window style or any other part of its look; only interaction ideas are borrowed;
- track-level signalling and freight;
- a running clock that changes results (results stay steady-state, SIM-016).

## Parameter status

The 600 px breakpoint, the 250 ms hover delay, the minimum station spacings (UI-003) and the catchment radii are **placeholders** until checked with users or cited sources.

## Requirements

### UI-001 Map tool bar
Status: Implemented · Verification: manual

The web app SHALL show a tool bar on the map with these tools and keys: Select (V), High speed line (1), Regional line (2), Tram line (3), Add station (S), Bend point (B) and Remove (Delete). The active tool SHALL stay active until another is chosen or Escape returns to Select. Keys SHALL be ignored while a text field has focus. Under 600 px wide (placeholder) the tool bar SHALL sit along the bottom edge (MAP-012). Every tool SHALL have a visible label or tooltip naming it and its key (WEB-014). With a line tool, a click starts a new line of that mode; Enter finishes it and the next click starts another. Add station, Bend point and Remove work on the selected line: Add station inserts a station where the line is clicked or adds one at its end, Bend point adds a bend where the line is clicked, and Remove deletes the station or bend point clicked, each as one undoable step. With no line selected, a click on a line selects it.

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

Clicking a line that is not selected, with the Select tool, SHALL select it and open a line card showing its mode, length, stations, end-to-end time, daily riders, capital cost, operating cost per year, trains needed, headway and round trip time (SIM-008), its stations in order, each opening its station card, its limit warnings (UI-003) and comments pinned to it. The segment table and height profile stay in the side panel (MAP-007). A button to open the service window (UI-007) is added with UI-007. The card follows the one-card rule of UI-004.

### UI-006 Catchment preview
Status: Implemented · Verification: test

While drawing a line, with a line tool, or with the Add station tool and a line selected, the app SHALL draw a circle of the mode's catchment radius around the point a click would place, and state the people in towns whose centre lies inside it and how many towns that is. The station card SHALL also show the people the ridership model gives that station from its shared catchment (SIM-034), so the two can be compared. The people a station alone would draw at a point are the SIM-012 urban kernel there. Radii are placeholders: 1 km for tram, 3 km for regional and 10 km for high speed.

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

## Open questions

- Should the tool bar replace the mode buttons in the side panel, or should both stay?
- Is one pinned card enough, or should a user be able to compare two stations side by side?
- Should limit warnings (UI-003) lower the scorecard grade, or only inform?
