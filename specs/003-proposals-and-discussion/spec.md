# 003 Proposals and discussion

Status: Implemented in part (SHR-001 to SHR-006 in the prototype and the web app; SHR-010 to SHR-027 are Draft; SHR-007 to SHR-009 are Retired)
Code: [`packages/engine/src/index.ts`](../../packages/engine/src/index.ts), [`apps/web/src/lib/share.ts`](../../apps/web/src/lib/share.ts), [`prototype/src/app.html`](../../prototype/src/app.html)

## Purpose

A proposal is the unit people share and discuss, like a pull request on the world's rail network. People should be able to fork each other's ideas and talk about specific stations and segments.

## Requirements

### SHR-001 Proposal format
Status: Implemented · Verification: test

A proposal SHALL be a JSON object with `name`, `author`, `lines` and `comments`. Each line SHALL have `name`, `mode` (`hsr`, `reg` or `tram`), `hw` (headway, minutes), `hours`, optional `color`, and `st`, an ordered list of stations with `name`, `lon`, `lat`, an optional `id` (a town, or an OSM station on the real map), optional `via` bend points to the next station (SIM-021) and an optional `pass: true` for a station trains pass (SIM-033). Inside the app a line MAY also carry `base`, the timetable of an existing service (SVC-008); it is never kept on import (SHR-003). The format has no version field yet. Proposals made before decision 0041 also carry `scen`, a scenario id; it SHALL be ignored, so their share codes still open.

### SHR-002 Share codes
Status: Implemented · Verification: test

A proposal SHALL be shareable as a share code: the UTF-8 JSON encoded as base64. Decoding a share code SHALL give back an equal proposal, including non-ASCII text such as "Cañon City".

### SHR-003 Safe import
Status: Implemented · Verification: test

Importing a proposal from someone else SHALL validate and limit it:
- reject input that is not an object with a `lines` array;
- drop lines with an unknown mode and stations with non-numeric or out-of-range coordinates;
- clamp headway to 2 to 240 minutes and service hours to 1 to 24;
- keep a line's right of way (SIM-041) only when it is `rail`, `new` or `road`;
- accept only `#rrggbb` colors, and drop any `scen` field (decision 0041);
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

The user SHALL be able to save proposals in the browser and reopen them, and to open, from the proposal list of UI-024, the Colorado statewide draft in `docs/proposals/colorado` (decisions 0038, 0051 and 0055). It SHALL also offer, under "Real-world proposals", each curated project (SVC-015) that is funded or proposed but not under construction, opened as a new proposal of that one line, scored as new service, with a comment giving its status, expected opening, note, placeholder flag and source (decision 0042). Saving SHALL fail gracefully when browser storage is unavailable.

### SHR-006 Anchored comments
Status: Implemented · Verification: manual

The user SHALL be able to add a comment with their name, anchored to the whole proposal, a line or a station. Comments SHALL travel with the proposal in share codes.

### SHR-007 Published proposals
Status: Retired · Verification: test

Retired on 28 November 2026 (decision 0035): proposals are published as GitHub repositories (SHR-012, SHR-017), and scores are re-run by the indexer (SHR-020) instead of a publishing server.

A signed-in user SHOULD be able to publish a proposal to a server, giving it a public URL, an author and a version history. The server SHALL re-run the engine on publish so published scores cannot be tampered with.

### SHR-008 Forks
Status: Retired · Verification: test

Retired on 28 November 2026 (decision 0035): replaced by remixing through GitHub forks (SHR-018).

Any user SHOULD be able to fork a published proposal. A fork SHALL record its parent and version.

### SHR-009 Votes and region boards
Status: Retired · Verification: test

Retired on 28 November 2026 (decision 0035): replaced by GitHub stars (SHR-021) and the gallery (SHR-020).

Users SHOULD be able to vote on published proposals, and browse a board per region sorted by votes, recency or score.

### SHR-010 Compare view
Status: Draft · Verification: manual

Users SHOULD be able to compare two proposals side by side with the difference in every scorecard figure.

### SHR-011 Content licence
Status: Draft · Verification: review

