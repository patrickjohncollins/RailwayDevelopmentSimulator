---
title: Several proposals on the map at once
date: 2026-11-29
status: Accepted
phase: play
source: chat
requirements: UI-024, SHR-005
specs: 003, 008
prs: 
---

# 0045 Several proposals on the map at once

## Question

Patrick asked for the proposals to be presented as a checkbox list, so he can see several at the same time on the map. How should shown proposals relate to the one being edited and scored?

## Options

- **Chosen:** A checkbox list of every proposal, replacing the Open menu. Ticked proposals draw on the map in their own colours, beneath the open one; only the open proposal is edited and scored
- **Rejected:** Score the shown proposals together as one network, because two proposals often draw the same corridor twice (the Front Range sample and the statewide draft both run Denver to Pueblo) and the sum would count both; combining them belongs in an explicit merge (SHR-019)
- **Deferred:** A side-by-side table of each shown proposal's scorecard, which is cheap to add later since each proposal already scores on its own
- **Rejected:** Keep the Open menu and add a separate checkbox list, which would list every proposal twice

## Consequences

The Share tab's Open menu becomes the proposal list (UI-024). Colours come from a fixed palette by list position. Shown proposals are recomputed from their source each time, so a saved proposal shows as saved, not as edited. Which proposals are shown is not kept between visits.

## Notes

On 29 November 2026 Patrick asked: "could the proposals be presented as a check box list, so i can see several at the same time on the map".

## Sources

- Project chat, 29 November 2026: Patrick: "could the proposals be presented as a check box list, so i can see several at the same time on the map".
