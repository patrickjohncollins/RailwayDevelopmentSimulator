---
title: Remove scenarios and challenges
date: 2026-11-29
status: Accepted
phase: play
source: chat
requirements: MAP-008, MAP-009, SHR-001, SHR-003, SHR-005, SHR-013, WEB-011, UI-013, UI-014, UI-019
specs: 002, 003, 005, 008
prs: 
---

# 0041 Remove scenarios and challenges

## Question

The app had a Scenario dropdown with four challenges (Sandbox, I-70 Mountain, Front Range spine, Urban trams), each a budget and goals to meet, shown as a budget meter and goal ticks in Results, goal marks in the heads-up strip, and cards on the welcome screen. They came in with the first prototype (pull request #1, MAP-009) and no request from Patrick asked for them. Should the app keep them?

## Options

- **Chosen:** Remove scenarios, budgets and goals entirely, judge a proposal by its scorecard alone, and open the Colorado drafts (0038) from the Open menu instead
- **Rejected:** Keep the challenges as they are, since nothing in the brief asks for them and their budgets and goals are placeholders that steer what people draw
- **Rejected:** Demote them to an optional Challenges entry, which keeps the code and specs for a feature nobody asked for
- **Rejected:** Rename the dropdown to say what it does, which keeps the same unrequested feature

## Consequences

MAP-009 is retired. The scorecard, heads-up strip (UI-013) and welcome screen (UI-019) no longer show a budget or goals; the strip keeps riders, capital cost and cost per trip with its grade. A proposal has no `scen` field (SHR-001, SHR-013). Import drops `scen` from older proposals (SHR-003), so old share codes and links still open. The welcome screen offers a blank proposal, the example and the Colorado statewide draft, and the Open menu lists the three Colorado drafts beside the samples (SHR-005). The welcome-screen cards of 0037 go with the scenarios. The prototype loses its scenario chooser too.

## Notes

On 29 November 2026 Patrick asked how the Colorado drafts connected with the Scenario dropdown, then what in his requirements asked for a budget and goals, and chose to remove them.

## Sources

- Project chat, 29 November 2026: Patrick: "remove entirely".
