---
title: Bus rapid transit as a fourth mode
date: 2026-11-29
status: Accepted
phase: framing
source: chat
requirements: SIM-002
specs: 000, 001
prs: 
---

# 0043 Bus rapid transit as a fourth mode

## Question

RTD is building East Colfax Bus Rapid Transit on the street where the Colfax tram sample runs. The model had only rail modes, so it scored the tram against no transit at all and overstated its riders. The constitution named three modes. How should buses enter the model?

## Options

- **Chosen:** Amend the constitution to four modes and add bus rapid transit as a first-class mode with its own parameters, which users can draw and which can appear in the baseline
- **Rejected:** A baseline-only bus line that users cannot draw, which keeps the constitution as it was but leaves BRT as something to compare against rather than an option to propose
- **Rejected:** Note on the tram that its riders are overstated, and leave buses out of the model
- **Rejected:** Remove the Colfax tram from the samples and the statewide draft

## Consequences

The constitution changes first, in its own pull request, as it requires. A later pull request adds the `brt` mode to SIM-002 with placeholder parameters, a drawing tool, map styles and knowledge, and puts East Colfax BRT in the baseline as a project under construction. Ordinary bus routes stay out of the model: only bus rapid transit, with its own lanes and stations, is a mode.

## Notes

On 29 November 2026 Patrick pointed out that something on Colfax is under construction. It turned out to be bus rapid transit. Offered a baseline-only bus line or a fourth mode, he chose the fourth mode.

## Sources

- Project chat, 29 November 2026: Patrick: "on the other hand, the colfax tram is under construction", then chose "Add BRT as a fourth mode".
- RTD, [Groundbreaking marks next phase of East Colfax BRT](https://www.rtd-denver.com/community/news/2026/groundbreaking-marks-next-phase-of-east-colfax-brt-as-construction-advances-in-aurora), 2026.
- FTA, [East Colfax Avenue BRT project profile](https://www.transit.dot.gov/sites/fta.dot.gov/files/2023-03/CO-Denver-East-Colfax-Avenue-BRT-Project-Profile-FY24.pdf).