Published proposals SHALL be licensed CC BY-SA 4.0. The publish screen SHALL say so, and every proposal repository SHALL carry that licence in its `LICENSE` file (SHR-012).

## GitHub-first sharing

Decision 0035 puts each published proposal in a GitHub repository its author owns. The requirements below are Draft: they describe the design analysed on 28 November 2026, and they will change where a spike shows GitHub behaves differently. None of them is built yet. Proposals stay usable without GitHub: viewing, drafting, local saving and share links need no account (SHR-023).

### SHR-012 Proposal repositories
Status: Draft · Verification: test

A published proposal SHALL be a public GitHub repository owned by its author, holding one proposal laid out as in SHR-013 and tagged with the topic `railsim-proposal`. A new proposal SHALL start from the project's template repository, which provides the folder layout, a CC BY-SA 4.0 `LICENSE`, and a README. The template's own files SHALL be released under CC0 1.0, so that no project code or licence terms other than the proposal's own reach the author's repository.

### SHR-013 Merge-friendly files
Status: Draft · Verification: test

A proposal in a repository (format version 2, decision 0027) SHALL be a folder of UTF-8 JSON files:
- `proposal.json`: `format` (`2`), `name`, `region`, `parents` (a list of `{repo, sha}`), and `credits` (a list of authors);
- `lines/<line id>.json`: one file per new line, with the fields of SHR-001 plus `id`, and stations with an `id` (SHR-025);
- `changes/<baseline line id>.json`: one file per existing service the proposal changes (SHR-015);
- `comments/<comment id>.json`: one file per anchored comment (SHR-006).

Files SHALL be written in one canonical layout: keys in a fixed order, two-space indent, each station on its own text line, coordinates with exactly 6 decimal places, LF line endings and a final newline. The engine package SHALL provide a formatter for this layout, and formatting a proposal that was read from formatted files SHALL give byte-identical files. Scores, costs, riders and any other figure the engine computes SHALL NOT be stored in the files. The share code (SHR-002) SHALL carry the same data as one JSON document, and a share code made before format 2 SHALL still open, with fresh ids given to its lines and stations.

### SHR-014 Stable ids
Status: Draft · Verification: test

Every line, station, existing-service change and comment SHALL have an id made when it is created, of a type prefix (`ln-`, `st-`, `cm-`) and 6 or more random lower-case letters and digits, that never changes afterwards. Renaming, moving or reordering an object SHALL keep its id. Importing (SHR-003) SHALL replace a missing, malformed or duplicate id with a fresh one.

### SHR-015 Changes to existing services
Status: Draft · Verification: test

A proposal SHALL be able to change an existing service (SVC-008), not only add new lines. A change SHALL name the baseline line it changes (`of`, the SVC-005 line id), the data release it was made against (`baseline`), and an `action`: `modify` (new headway or hours), `extend` (stations added at either end), `truncate` (cut back to a named station) or `close`. Values SHALL be absolute (the new headway, not a factor). When the line named in `of` is missing from the current data release, the app SHALL show the change as stale and leave it out of the score, without deleting it. Import SHALL apply the same limits as SHR-003 to changes, and a change SHALL never give the proposal a `base` timetable (SVC-008).

### SHR-016 Sign in with GitHub
Status: Draft · Verification: test

People SHALL sign in with a GitHub App through the site's sign-in route (WEB-025). The app SHALL request only the Contents, Pull requests, Issues and Metadata repository permissions and the Starring account permission, and SHALL NOT request the Administration permission, use an OAuth App, or use the `repo` or `public_repo` scopes. The app SHALL ask people to install it on selected repositories only, so it can write to their proposal repositories and nothing else. The user's token SHALL be kept only in an encrypted, HttpOnly, Secure, SameSite cookie set by the route; it SHALL NOT be readable by the page's JavaScript, stored in browser storage, or logged. Signing out SHALL clear the cookie and revoke the token.

### SHR-017 Publish and save
Status: Draft · Verification: manual

