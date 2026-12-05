---
title: Prototype a new interface before choosing one
date: 2026-12-05
status: Proposed
phase: future
source: chat
requirements: 
specs: 008
prs: 
size: large
---

# 0067 Prototype a new interface before choosing one

## Question

Patrick asked for an entirely new user interface, built as several prototypes, so that he can choose the features he likes most from each and combine them into one final product (project thread, 5 December 2026). What should the prototypes try, and how should he compare them?

## Options

- **Open:** A. Atlas: a world start page, a full-screen topographic map with a labelled tool rail and heads-up strip, a line card beside the line, and a construction timeline with opening years
- **Open:** B. Network diagram: drag through stations to draw a line, a schematic map that morphs to geography, line width by frequency, moving trains, and a big rider count
- **Open:** C. Workbench: three panes, station tables, service by time of day (UI-009), a line profile, and two scenarios scored side by side with a change column
- **Open:** D. Pocket: a guided phone-first flow with challenges, typed station search, a bottom sheet and swipeable plain-language results
- **Rejected:** Rewrite the production app in place for each idea; four rewrites would cost far more than four static previews and would disturb the live site
- **Deferred:** Combining the chosen features into the production app, with spec 008 changes, once Patrick has made his picks

## Consequences

The four prototypes are single static pages in `prototype/ui-lab/`, outside the production app, each running the real engine on the Colorado sketch region, with a comparison page that has a feature checklist per prototype. They differ on purpose in layout, drawing, the map, service editing, results and phone use, rather than being four skins of one layout. Which features to keep stays open until Patrick ticks them. Nothing in the live app changes. `npm run ui-lab` rebuilds the pages from `prototype/ui-lab/src/`, inlining the engine as the single-file prototype does. The prototypes score the proposal alone on the hand-sketched Colorado region, without today's services, the real map tiles or the Swiss data. The time-of-day editor in C passes the engine an equivalent single headway, since UI-009 is still Draft. Budgets, challenge goals, build years and the frequency-to-width scale are placeholders. The final product needs spec changes to spec 008 and probably spec 002 before any code moves into `apps/web`.

## Notes

The prototypes reuse the earlier interface research: the OpenTTD study (decision 0019), the game-style layout review (decision 0037) and the UI audit notes in the project files. Deferred items from 0037 are tried here: typed station search (D), line width by frequency and a schematic network view (B).

## Sources

- Project thread "Prototype new user interface options", 5 December 2026: "consider developing an entirely new user interface. produce several prototypes, allow me to choose the features i like most from each to create a final product"
