# 003 Proposals and discussion

Status: Implemented in part (SHR-001 to SHR-006 in the prototype and the web app; SHR-007 to SHR-011 are Draft)
Code: [`packages/engine/src/index.ts`](../../packages/engine/src/index.ts), [`apps/web/src/lib/share.ts`](../../apps/web/src/lib/share.ts), [`prototype/src/app.html`](../../prototype/src/app.html)

## Purpose

A proposal is the unit people share and discuss, like a pull request on the world's rail network. People should be able to fork each other's ideas and talk about specific stations and segments.

## Requirements

### SHR-001 Proposal format
Status: Implemented · Verification: test

A proposal SHALL be a JSON object with `name`, `author`, `scen` (scenario id), `lines` and `comments`. Each line SHALL have `name`, `mode` (`hsr`, `reg` or `tram`), `hw` (headway, minutes), `hours`, optional `color`, and `st`, an ordered list of stations with `name`, `lon`, `lat`, an optional `id` (a town, or an OSM station on the real map), optional `via` bend points to the next station (SIM-021) and an optional `pass: true` for a station trains pass (SIM-033). Inside the app a line MAY also carry `base`, the timetable of an existing service (SVC-008); it is never kept on import (SHR-003). The format has no version field yet.

### SHR-002 Share codes
Status: Implemented · Verification: test

A proposal SHALL be shareable as a share code: the UTF-8 JSON encoded as base64. Decoding a share code SHALL give back an equal proposal, including non-ASCII text such as "Cañon City".

### SHR-003 Safe import
Status: Implemented · Verification: test

Importing a proposal from someone else SHALL validate and limit it:
- reject input that is not an object with a `lines` array;
- drop lines with an unknown mode and stations with non-numeric or out-of-range coordinates;
- clamp headway to 2 to 240 minutes and service hours to 1 to 24;
- accept only `#rrggbb` colors, and only a scenario id of 1 to 20 lowercase letters or digits, otherwise `sandbox`;
- keep a station's `id` only if the current region has a place with that id;
- keep `pass` only when it is exactly `true`, and drop any line's `base` (SVC-008);
- keep at most 20 bend points per station, dropping any with non-numeric or out-of-range coordinates;
- cut names to 80 characters (proposal), 60 (line, station), 40 (author, commenter) and comment text to 1,000;
- keep at most 50 lines, 100 stations per line and 200 comments.

### SHR-004 Text is never markup
Status: Implemented · Verification: review

All user-supplied text (names, comments) SHALL be rendered as escaped text, never as HTML or SVG markup.

### SHR-005 Local save
Status: Implemented · Verification: manual

The user SHALL be able to save proposals in the browser and reopen them, and to open the built-in samples. Saving SHALL fail gracefully when browser storage is unavailable.

### SHR-006 Anchored comments
Status: Implemented · Verification: manual

The user SHALL be able to add a comment with their name, anchored to the whole proposal, a line or a station. Comments SHALL travel with the proposal in share codes.

### SHR-007 Published proposals
Status: Draft · Verification: test

A signed-in user SHOULD be able to publish a proposal to a server, giving it a public URL, an author and a version history. The server SHALL re-run the engine on publish so published scores cannot be tampered with.

### SHR-008 Forks
Status: Draft · Verification: test

Any user SHOULD be able to fork a published proposal. A fork SHALL record its parent and version.

### SHR-009 Votes and region boards
Status: Draft · Verification: test

Users SHOULD be able to vote on published proposals, and browse a board per region sorted by votes, recency or score.

### SHR-010 Compare view
Status: Draft · Verification: manual

Users SHOULD be able to compare two proposals side by side with the difference in every scorecard figure.

### SHR-011 Content licence
Status: Draft · Verification: review

Published proposals SHALL be licensed CC BY-SA 4.0, and the publish screen SHALL say so.

## Open questions

- Should published proposals be public by default, with private drafts as an option?
- Which sign-in methods: email links, GitHub, Google, OpenStreetMap accounts?
