---
title: Say how the project is built
date: 2026-11-28
status: Accepted
phase: hosting
source: chat
requirements: 
specs: 
prs: 
---

# 0033 Say how the project is built

## Question

Should the README tell visitors that AI agents write most of the project?

## Options

- **Chosen:** A README section saying Patrick directs and decides, AI agents (Claude, through Claude Code) write most specs, code and research, and how the workflow keeps that reviewable
- **Rejected:** Say nothing and leave it to commit trailers and pull request footers

## Consequences

Contributors know who decides and how work is checked before they take part. The section names the rules that make AI-written work traceable: specs first, this decision log, merge rules (0012), pull request previews and data built in GitHub Actions. It has to be kept up to date when the workflow changes.

## Sources

- Project chat, 28 November 2026: Patrick asked for the README to include a note about how the project is developed.
