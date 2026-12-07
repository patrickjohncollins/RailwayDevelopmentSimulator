# 012 Railways and services

Status: Accepted
Owner: Patrick
Related: decision 0071 (this spec); specs 001 (SIM-006, SIM-008, SIM-015, SIM-025, SIM-033, SIM-041, SIM-043), 002 (MAP-003), 003 (SHR-001, SHR-015), 006 (SVC-008), 008 (UI-005, UI-007) and 011 (stages)

## Purpose

Patrick, 6 December 2026: "there needs to be a distinction between railways and rail service. a railway must be build first, or use an existing one where possible. this is capital expense, and some maintenance, but not much. rail service is a different matter, requiring trainsets, drivers, other human operators, and service schedules. rail service runs over railways, but may use different sections." Then: "railways are physical reality, they can be observed from the sky. rail service is a social reality, apart from the trainsets themselves. who to display rail service on a map is more tricky. it is an overlay on top of the rail map." And: "there may be a rail corridor with no passenger service at all, only carrying freight", and "one railway line may carry multiple rail services".

Today a proposal is a list of lines, and a line is one thing: its drawing is both the track and the train service, and its cost adds the track, the stations and the trains together (SIM-008). That makes it impossible to run two services over one new railway without paying for the track twice, to run a service over part of a new railway and part of an existing one, or to see what the infrastructure costs apart from what running trains costs. This spec splits the two. A **railway** is infrastructure that is built once: track, stations and their upkeep. A **service** is trains running to a timetable over railways: trainsets, crews and schedules.

"Railway" here means the infrastructure of any mode: track for high speed, regional and tram services, a busway for bus rapid transit, and the rope and track of a funicular or cable car.

## Scope

In scope:
- railways and services as separate parts of a proposal, with separate costs (NET-001 to NET-007);
- services that share railway sections, and the limit that sharing puts on trains (NET-008);
- the scorecard, drawing tools and proposal format that follow (NET-009 to NET-012);
- the map: railways as the physical layer, services as an overlay on it (NET-013).

Out of scope:
- freight trains as services: freight-only railways are shown and reused (NET-003, NET-013), but freight trains are not modelled;
- signalling and timetable conflicts between individual trains; NET-008 checks capacity only as trains per hour;
- costs that differ by country (decision 0069 defers them).

## Requirements

### NET-001 Railways and services are separate
Status: Accepted · Verification: test

A proposal SHALL hold railways and services as separate parts. A railway SHALL carry construction cost and maintenance cost and no riders. A service SHALL carry train, crew and running costs, and all the riders. A service SHALL run only over railways: new railways in the proposal, existing railways from OpenStreetMap (WLD-002), or both. A railway MAY carry no service, any number of services, or services of more than one mode where NET-002 allows it.

Acceptance:
- A proposal with one new railway and two services over it pays for the railway once.
- A railway with no service has a cost and no riders, and the scorecard says it carries no trains.

### NET-002 Railway types and the services they carry
Status: Accepted · Verification: test

Each railway section SHALL have a type, which sets its cost and top speed, and the services it can carry:

| Railway type | Carries services of mode | Top speed |
| --- | --- | --- |
| High speed (`hs`) | `hsr`, `reg` | 300 km/h |
| Main line (`main`) | `hsr`, `reg` | 130 km/h |
| Tram track (`tram`) | `tram` | 50 km/h |
| Busway (`busway`) | `brt` | 80 km/h, 50 in cities (SIM-037) |
| Rope (`rope`) | `cable` | 30 km/h |

A service's speed on a section SHALL be the lower of its mode's top speed and the section's (SIM-007), so a high speed train on a main line runs at 130 km/h. A section SHALL have one or two tracks, two by default. Bus rapid transit MAY also run on ordinary streets with no railway, as SIM-037 allows today. Tram-trains, which run on both tram track and main lines, are an open question.

Acceptance:
- A high speed service over 50 km of new `hs` railway and 20 km of existing main line takes the 20 km at 130 km/h.
- A tram service cannot be routed over a main line.

### NET-003 Existing railways come first
Status: Accepted · Verification: test

Existing railways from OpenStreetMap (WLD-002), including disused corridors (constitution principle 3), SHALL be railways that are already built. Each existing railway SHALL be classed as one of: carrying passenger service, freight only, or disused, from its OpenStreetMap tags (`usage`, `service`, `railway=disused` or `abandoned`, and passenger route relations) until open timetables (WLD-006) say which railways carry passenger trains. A service over an existing railway that carries passenger service SHALL pay no construction cost for it. A service over a freight-only railway SHALL pay SIM-025's minimal upgrade, for passing loops, signalling and platforms beside freight traffic. A proposal MAY upgrade a section of existing railway, at the upgrade costs of SIM-006 and SIM-025, to raise its top speed or its number of tracks. A disused or abandoned railway SHALL be used only after it is reopened, at SIM-025's upgrade cost. When a service is planned, its route SHALL use existing railways where they join its stops (NET-006), and the app SHALL offer new railway only where no existing railway joins them.

