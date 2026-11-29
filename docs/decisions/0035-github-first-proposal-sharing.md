---
title: GitHub-first proposal sharing
date: 2026-11-28
status: Accepted
phase: hosting
source: chat
requirements: SHR-012, SHR-013, SHR-015, SHR-016, SHR-017, SHR-018, SHR-019, SHR-020, SHR-021, SHR-022, SHR-023, SHR-025, SHR-026, SHR-027, WEB-025
specs: 003, 005
prs: 
---

# 0035 GitHub-first proposal sharing

## Question

Where do published proposals live, and how do people star them, remix them and merge them together? Supabase was planned for this (0022, 0029).

## Options

- **Chosen:** Each proposal is a GitHub repository its author owns, started from a template; stars are GitHub's own
- **Chosen:** Remixing forks the original repository, so changes can go back as a pull request
- **Chosen:** Proposals can change existing services, not only add new lines
- **Chosen:** Publish on GitHub's own create-from-template page, prefilled, then grant the app access to that one repository
- **Chosen:** Always open the latest commit from the proposal's repository; warn when the open copy is out of date
- **Chosen:** Store copied coordinates in proposals
- **Rejected:** Let the app create and fork repositories itself with the Administration permission
- **Rejected:** Store only references to the map data instead of coordinates
- **Rejected:** Store an optional map reference id next to each copied coordinate
- **Rejected:** Supabase for proposals and accounts
- **Rejected:** One shared repository with a folder per proposal
- **Rejected:** Every proposal a fork of one seed repository
- **Rejected:** Sign in through an OAuth App with the public_repo scope
- **Deferred:** Guest publishing without a GitHub account, through a project bot account

## Consequences

Spec 003 gains Draft requirements SHR-012 to SHR-027 and retires SHR-007 to SHR-009; spec 005 gains WEB-025. Nothing is built yet. The format must be merge-friendly first (0027): one file per line, stable ids, one station per text line, no computed figures. Independent proposals share no git history, so the app merges them by object id rather than through GitHub. Sign-in needs a second Pages Function for the token exchange, but no database. A scheduled GitHub Action indexes and re-scores proposals into R2, which keeps the gallery off GitHub's rate limits and answers where 0029's re-scoring runs. Everyone still views and drafts without an account; publishing, starring and merging need GitHub.

## Notes

The one-shared-repository option is the simplest to run and moderate, but it gives one star count for all proposals, makes the project the owner of everyone's work, and puts a review in front of every publish. Forking one seed repository fails because GitHub allows an account only one repository in a fork network, so each person could hold one proposal. An OAuth App with public_repo would grant write access to every public repository a person can reach, with no expiry. Publishing: the Administration permission would let the app create repositories in one click, but it also lets the app delete them. Patrick chose the middle path: GitHub's own page, prefilled, then access granted to that one repository.

Reloading: Patrick asked that a proposal reload from its repository each time it opens. The app reads the latest commit, skipping GitHub's raw file cache for the author's own repositories, checks for newer commits while open, and refuses a save that would overwrite a newer one. A remix stays linked to its original and can take in its later changes. Gallery figures stay hourly.

Coordinates: Patrick preferred copied coordinates. References alone would make proposals break when OpenStreetMap changes, stop them working offline or outside our regions, and tie every proposal to one data release. Copied coordinates are self-contained and stable in diffs. Their cost is that snapped positions are small extracts of ODbL data inside CC BY-SA files. The OSMF Substantial guideline treats fewer than 100 features, or a non-systematic selection on the person's own criteria, as insubstantial, and its Geocoding guideline treats individual positions the same way unless they are aggregated systematically. So the app copies positions one pick at a time, never a whole line or area, and simplifies traced track. The analysis also suggested an optional map reference id next to each copied coordinate, as a hint for combining the same station when merging and for offering to re-snap when OpenStreetMap moves. On 29 November Patrick turned it down: proposals store copied coordinates only. Merging instead offers to combine new stations at the same place or within 25 m (placeholder). Constitution principle 8 needs a clarifying amendment for this, in its own pull request.

## Sources

- Project chat, 28 November 2026: Patrick asked whether GitHub would be better for storage, with a repo per proposal that others star and merge, confirmed that proposals can change existing services, and chose the GitHub-first approach. He then chose the prefilled publishing page, asked for proposals to reload from their repository each time, and preferred copied coordinates.
- Project chat, 29 November 2026: Patrick turned down an optional map reference id next to each copied coordinate.
- [Design analysis: Sharing proposals on GitHub](https://claude.ai/artifact/YSbd37Da7QjfhgBbXYmWBm), 28 November 2026
- [OSMF Substantial guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Substantial_-_Guideline) and [Geocoding guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Geocoding_-_Guideline)
- [GitHub Docs: Creating a repository from a template](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template) (template repositories start with unrelated history)
