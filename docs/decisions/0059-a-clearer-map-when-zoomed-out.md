---
title: A clearer map when zoomed out
date: 2026-12-02
status: Accepted
phase: play
source: chat
requirements: UI-018, UI-025, UI-026, WEB-016, WEB-017
specs: 005, 008
prs: 
---

# 0059 A clearer map when zoomed out

## Question

After the map could zoom out to zoom 3 (decision 0058), Patrick asked for four fixes: thin the population spikes at low zoom, stop town circles clustering and overlapping when zoomed out, make stations more prominent and bend points less, and make lines easier to click. How should each work?

## Options

- **Chosen:** Spikes and town circles follow one rule. At each zoom, take places from the most populous down and draw a place only if its mark would not touch one already drawn, measured in screen pixels. Every place returns once zoomed in far enough, the fixed spike scale of decision 0045 is kept, and the rule needs no tuning per zoom
- **Rejected:** Population cut-offs that rise as the map zooms out, as UI-018 already does below zoom 8. Suburbs of a large city still overlap at any cut-off, and empty areas lose towns they have room for
- **Rejected:** Adding a hidden place's people to the neighbour that hides it. The spikes would then disagree with the town's tooltip, and the totals would change with zoom
- **Rejected:** MapLibre's clustering of the towns source, which merges places into numbered bubbles and loses which town is which
- **Chosen:** For stations and bend points, larger stations with a thicker ring (7 px radius and a 3 px ring, 5 px for tram and bus rapid transit) and smaller, fainter bend points (2.5 px and a thin ring at reduced opacity). The sizes are placeholders chosen by eye
- **Chosen:** For clicking lines, when nothing is under the pointer, take what lies within 6 px of it (placeholder), on every clickable layer. A hit under the pointer still wins, so stations and bend points keep priority
- **Rejected:** Drawing wider invisible lines for hit testing. That only helps the user's own lines, not today's services or OpenStreetMap railways, and adds a layer for each

## Consequences

When zoomed out, the map shows the largest place in each cluster and hides its smaller neighbours, both as circles and as spikes. Hidden places can still be drawn to, since snapping (WEB-007) uses every place. A click near a line now selects it, which also makes it easier to insert a station into the selected line by accident; the 6 px reach is kept small for that reason.
