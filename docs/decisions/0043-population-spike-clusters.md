---
title: Population spikes as clusters on a fixed scale
date: 2026-11-29
status: Accepted
phase: geography
source: chat
requirements: WEB-017
specs: 005
prs: 
---

# 0043 Population spikes as clusters on a fixed scale

## Question

Scaling population spikes to the places in view (decision 0015, PR 28) let mountain towns stand out when zoomed in, but heights changed with every pan and zoom, so a spike no longer meant a number of people. Patrick asked to revert it. Places still differ enormously: Denver has 715,522 people and Breckenridge 5,078, so on one fixed scale either Denver dwarfs the map or the towns vanish. How should a large population be shown?

## Options

- **Chosen:** A fixed scale where a large place is a cluster of columns: one column per 20,000 people, 50 px tall, laid out on a hexagonal grid, at most 61 columns, after which each column stands for more people
- **Rejected:** Spike height scaled to the places in view, which was tried and reverted because heights stopped comparing places
- **Rejected:** One column per place on a fixed scale of 240 px per million people, where Breckenridge is about 1 px tall next to Denver's 172 px
- **Rejected:** Square-root or log heights, which hide how much bigger a city is
- **Deferred:** Merging the clusters of neighbouring places into one metro cluster at low zooms, if Denver's suburbs overlap too much

## Consequences

Heights mean the same everywhere: 2.5 px per 1,000 people, so Breckenridge is a 13 px column and Denver a cluster of 36 columns of 50 px. A city reads as a wider cluster rather than one column towering over the map. Colorado's 507 places make 644 columns, and the cap keeps the largest world cities to 61 columns each. The numbers are display choices, not model parameters, and can be tuned.

## Notes

The legend says how many people one spike stands for.

## Sources

- Project thread, 29 November 2026: Patrick: "rescaling the population spikes based on the viewport was a bad idea, i would like to revert that. the problem remains that certain places have much higher populations than others. i wonder how larger populations could be represented by a cluster of spikes."
