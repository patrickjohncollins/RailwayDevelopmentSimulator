---
title: Rotate the 3D map
date: 2026-11-29
status: Accepted
phase: play
source: chat
requirements: WEB-018, WEB-019, WEB-026
specs: 005
prs: 
---

# 0050 Rotate the 3D map

## Question

Patrick asked to be able to rotate the map in 3D mode. Until now the 3D view only tilted and stayed north-up. How should rotation work without getting in the way of drawing?

## Options

- **Chosen:** Rotate only while 3D is on, with right-drag, a two-finger twist, Shift and the arrow keys, N for north, and a compass button that turns the map back to north and keeps the tilt
- **Rejected:** Allow rotation on the flat map too, which makes it easy to lose north by accident while drawing for little gain in a map view
- **Rejected:** Let the compass reset the tilt as well as the heading, since leaving 3D already flattens the map
- **Rejected:** Q and E keys for rotation, which sit next to the tool keys and are easy to press by mistake

## Consequences

Drawing is unchanged because it uses the left button or one finger and snaps by screen distance. The compass shows only in 3D, and the 3D button moves down to make room for it.
