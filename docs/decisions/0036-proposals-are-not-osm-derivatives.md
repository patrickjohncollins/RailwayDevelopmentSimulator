---
title: Proposals are not OSM derivatives
date: 2026-11-29
status: Accepted
phase: hosting
source: chat
requirements: SHR-025
specs: 003
prs: 
---

# 0036 Proposals are not OSM derivatives

## Question

Proposals store copied coordinates (0035), and a station snapped to a mapped station takes its OpenStreetMap position. Does that make a proposal a derivative of the ODbL-licensed OSM database, and does constitution principle 8 ("OSM-derived data stays ODbL and is stored apart from user content") need amending?

## Options

- **Chosen:** Proposals are the planner's own work, not OSM derivatives, licensed CC BY-SA 4.0 alone; the app still credits OpenStreetMap wherever it shows a proposal
- **Rejected:** Amend constitution principle 8 to allow small, credited OSM extracts inside proposals
- **Rejected:** Treat each proposal as an insubstantial OSM extract that carries ODbL attribution in its own files

## Consequences

Constitution principle 8 stands unchanged. SHR-025 states the position and keeps the safeguards that make it hold: positions are copied one pick or snap at a time, the app never copies a whole line, network or area, traced track is stored as the planner's simplified bend points, and changes to existing services refer to the baseline by id. Proposal files carry only the CC BY-SA licence.

## Notes

A station position is a fact about where something is, and a proposal is a selection of places the planner chose for a line that does not exist. Nothing in a proposal reproduces OSM's structure or a systematic part of its contents. The OSMF Substantial guideline accepts selections "clearly based on your own qualitative criteria", and its Geocoding guideline accepts stored individual positions. If the app ever bulk-copied OSM geometry into proposals, this position would no longer hold, which is why SHR-025 forbids it.

## Sources

- Project chat, 29 November 2026: Patrick agreed that proposals are not OSM derivatives, with OpenStreetMap still credited in the app.
- [OSMF Substantial guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Substantial_-_Guideline) and [Geocoding guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Geocoding_-_Guideline)