Publishing SHALL take the person to GitHub's own create-from-template page with the template, the owner and a repository name made from the proposal's name already filled in (decision 0035). After they create it, the app SHALL send them to the GitHub App's install page to grant access to that one repository, then return them to the app, find the new repository by itself within 2 minutes without asking for its name, and write the proposal's files to it as the first commit.

Each save SHALL be one commit of all changed files, with a message the person can edit, so the repository's history is the proposal's version history. A save SHALL be refused without writing anything when the repository has moved on since the open copy was loaded (SHR-026), and the app SHALL offer to merge the newer version first (SHR-019).

Manual check: publish a sample from an account that has never used the app (create, grant, return), save twice, and see three commits on GitHub.

### SHR-018 Remix
Status: Draft · Verification: manual

Remixing someone else's published proposal SHALL fork its repository on GitHub, so changes can go back as a pull request, and SHALL add the original's repository and commit to `parents` and its authors to `credits`. When the user already owns a repository in that fork network, the app SHALL offer to open it, or to make an unlinked copy from the template that still records `parents` and `credits`. Either way the remix SHALL stay linked to its original through `parents`, so it can take in the original's later changes (SHR-027). Manual check: remix a sample from a second account and open a pull request back to it.

### SHR-019 Merge two proposals
Status: Draft · Verification: test

The app SHALL merge two proposals by object id (SHR-014), not by text, using a three-way merge: the base SHALL be their common commit when the repositories share history, and empty otherwise. Changes to different objects, or to different fields of one object, SHALL merge without asking. These SHALL be shown as conflicts for the user to settle, on the map with both versions drawn and the scorecard for each choice: the same field set to different values, an edit to an object the other side deleted, and stations inserted at the same place in a line. New lines that share most of their route with another line SHALL raise a warning, not a conflict. The merged proposal SHALL list both sides in `parents`, carry every author in `credits`, and pass the checks of SHR-003 before it is saved, as a commit when the user owns the target repository, as a pull request when the repositories share history, and otherwise as a new proposal.

### SHR-020 Gallery index and trusted scores
Status: Draft · Verification: test

A scheduled GitHub Action in this repository SHALL find repositories tagged `railsim-proposal` at least once an hour, read the proposal at its latest commit, apply the checks and limits of SHR-003, re-run the engine against the data release the site serves (WEB-023), and write a gallery file and one validated snapshot per proposal to an R2 bucket kept apart from the OSM-derived data releases (principle 8). The gallery SHALL list each proposal's name, owner, stars, region, grade, headline figures, last update, scored commit and data release. The app SHALL read the gallery and snapshots only from the site, never from GitHub's API in the browser. Every score the app shows for a published proposal SHALL be the indexer's, never a figure read from a repository (principle 6), and the indexer SHALL re-score every listed proposal when the site moves to a new data release. The gallery SHALL be sortable by stars, recency and grade, and filterable by region and by the map area in view.

### SHR-021 Stars
Status: Draft · Verification: manual

A signed-in user SHALL be able to star and unstar a published proposal from the app; a star is a GitHub star on its repository, and the gallery's count SHALL be GitHub's. Manual check: star a proposal in the app and see it on GitHub, then see the count in the gallery after the next index run.

### SHR-022 Gallery moderation
Status: Draft · Verification: test

The indexer SHALL list a repository only when its proposal passes SHR-003, GitHub detects its licence as CC BY-SA 4.0, and its owner's account is at least 7 days old (placeholder, to tune). A file `moderation/hidden.json` in this repository, changed only by reviewed pull request, SHALL list repositories and owners to leave out, each with a reason, and the indexer SHALL honour it. Every gallery entry SHALL have a Report link that opens a prefilled issue in this repository.

### SHR-023 No account to look or draft
Status: Draft · Verification: manual

Browsing the gallery, opening a published proposal, drawing, local saving (SHR-005), share codes and `#p=` links SHALL work without signing in. A GitHub account SHALL be needed only to publish, save to a repository, remix, merge into a repository, star or comment on GitHub. The app SHALL let a signed-out user download a proposal folder as a zip in the SHR-013 layout. Manual check: in a private window, open the gallery, open a proposal, change it and share a link.

### SHR-024 Discussion on GitHub
Status: Draft · Verification: manual

