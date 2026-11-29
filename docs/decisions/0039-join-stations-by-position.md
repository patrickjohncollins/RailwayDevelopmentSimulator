---
title: Join stations by position
date: 2026-11-29
status: Accepted
phase: demand
source: chat
requirements: SIM-009, SIM-035, SHR-003, SHR-025
specs: 001, 003
prs: 
---

# 0039 Join stations by position

## Question

A proposal stores copied coordinates only (0035), and import keeps only town ids (SHR-003). How does a proposal's station on Denver Union Station connect to today's trains there, instead of counting as a second station beside it?

## Options

- **Chosen:** The engine joins a station without an id to the nearest station with an id within 25 m, for the scorecard only
- **Rejected:** Store the OSM station id in the proposal, which 0035 already turned down
- **Rejected:** Join in the app when a proposal is imported, which would leave the gallery indexer and every other caller of the engine without it
- **Rejected:** Join by the 0.001° grid of SIM-009, which can split two stations a metre apart and join two 100 m apart

## Consequences

SIM-035 makes interchanges with today's services survive import, share links and, later, repositories, with nothing stored. The scorecard lists what it joined, so station cards find a joined station's trips and catchment. The Colorado drafts (0038) now score the same after import as when drawn: 1,300, 5,600 and 59,700 new riders a day. Before, the mountains draft lost 3,900 riders a day once imported. 25 m is a placeholder, matching SHR-025's merge distance.

## Notes

Drafting the Colorado proposals showed the gap: an unjoined station next to a real one splits its catchment (SIM-034), so a network can score worse with a proposal than without. Patrick chose to join stations by coordinates on 29 November 2026.

## Sources

- Project chat, 29 November 2026: Patrick: "Yes, join stations".
