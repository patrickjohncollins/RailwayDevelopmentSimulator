---
title: Use agency GTFS feeds without a licence check
date: 2026-12-03
status: Accepted
phase: hosting
source: chat
requirements: SVC-001, SVC-007, SVC-016, SVC-021
specs: 006
prs: 
size: medium
---

# 0061 Use agency GTFS feeds without a licence check

## Question

Should the data build use an agency's GTFS feed only once its terms clearly allow publishing derived data, as SVC-001's `publishDerived` flag requires today? That rule kept the UTA, Rio Metro and Sun Tran feeds out (decision 0053), forced their lines to be hand-entered with stops matched by name, and would mean a licence review for each of thousands of feeds at world scale (decision 0060).

## Options

- **Chosen:** Use any agency's published GTFS feed, for today's services and for exact stop coordinates, without checking its terms first. This is a free and open source project for more public transit, a goal transit agencies share
- **Chosen:** Keep the courtesies that cost nothing: name each feed and its agency as the source, say the timetables are unofficial and not endorsed, and take a feed down if its agency objects (SVC-016)
- **Rejected:** Publish derived data only from feeds whose terms clearly allow it, with `publishDerived: false` as the default (decisions 0053 and 0060 as first written)
- **Rejected:** An allowlist of licences known to permit derived data, which still leaves most of the world's feeds out
- **Deferred:** Building it. The specs change with the work: SVC-001's `publishDerived` flag defaults to `true` (or goes), the UTA, Rio Metro and Sun Tran feeds join the build, and their feeds replace the hand-entered lines of SVC-021

## Consequences

Reverses the rejected option in decision 0053 that left the UTA, Rio Metro and Sun Tran feeds out. Exact stop positions from the feeds end name matching for every existing line a feed covers, which is how the Farmington mix-up happened; proposed lines that no feed holds still need a guard. At world scale, GTFS becomes an available source wherever an agency publishes a feed, and the Mobility Database lists over 6,000 of them. Nothing is built yet.

Unchanged: raw feeds are still not republished (SVC-007), and the services file still holds no OpenStreetMap data (SVC-017), which is about OSM's licence, not the agencies'.

## Sources

- Project chat, 3 December 2026: Patrick: "I am unconcerned about the license issues on GTFS feeds. This is a free and open source project dedicated to the expansion of public transit options globally. Transit agencies are naturally aligned with this goal."
- [docs/global-expansion.md](../global-expansion.md)