Comments on a published proposal SHOULD be issues in its repository, created from the app with a first line naming the anchor (`Anchor: proposal`, `Anchor: line ln-…` or `Anchor: station st-…`), and the app SHOULD show them anchored on the map like SHR-006 comments, as escaped text (SHR-004). The proposal's owner moderates them with GitHub's own tools.

### SHR-025 Copied coordinates only
Status: Draft · Verification: test

A station's `lon` and `lat`, and every bend point, SHALL be stored in the proposal as coordinates (SHR-013) and SHALL be the only thing the engine and the app use to place it, so a proposal opens and scores the same offline, outside any region the project has data for, and after OpenStreetMap changes. A proposal SHALL NOT store a reference to a station or track in the map data (an OSM element or a data release id) beside its coordinates (decision 0035); import (SHR-003) SHALL drop any such field. Snapping a station copies the map station's coordinates once, and the proposal's station SHALL NOT move afterwards unless the person moves it. When merging (SHR-019), two new stations at the same coordinates, or within 25 m (placeholder) of each other, SHALL be offered to the person as the same place to combine, never combined unasked.

A proposal is the planner's own work, not a derivative of OpenStreetMap (decision 0036): its station positions and bend points are where the planner chose to put them, even when they snapped to a mapped station. To keep it that way, the app SHALL copy positions only for stations and points the person picks or snaps one at a time, and SHALL NOT offer to copy a whole existing line, network or area into a proposal; where a line follows existing track, the app SHALL store bend points the person placed, or the route simplified to at most one point per 500 m (placeholder), never the track's full OSM geometry. Changes to existing services (SHR-015) SHALL refer to the baseline line by its id (`of`) and SHALL NOT copy its geometry. Proposal files SHALL carry the CC BY-SA 4.0 licence alone. The app SHALL credit "© OpenStreetMap contributors" wherever it shows a proposal on the map, as it does for the map itself (WEB-004).

### SHR-026 Always open the latest version
Status: Draft · Verification: test

Opening a published proposal, from the gallery, a link or the author's own list, SHALL load its files from the latest commit of its repository on GitHub every time, through the site's own route (WEB-025) so the app's requests stay on its own site (WEB-003). For the person's own repositories the route SHALL read through the GitHub API with their token, which skips the up to 5 minute cache of GitHub's raw file host, so an author always sees what they last saved. For other people's repositories the route MAY cache files for up to 5 minutes. The app SHALL show which commit is open, with its time and author. While a proposal is open, the app SHALL check for a newer commit at least every 5 minutes and before each save, and when there is one, SHALL say so and offer to reload it or to merge it with the open copy's unsaved edits (SHR-019). When GitHub cannot be reached, the app SHALL open the indexer's latest snapshot (SHR-020) and say how old it is. Figures in the gallery SHALL stay the indexer's (SHR-020), refreshed hourly, and SHALL be labelled as scored at an older commit when the opened proposal is newer.

### SHR-027 Update a remix from its original
Status: Draft · Verification: test

When a proposal's original (its first entry in `parents`) has commits newer than the one recorded, the app SHALL tell the remix's owner and offer to take in those changes, as a three-way merge (SHR-019) with the recorded commit as the base, whether or not the remix shares git history with the original. After the merge is saved, the app SHALL update the recorded commit in `parents`.

## Open questions

- Should published proposals be public by default, with private drafts as an option? GitHub-first answers this for now: published repositories are public, drafts stay in the browser.
- ~~Which sign-in methods: email links, GitHub, Google, OpenStreetMap accounts?~~ GitHub (decision 0035). Guest publishing without GitHub is parked.
- ~~References to map data instead of copied coordinates?~~ Copied coordinates only, with no map reference beside them (SHR-025). Proposals are treated as the planner's own work, not OSM derivatives, so constitution principle 8 stands unchanged (decision 0036).
- ~~Create repositories from the app, or on github.com?~~ On github.com, prefilled, with access to that one repository (SHR-016, SHR-017).
- Confirm in the spike that GitHub allows one repository per account in a fork network, and whether a fork can be named differently from its parent.
