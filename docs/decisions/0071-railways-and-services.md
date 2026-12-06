---
title: Railways and services as separate things
date: 2026-12-06
status: Accepted
phase: play
source: chat
requirements: SIM-006, SIM-008, SIM-015, SHR-001, UI-011
specs: 001, 003, 008, 011, 012
prs: 
size: large, its own stage
---

# 0071 Railways and services as separate things

## Question

A proposal is a list of lines, and each line is both its track and its trains: its cost adds track, stations and trains together (SIM-008). Patrick: "there needs to be a distinction between railways and rail service. a railway must be build first, or use an existing one where possible. this is capital expense, and some maintenance, but not much. rail service is a different matter, requiring trainsets, drivers, other human operators, and service schedules. rail service runs over railways, but may use different sections." Then: "railways are physical reality, they can be observed from the sky. rail service is a social reality, apart from the trainsets themselves. who to display rail service on a map is more tricky. it is an overlay on top of the rail map." And: "there may be a rail corridor with no passenger service at all, only carrying freight", and "one railway line may carry multiple rail services". So the question is how to model, cost, draw and show the two apart, and when.

## Options

- **Chosen:** Railways and services as separate parts of a proposal; railways carry construction and maintenance, services carry trains, crews, running costs and riders (Patrick; spec 012, NET-001)
- **Chosen:** Existing railways first: a service uses existing track at no construction cost, and new railway is offered only where none joins its stops (Patrick, "or use an existing one where possible"; NET-003)
- **Chosen:** Existing railways classed as carrying passenger service, freight only or disused; freight-only railways are shown as such and a passenger service over one pays the minimal upgrade of SIM-025 (Patrick, "only carrying freight"; NET-003, NET-013)
- **Chosen:** Many services per railway and many railways per service, each service with its own stops and headway, with a lower capacity where fast and slow trains mix (Patrick, "one railway line may carry multiple rail services"; NET-008)
- **Chosen:** Services routed over the railway network by the engine, free to use any sections of any railways (Patrick, "may use different sections"; NET-006)
- **Chosen:** Operating cost split into crew per train-hour and running per train-km, with placeholders that keep today's totals within 10% (Claude's proposal, for Patrick's "drivers, other human operators"; NET-007)
- **Chosen:** Track capacity checked as trains per hour on each shared section, as a warning only (Claude's proposal; NET-008)
- **Chosen:** Railways as the map's physical layer, services as a switchable overlay of ribbons that follow the track and run side by side on shared sections, merging into one frequency band when zoomed out (Patrick, "an overlay on top of the rail map"; the ribbon design is Claude's proposal, NET-013)
- **Chosen:** A stage of its own, A2, before stage B, since riders belong to services (Claude's proposal; spec 011)
- **Rejected:** Keep lines and only show the track and train costs apart on the line card: simple, but two services still could not share one new railway
- **Rejected:** Draw each service as straight lines between its stops on the overlay: easy, but it hides which railway it uses
- **Rejected:** Colour railways by the service on them: a railway with three services, or none, has no single colour, and it mixes the physical and social layers Patrick separated
- **Deferred:** Freight trains as services, and their share of track capacity
- **Deferred:** Signalling and timetable conflicts between individual trains
- **Deferred:** Tram-trains, station maintenance, and railways built in phases

## Consequences

Spec 012 holds the requirements (NET-001 to NET-013), Draft until Patrick accepts them; no code changes until then. When built, SIM-008's capital line, SIM-015's lifetime cost and SHR-001's format change with it, and older share codes open as one railway and one service per line. Stage A2 adds 2 to 3 weeks before stage B. All new costs are placeholders.

## Sources

- Project chat, 6 December 2026, Patrick's messages quoted above
- [Spec 012 Railways and services](../../specs/012-railways-and-services/spec.md)
- [López-Pita et al., Maintenance costs of high-speed lines in Europe](https://journals.sagepub.com/doi/10.3141/2043-02), Transportation Research Record 2043 (2008)
- [PRIME benchmarking report, 2022 data](https://wikis.ec.europa.eu/download/attachments/44167372/PRIME_External%20Report_2022%20data_Final.pdf?api=v2): European infrastructure managers' maintenance spending per track-km
