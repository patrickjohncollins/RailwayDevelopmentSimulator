---
title: Real projects not yet being built are proposals
date: 2026-11-29
status: Accepted
phase: play
source: chat
requirements: SHR-005, SVC-015, SVC-016
specs: 003, 006
prs: 
---

# 0042 Real projects not yet being built are proposals

## Question

The region's curated projects (SVC-015), such as the Colorado Connector from Denver to Pueblo, were shown only as dashed context lines that a user could copy into their own proposal. Patrick pointed out that the Connector is a real project but still a proposal, not something under construction. Should the app treat such projects as proposals?

## Options

- **Chosen:** Keep the dashed context lines and "Add to my proposal", and also list every funded or proposed project under "Real-world proposals" in the Open menu, opening each as a proposal of its own, scored as new service
- **Rejected:** Treat only `proposed` projects as proposals, since a funded project with no track or trains yet is still a proposal until it is built
- **Rejected:** Count planned projects in the baseline, which would hide their cost and riders and make them impossible to compare with a user's alternative
- **Deferred:** Write each real project as a proposal file in `docs/proposals`, which would let it be remixed on GitHub (spec 003) but duplicates the curated data

## Consequences

The statuses `funded` and `proposed` count as proposals; `construction` does not, and an operating service is part of today's baseline (SVC-008). Opening one gives a one-line proposal with a comment that cites its source and flags placeholder headways. The figures are the model's placeholders, not the project's own forecasts.

## Notes

On 29 November 2026 Patrick asked why the Colorado Connector, Denver to Pueblo, was not a proposal, then said it is a real project but still a proposal.

## Sources

- Project chat, 29 November 2026: Patrick: "The Colorado Connector is a real project - yes, but it is also still a proposal, not something under construction".
