---
title: One Colorado draft and no samples
date: 2026-11-29
status: Accepted
phase: play
source: chat
requirements: SHR-005, UI-019, UI-024
specs: 003, 005, 008
prs: 
---

# 0051 One Colorado draft and no samples

## Question

The app offered three samples (I-70 Mountain Rail, Front Range high speed, Colfax tram) and three Colorado drafts (Summit County connected, Central mountains connected, Colorado statewide network). Patrick asked to remove all but the statewide draft. What goes, and what has to change so nothing breaks?

## Options

- **Chosen:** Delete the three samples and the Summit County and central mountains drafts. The proposal list keeps the statewide draft, the real-world proposals and proposals saved in the browser
- **Chosen:** The welcome screen keeps "Start drawing" and "Open the Colorado statewide draft", and drops "See an example proposal"
- **Chosen:** Keep reading share links as before, so links made from the removed proposals still open, since a link carries the whole proposal
- **Rejected:** Keep the removed proposals in the repository but hide them in the app, which would leave files nobody opens to go stale
- **Rejected:** Fold the removed samples into the statewide draft, which already holds better versions of their lines (Front Range high speed, I-70 rail, Summit County lines)

## Consequences

The SHR-005 test now checks that the statewide draft opens and runs in the engine; the samples test is gone. The README in docs/proposals/colorado describes only the statewide draft and keeps the history of its review. The single-file prototype keeps its own built-in examples; it is a separate, older page and was not changed.

## Sources

- Project chat, 29 November 2026: Patrick wrote "remove the following proposals: Summit County connected, Central mountains connected, Colfax tram, Front Range high speed, I-70 Mountain Rail".
