# 010 Decision log

Status: Accepted
Owner: Patrick
Related: constitution principles 5 and 8; `specs/README.md`; `AGENTS.md`

## Purpose

Specs say what the simulator does. They do not say why one option won over another, what was turned down, or what was parked for later. Several early choices (Rust set aside for a spatial index, Supabase planned for proposals, how pull requests merge, the domain) were made only in conversation. The decision log keeps that history in the repository, one short record per decision, and draws it as a railway map that regenerates whenever a record changes, so the record grows with the simulator.

## Scope

In scope:
- decision records as Markdown files in `docs/decisions/`, edited by pull request;
- a generated index and a generated map (SVG) of every record;
- checks that records are well formed, reference things that exist, and that the generated files are up to date.

Out of scope:
- showing the log inside the web app;
- recording who voted for what, or discussion threads (those stay on pull requests).

## Requirements

### DEC-001 Records in the repository
Status: Implemented · Verification: test

Each decision SHALL be one Markdown file `docs/decisions/NNNN-<slug>.md`, where `NNNN` is a four-digit number and `<slug>` is lower-case letters, digits and hyphens. Numbers SHALL start at 0001, run without gaps, and never be reused or renumbered. A file SHALL start with a front matter block between two `---` lines, holding one `key: value` per line:
- `title`: a short name for the decision;
- `date`: the day it was made or proposed, `YYYY-MM-DD`;
- `status`: `Accepted`, `Proposed` or `Superseded`;
- `phase`: one of `framing`, `foundation`, `real-map`, `geography`, `demand`, `play`, `hosting` or `future`;
- `source`: `repo` when the decision was first written down in the repository, or `chat` when its only earlier record was a conversation;
- `requirements`, `specs`, `prs`: comma-separated requirement IDs, spec numbers (`005`) and pull request numbers it relates to, each possibly empty;
- `superseded-by` (only when `status` is `Superseded`): the number of the record that replaces it;
- `size` (optional, for `Proposed` records): a rough size such as `small` or `large`.

A record with status `Proposed` SHALL have phase `future`, and only `Proposed` records SHALL use that phase.

### DEC-002 Options and outcomes
Status: Implemented · Verification: test

Each record SHALL have the sections `## Question`, `## Options` and `## Consequences`, in that order. Every line of the options section that is not blank SHALL read `- **<Outcome>:** <option>`, where the outcome is `Chosen`, `Rejected`, `Deferred` or `Open`. An `Accepted` or `Superseded` record SHALL have at least one `Chosen` option and no `Open` option. A `Proposed` record SHALL have no `Chosen` option.

### DEC-003 References that exist
Status: Implemented · Verification: test

Every requirement ID a record names in `requirements` SHALL exist in a spec, every spec number in `specs` SHALL match a folder `specs/NNN-*`, every pull request number SHALL be a positive whole number, and `superseded-by` SHALL name a record with a higher number.

### DEC-004 Generated index and map
Status: Implemented · Verification: test

`npm run decisions` SHALL write `docs/decisions/README.md` (an index table of every record grouped by phase, with links) and `docs/decisions/map.svg` from the records alone, so the same records always give byte-identical files. `npm run check` SHALL fail with a message naming the command when either file is out of date, so CI rejects a change to a record that did not regenerate them.

### DEC-005 The map
Status: Implemented · Verification: manual

The map SHALL draw the decisions in number order as junctions on one main line, with a bracket per phase below it. A decision with a `Rejected` option SHALL show a short siding ending at a buffer stop, labelled with a count when there is more than one, and a decision with a `Deferred` option SHALL show a dashed spur. After the last accepted decision the line SHALL end at a "today" mark and fan out into one dashed branch per `Proposed` record, with an open junction where the record has an `Open` option. The SVG SHALL read in both light and dark themes. Check by opening `docs/decisions/map.svg` on GitHub in each theme.

### DEC-006 Logged with the change
Status: Implemented · Verification: review

A pull request that chooses between real options (a technology, a model approach, a data source, a licence, hosting, a workflow) SHALL add a record, or update the status of an existing one, in the same pull request. A decision reversed later SHALL be marked `Superseded` with `superseded-by`, never deleted.

### DEC-007 Specs and documentation merge on green
Status: Implemented · Verification: test

When CI passes on a pull request, the workflow `.github/workflows/merge-docs.yml` SHALL merge it, with a merge commit, only if all of these hold:
- every changed path, and the old path of every renamed file, is documentation: a Markdown file anywhere, or a `.md`, `.svg`, `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp` or `.txt` file under `specs/`, `docs/` or `knowledge/`;
- no changed path is under `.github/`, or is `AGENTS.md`, `CLAUDE.md` or `specs/000-constitution.md`, since those set the rules;
- GitHub listed every changed file, and fewer than 3000;
- the pull request is open, not a draft, from a branch of this repository (not a fork), targets the default branch and has no `no-auto-merge` label;
- its head is still the commit CI passed on, and the merge request names that commit, so a commit pushed after the check is never merged unseen.

Every other pull request SHALL be left for a person, without a comment. The workflow SHALL run from the default branch, read the pull request only through the GitHub API, and never check out, install or run the pull request's code.
