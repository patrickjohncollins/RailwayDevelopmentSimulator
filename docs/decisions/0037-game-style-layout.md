---
title: Game-style layout around the map
date: 2026-11-29
status: Accepted
phase: play
source: chat
requirements: UI-001, UI-005, UI-006, UI-013, UI-014, UI-015, UI-016, UI-017, UI-018, UI-019, UI-020, UI-021, UI-022, UI-023, MAP-008, MAP-012
specs: 002, 008
prs: 
---

# 0037 Game-style layout around the map

## Question

The side panel had grown to about 5,300 pixels of ten stacked sections, results mixed today's services with the proposal, and the phone layout stacked the map above a long page. How should the interface be laid out so it reads like a game for a wide public, and still shows every number?

## Options

- **Chosen:** A heads-up strip on the map with riders, capital against budget, cost per trip and goals, as in Mini Metro, Cities: Skylines and Transport Fever
- **Chosen:** A side panel with four tabs (Lines, Results, Share, Learn) instead of one long scroll
- **Chosen:** The line card as the one home for a line; the panel lists lines one row each
- **Chosen:** Results show today, with the proposal, and the change, and list the proposal's changes one row each, the way Remix and Conveyal compare a scenario with its baseline
- **Chosen:** A bottom sheet with three heights on phones, with the map always filling the screen
- **Chosen:** A first-run screen of challenge cards instead of opening on a scored sample
- **Chosen:** The basemap follows the system theme when the map opens
- **Rejected:** Keep the single scrolling panel and only fix its defects
- **Rejected:** Icon-only tool buttons; each tool keeps a text label and its key (WEB-014)
- **Rejected:** Switch the basemap live when the theme changes; it would rebuild every map layer and source mid-session
- **Deferred:** A typed station search so drawing works without a pointer
- **Deferred:** Line width by frequency, and a schematic network view

## Consequences

Spec 008 gains UI-013 to UI-023 and changes UI-001, UI-005 and UI-006; spec 002 changes MAP-008 and MAP-012. The tool bar moves to a column on the left so the top edge holds the strip. The changes list is ready for SHR-015, which will add changes to existing services as rows of their own. Several sizes are placeholders until checked with users: the 900 px breakpoint, the sheet heights, and the 5,000-person cut-off for town labels below zoom 8.

## Notes

The review compared OpenTTD (from the earlier study), Mini Metro, Cities: Skylines, Transport Fever 2, NIMBY Rails, Remix by Via, Conveyal, TransitWand and frequency network maps, from knowledge of those products rather than fresh hands-on testing. The heads-up strip never replaces the Results tab, so no number is hidden (constitution 9).

## Sources

- Project chat, 29 November 2026: Patrick asked for an analysis of the interface quality, including game interfaces and professional transit tools, then said "do it all" to the recommendations.
- [Railway Simulator UI Review](https://claude.ai/artifact/WhsNmgz4j9vT6dAC8GgDdV), 29 November 2026
- [What to borrow from OpenTTD's interface](https://claude.ai/artifact/M3UXm1GPFEZSigitWnaFsG), 28 November 2026
