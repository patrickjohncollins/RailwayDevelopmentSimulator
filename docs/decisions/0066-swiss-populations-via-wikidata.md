---
title: Swiss town populations from BFS figures, read through Wikidata
date: 2026-12-05
status: Accepted
phase: hosting
source: chat
requirements: DATA-013, DATA-014
specs: 004
prs: 
size: small
---

# 0066 Swiss town populations from BFS figures, read through Wikidata

## Question

The first Swiss release took town populations from OpenStreetMap, and 1,034 of its 3,684 places had placeholder populations. Patrick asked for official populations (5 December 2026, "Merge, publish and improve"; docs/switzerland.md names the Federal Statistical Office, BFS). The BFS publishes populations by municipality, but not with a position for each, which the official places file (DATA-013) needs to match places to OpenStreetMap. Where should the build read them from?

## Options

- **Chosen:** Wikidata: one query returns every current municipality with its BFS number, coordinates, populations by date and its names in German, French, Italian and Romansh. Wikidata's Swiss municipal populations are imported from the BFS, and Wikidata is CC0 (Claude's choice, open to change)
- **Deferred:** The BFS's own population tables joined to municipal positions from swisstopo's boundaries. It is closer to the source, but needs two downloads, a polygon centroid step and BFS table identifiers that change between years
- **Deferred:** The BFS's 100 m population grid (STATPOP), which suits the finer population model of DATA-007 better than a per-municipality count
- **Rejected:** Keep OpenStreetMap populations, which are missing for about a quarter of places

## Consequences

A municipality's population lands on the OpenStreetMap place of the same name, as US Census places do, so a municipality made of several villages counts all its people at its main place. Names are matched in every national language, with canton suffixes and bilingual names such as Biel/Bienne split, because OpenStreetMap uses local names. Wikidata can lag the BFS by a year and could be edited in error; the build stops if fewer than 1,000 municipalities come back. The source label in the app names the BFS and Wikidata.

## Sources

- Project chat, 5 December 2026: Patrick: "Merge, publish and improve"
- [docs/switzerland.md](../switzerland.md)
- [Wikidata property P771, Swiss municipality code](https://www.wikidata.org/wiki/Property:P771)