Acceptance:
- A regional service between two towns joined by a main line with passenger service costs nothing for track.
- The same service over a freight-only line pays the minimal upgrade, and the line stays a railway with no passenger service where the proposal does not use it.
- The same service over a disused line pays the upgrade cost for the length it reopens.

### NET-004 Railway construction cost
Status: Accepted · Verification: test

A new railway section's construction cost SHALL be SIM-006's segment cost, at the new-build and upgrade costs per km of its type, which are SIM-002's for the mode it is built for. A single-track section SHALL cost 0.6 of a double-track one (a placeholder). Stations SHALL belong to railways, not to services: each station SHALL be paid for once, at SIM-002's station cost for the railway's type, however many services stop there. A station on an existing railway that has none SHALL cost the same as on a new one. Grades, tunnels, viaducts and right of way (SIM-041) SHALL be properties of the railway, worked out once from its path.

Acceptance:
- Two services stopping at one new station pay for one station.
- A single-track section costs 0.6 of the same section with two tracks.

### NET-005 Railway maintenance
Status: Accepted · Verification: test

A new or upgraded railway SHALL carry an annual maintenance cost of its length × its type's maintenance cost per km per year, for two tracks, and 0.6 of that for one. The values SHALL be:

| Railway type | Maintenance, $M per km per year |
| --- | --- |
| High speed (`hs`) | 0.15 |
| Main line (`main`) | 0.08 |
| Tram track (`tram`) | 0.10 |
| Busway (`busway`) | 0.03 |
| Rope (`rope`) | 0.30 |

All five values, and the 0.6, are placeholders until calibrated against cited figures; published European figures for high speed lines run from about €70,000 to €100,000 per km of single track per year. An existing railway that a proposal does not change SHALL add no maintenance cost, since it is maintained today. Maintenance SHALL be shown apart from service operating costs (NET-009).

Acceptance:
- 100 km of new double-track main line adds $8M a year of maintenance.

### NET-006 A service and its route
Status: Accepted · Verification: test

A service SHALL have a name, a mode, an ordered list of stops, a headway and hours of service (SIM-008), and MAY mark stops it passes (SIM-033). Its route between each pair of consecutive stops SHALL be the quickest path over the railways that can carry its mode (NET-002), new and existing, worked out by the engine and never typed in. The user MAY pin the route to a railway section by choosing it. A service MAY use any sections of any railways, so two services may share some sections and part ways on others. A stop SHALL be a station on a railway that the route uses. Where no railway joins two stops, the service SHALL be shown as incomplete, with the gap marked, and SHALL be scored only once the gap is closed by a railway.

Acceptance:
- A service from A to C, with a new railway A–B and an existing railway B–C, runs over both.
- A service whose stops no railway joins is not scored, and the map shows the gap.

### NET-007 Service costs
Status: Accepted · Verification: test

A service's fleet SHALL be worked out as in SIM-008, from its round trip over its route. Its capital cost SHALL be its fleet × its mode's train cost (SIM-002). Its annual operating cost SHALL be the sum of:
- crew: train-hours × its mode's crew cost per train-hour, for drivers, conductors and other staff on board and in control, where train-hours = (`H` × 60 / `h`) × 2 × end-to-end time in hours × 365;
- running: train-km (SIM-008) × its mode's running cost per train-km, for energy and train maintenance.

| Mode | Crew, $ per train-hour | Running, $ per train-km |
| --- | --- | --- |
| `hsr` | 400 | 40 |
| `reg` | 300 | 20 |
| `tram` | 120 | 6 |
| `brt` | 90 | 4 |
| `cable` | 80 | 6 |

Every value is a placeholder, chosen so that crew plus running cost, at average speeds of 200 km/h for `hsr`, 60 for `reg`, 20 for `tram` and `cable` and 25 for `brt`, is within 10% of SIM-002's single cost per train-km today. A service over existing railways pays only for its trains, crews and running; one that is an existing service (SVC-008) pays only for what it adds.

Acceptance:
- A service whose headway halves needs twice the train-hours and train-km and about twice the fleet.
- A slower route over the same distance costs more in crew and the same in running.

### NET-008 Sharing a railway section
Status: Accepted · Verification: test

The trains per hour in each direction on a railway section SHALL be the sum over the services that use it of 60 / headway. Each section SHALL have a capacity, in trains per hour in each direction, of 15 on two tracks and 4 on one (placeholders). A section over its capacity SHALL be shown with a warning, naming the services that share it, and SHALL still be scored. One railway MAY carry many services, and each service MAY use parts of many railways. Services sharing a section MAY stop at different stations on it (SIM-033), each at its own headway. Where services whose top speeds on the section differ by more than 30% share two tracks, the capacity SHALL fall to 10 trains per hour (a placeholder), since faster trains catch up with slower ones. A section's existing services (SVC-008) SHALL count towards its trains.

Acceptance:
- Three services every 15 minutes on one single-track section put 12 trains per hour on it and warn.
- An express and a stopping service share a two-track main line, each stopping only at its own stations; with 12 trains per hour between them the section warns, as mixed speeds give it a capacity of 10.

