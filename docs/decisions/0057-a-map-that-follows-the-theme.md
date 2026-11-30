---
title: A map that follows the theme
date: 2026-11-30
status: Accepted
phase: play
source: chat
requirements: UI-022
specs: 008
prs: 
---

# 0057 A map that follows the theme

## Question

Patrick asked whether the map supports dark mode: the interface switched with the system theme, but the basemap, terrain and labels did not. The map chose its light or dark basemap once, when it opened, and its hillshade, 3D sky, station fills and line casings were light in both themes. How should the map follow the theme?

## Options

- **Chosen:** Repaint the open map in place when the theme changes. The light and dark styles share their layer ids, so only paint values change, and the view, the proposal, 3D terrain and every source stay as they are. The hillshade, 3D sky, station fills, line casings and population spikes get dark variants of their own
- **Rejected:** Rebuild the whole style with `setStyle`, which reloads every source and drops the proposal, today's services, the terrain and the spikes until each is drawn again
- **Deferred:** A light, dark and system switch inside the app. The map already follows `data-theme` on the page, so a switch only needs to set it
- **Rejected:** Keep the white station fills and casings in the dark theme, which glare on a dark basemap and make small stations look like towns

## Consequences

A system that changes theme at sunset now changes the map too, without a reload. The dark colours are placeholders chosen by eye against the app's colour tokens; a test checks that labels keep AA contrast in both themes.
