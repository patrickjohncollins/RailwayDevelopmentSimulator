---
title: Open on a blank proposal
date: 2026-11-29
status: Accepted
phase: play
source: chat
requirements: UI-019
specs: 008
prs: 
---

# 0047 Open on a blank proposal

## Question

After the first visit, the app opened on the I-70 sample, which draws three lines before the user has done anything. Patrick asked for those lines to be removed. What should the app open on?

## Options

- **Chosen:** A blank proposal every time, unless the address holds a shared proposal. The samples, the Colorado drafts and saved proposals stay one click away in the proposal list (UI-024) and on the welcome screen
- **Rejected:** Reopen the last proposal saved in the browser, because the saved list holds several proposals and the app does not record which one was last open; it can be added later if wanted
- **Rejected:** Keep opening on the sample after the first visit, which put lines on the map that the user did not draw

## Consequences

Today's services and real projects still show on the map, and the scorecard shows no change until the user draws a line or opens a proposal. A shared link (WEB-011) still opens its proposal.

## Notes

This reverses the part of decision 0037 that opened returning visitors on a scored sample.

## Sources

- Project chat, 29 November 2026: Patrick wrote "the ui opens by default with three lines, i would like these removed".