### NET-009 Scorecard split
Status: Accepted · Verification: test

The scorecard (SIM-015) SHALL show capital cost split into railways (track and stations) and trains, and annual cost split into railway maintenance and service operations (crew and running). Lifetime cost per trip SHALL count maintenance with operating cost: (capital + 30 × (maintenance + operating − revenue)) / (daily riders × 340 × 30). Farebox recovery SHALL stay revenue / service operating cost, and the scorecard SHALL also show revenue / (operating + maintenance). Each railway's card SHALL show its length, type, tracks, cost, maintenance, the services on it and its busiest section's trains per hour. Each service's card SHALL show its route, the railways it uses, its fleet, costs and riders.

Acceptance:
- A proposal of one railway and one service shows four cost figures that add up to its totals.

### NET-010 Drawing railways and planning services
Status: Accepted · Verification: manual

The map's tool bar (UI-001) SHALL have two tools in place of drawing a line:
- **Build railway:** click a path to lay track of a chosen type, adding stations along it; a click near an existing railway joins it.
- **Plan service:** choose a mode, then click stations, existing or proposed; the route is found over railways (NET-006) and the service window (UI-007) opens.

A third, **Railway and service**, SHALL keep today's quick way: one drawing makes a new railway along it, where no existing railway serves, and one service over it, shown afterwards as the two things it made. Every new proposal SHALL be able to start with Plan service alone, using existing railways only.

### NET-011 Proposal format
Status: Accepted · Verification: test

The proposal format (SHR-001) SHALL hold `railways`, each with an `id`, a `type` (NET-002), `tracks` (1 or 2), a path of points, its stations and an optional `of`, the OpenStreetMap way it upgrades or reopens; and `services`, each with an `id`, `name`, `mode`, `hw`, `hours`, optional `color`, and `stops`, each naming a station and optionally `pass: true`. A proposal made before this spec, with `lines`, SHALL open as one railway and one service for each line, with the same costs and riders as before except for the changes of NET-004 to NET-007, so its share code still opens (SHR-002). Changes to existing services (SHR-015) SHALL be services that name the existing service they change. Import (SHR-003) SHALL apply the same limits to railways and services as to lines.

Acceptance:
- A share code made before this spec opens with one railway and one service per line.

### NET-012 Existing services
Status: Accepted · Verification: test

Today's services from open timetables (SVC-008, WLD-006) SHALL be services over existing railways, so a proposal can add a stop to one, run it more often, or send it over a new railway section, and pay only for the difference.

### NET-013 Railways on the map, services as an overlay
Status: Accepted · Verification: manual

The map SHALL show railways and services as two layers, since a railway is physical and can be seen from the sky, and a service is a social arrangement that runs over it:
- **Railway layer:** every railway, existing and proposed, drawn where it lies, styled by type (NET-002) and number of tracks, with stations as physical places. Proposed railways SHALL be told apart from existing ones (for example by an outline or a hatched casing, never by colour alone), and a railway's colour SHALL never stand for a service. A railway that carries no passenger service SHALL look like one: drawn plain, with no service colour on it, and freight-only and disused railways SHALL each have their own style and say so in the legend and on their card, so a freight corridor is never mistaken for a gap in the data.
- **Service overlay:** each service drawn on top of the railway layer as a coloured ribbon that follows its route along the track, not a straight line between its stops. Where several services share a section (NET-008), their ribbons SHALL run side by side, offset from the track and in the same order along the whole shared stretch, like a schematic transit map laid on the real one. A ribbon's width SHALL grow with the service's trains per hour. Stops SHALL be marked on the ribbon, and passed stations (SIM-033) SHALL not be.
- **Zoomed out**, below zoom 9 (a placeholder), the ribbons on a section SHALL merge into one band whose width shows the section's total trains per hour, so a country reads as a frequency map; they SHALL separate again on zooming in.
- The overlay SHALL be switchable on and off from the layer control (UI-011), leaving the railways alone. Choosing a service SHALL bring its ribbon forward and fade the others; choosing a railway SHALL fade the overlay and list the services on it.
- Today's services (NET-012) SHALL be drawn on the overlay in a muted style, and the proposal's services in full colour. Moving trains (UI-012) SHALL run along the ribbons.

Acceptance:
- With the overlay off, the map shows only track and stations, existing and proposed.
- Two services sharing 30 km of new railway show as two parallel ribbons on one track for those 30 km and part where their routes part.
- A railway with no service shows no service colour.
- A freight-only line shows as freight only, with no ribbon, until a proposed service runs over it.

## Open questions

- Whether SIM-019's prototype results are kept by giving the fixture's region today's single cost per train-km, or re-recorded with a note.
- How many freight trains a freight-only or shared line carries, so they count towards NET-008's capacity; OpenStreetMap does not say.
- Tram-trains that run on tram track and main lines; and buses on busways shared with trams.
- Maintenance of stations, and of existing railways a proposal makes busier.
- Whether a railway can be built in phases, with a year for each section.
- How the overlay draws a service that turns back or loops over the same section, and how many side-by-side ribbons stay readable before they merge.
