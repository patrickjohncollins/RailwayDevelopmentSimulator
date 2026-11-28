---
title: GitHub-first proposal sharing
date: 2026-11-28
status: Accepted
phase: hosting
source: chat
requirements: SHR-012, SHR-013, SHR-015, SHR-016, SHR-018, SHR-019, SHR-020, SHR-021, SHR-022, SHR-023, WEB-025
specs: 003, 005
prs: 
---

# 0033 GitHub-first proposal sharing

## Question

Where do published proposals live, and how do people star them, remix them and merge them together? Supabase was planned for this (0022, 0029).

## Options

- **Chosen:** Each proposal is a GitHub repository its author owns, started from a template; stars are GitHub's own
- **Chosen:** Remixing forks the original repository, so changes can go back as a pull request
- **Chosen:** Proposals can change existing services, not only add new lines
- **Rejected:** Supabase for proposals and accounts
- **Rejected:** One shared repository with a folder per proposal
- **Rejected:** Every proposal a fork of one seed repository
- **Rejected:** Sign in through an OAuth App with the public_repo scope
- **Deferred:** Guest publishing without a GitHub account, through a project bot account

## Consequences

Spec 003 gains Draft requirements SHR-012 to SHR-024 and retires SHR-007 to SHR-009; spec 005 gains WEB-025. Nothing is built yet. The format must be merge-friendly first (0027): one file per line, stable ids, one station per text line, no computed figures. Independent proposals share no git history, so the app merges them by object id rather than through GitHub. Sign-in needs a second Pages Function for the token exchange, but no database. A scheduled GitHub Action indexes and re-scores proposals into R2, which keeps the gallery off GitHub's rate limits and answers where 0029's re-scoring runs. Everyone still views and drafts without an account; publishing, starring and merging need GitHub.

## Notes

The one-shared-repository option is the simplest to run and moderate, but it gives one star count for all proposals, makes the project the owner of everyone's work, and puts a review in front of every publish. Forking one seed repository fails because GitHub allows an account only one repository in a fork network, so each person could hold one proposal. An OAuth App with public_repo would grant write access to every public repository a person can reach, with no expiry. Whether the GitHub App also asks for the Administration permission, so the app can create repositories itself, is left to a spike.

## Sources

- Project chat, 28 November 2026: Patrick asked whether GitHub would be better for storage, with a repo per proposal that others star and merge, confirmed that proposals can change existing services, and chose the GitHub-first approach.
- [Design analysis: Sharing proposals on GitHub](https://claude.ai/artifact/YSbd37Da7QjfhgBbXYmWBm), 28 November 2026
- [GitHub Docs: Creating a repository from a template](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template) (template repositories start with unrelated history)
