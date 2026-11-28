# 009 Knowledge base

Status: Implemented
Owner: Patrick
Related: constitution principles 2, 5, 8 and 10; specs 001 (SIM-002, SIM-017, SIM-023 to SIM-032), 005 (WEB-014), 008 (UI-003); `docs/calibration.md`

## Purpose

People drawing lines need to know why a high speed line costs what it does, why a regional train cannot climb a mountain pass, and why a tram in mixed traffic carries few riders. The knowledge base is a set of short, cited articles about railway construction and operations, kept in the repository and shown inside the app next to the numbers they explain. It also keeps the engine honest: each article names the requirements and parameters it informs, so a reader can go from a cost in the scorecard to the formula, and from the formula to the evidence.

Background: the rail research reading of 28 November 2026 (high speed, commuter and urban rail) is the first content.

## Scope

In scope:
- articles as Markdown files in `knowledge/`, edited by pull request;
- reading the articles in the web app, offline, with no extra network requests;
- links into articles from the mode buttons, the limit warnings of UI-003 and the scorecard;
- checks that articles are well formed, cited and linked to requirements that exist.

Out of scope:
- editing articles inside the app, accounts, or moderation (contributions go through pull requests);
- translations;
- search beyond the article list.

## Parameter status

The 40 kB article size limit (KB-001) is a **placeholder**.

## Requirements

### KB-001 Articles in the repository
Status: Implemented · Verification: test

Each article SHALL be one Markdown file `knowledge/<id>.md`, where `<id>` is lower-case letters, digits and hyphens. A file SHALL start with a front matter block between two `---` lines, holding one `key: value` per line:
- `title`: the article title;
- `summary`: one sentence, shown in the article list;
- `modes`: a comma-separated list of the modes it covers (`hsr`, `reg`, `tram`), possibly empty;
- `requirements`: a comma-separated list of requirement IDs it informs, possibly empty;
- `updated`: the date of the last substantive change, `YYYY-MM-DD`.

An article SHALL be at most 40 kB. `knowledge/README.md` is the contributor guide, not an article.

### KB-002 Citations
Status: Implemented · Verification: test

Every article SHALL end with a `## Sources` section listing at least two `https` links. A number that is derived from cited figures rather than quoted SHALL be marked as derived. A number used by the engine that no source supports SHALL be called a placeholder, as the constitution requires.

### KB-003 Licence
Status: Implemented · Verification: test

Article text SHALL be licensed CC BY-SA 4.0. `knowledge/README.md` SHALL say so, and the app SHALL show the licence and a link to the article's file in the repository at the foot of every article.

### KB-004 Links to requirements and modes
Status: Implemented · Verification: test

Every ID in an article's `requirements` SHALL exist in a spec, and every mode in `modes` SHALL be a mode of SIM-002. Each mode SHALL be covered by at least one article.

### KB-005 Safe rendering
Status: Implemented · Verification: test

The app SHALL render articles from a fixed Markdown subset: headings (`##`, `###`), paragraphs, bullet and numbered lists, pipe tables, bold, italic, inline code and links. Everything else, including raw HTML, SHALL be shown as plain text (constitution principle 10). Links SHALL open only `https` addresses, in a new tab, or other articles through `kb:<id>`; any other link SHALL be shown as its text. The renderer SHALL build elements, never an HTML string.

### KB-006 Reading in the app
Status: Implemented · Verification: manual

The web app SHALL have a Knowledge base section in the side panel that lists every article by title and summary. Opening one SHALL show it in the panel with a way back to the simulator, without losing the proposal or its undo history. Articles SHALL be bundled with the app at build time, so reading them makes no network request.

Manual check: open the app, choose an article in the Knowledge base section, follow a link to another article, then go back to the simulator. The proposal and Undo still work, and the network panel shows no request for the articles.

Checked 2026-11-28 on https://railsimulator.pages.dev: "What a railway costs to build" linked to "Mountain railways", Back returned to the proposal, Undo reverted the edit made before opening the article, and no article was fetched over the network.

### KB-007 Contextual links
Status: Implemented · Verification: test

The app SHALL link into the knowledge base where a reader needs it:
- each mode button SHALL offer a link to the article for that mode: the one that covers only that mode, or else the first by title that covers it;
- each limit warning of UI-003 SHALL link to an article: grade and tunnel warnings to the article on mountain railways, station spacing warnings to the article for the line's mode;
- the farebox recovery figure of the scorecard SHALL link to the article that covers operating cost and farebox recovery.

Acceptance:
- Given a regional line whose segment breaks the grade limit, when its warning shows, then it links to the mountain railways article.

### KB-008 Contributions
Status: Implemented · Verification: review

`knowledge/README.md` SHALL explain how to add or change an article by pull request: the front matter, the citation rule, the licence, and that a change to a number the engine uses also needs a change to the requirement that sets it.

## Open questions

- Should articles also be readable at their own address (for example `#kb=high-speed-rail`) so they can be shared?
- Should each engine parameter in SIM-002 link to the article that supports it once SIM-017 calibration lands?
