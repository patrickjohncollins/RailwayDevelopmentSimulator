---
title: Keep each region's newest two releases in R2
date: 2026-12-03
status: Accepted
phase: hosting
source: chat
requirements: WEB-027
specs: 005
prs: 
size: small
---

# 0063 Keep each region's newest two releases in R2

## Question

The R2 bucket `rds-data` reached about 10.5 GB on 3 December 2026, over the 10 GB free tier. It held five Colorado-only releases (about 0.68 GB each), which the build never pruned because no Colorado-only build has run since the site moved to Colorado and its neighbours, and three Colorado-and-neighbours releases (about 2.4 GB each). How many releases should the bucket keep, and which?

## Options

- **Chosen:** After each upload, every region in the bucket keeps its newest two releases. The served release (from `apps/web/data-release.json` on the default branch) and the one just uploaded are never deleted, even if older. Prefixes that are not release tags are left alone (Patrick)
- **Rejected:** Keep the rule of decision 0053: the served release, the one before it and the new upload, for the built region only. That keeps three releases of a region (about 7.2 GB at 2.4 GB each, with a fourth briefly during an upload) and never trims a region that is no longer built
- **Rejected:** Keep only the served release and the upload, which leaves no rollback once the upload is switched on
- **Chosen:** Clean up by hand now (Patrick, 3 December 2026): delete the five Colorado-only releases and `data-colorado-neighbours-20261129`, keeping the served `data-colorado-neighbours-20261201` and the one before it, `data-colorado-neighbours-20261130-r6`. This freed 5.77 GB, leaving 4.76 GB. The deleted files are still in the GitHub releases of the same tags, and the "Copy data release to R2" workflow can put any of them back
- **Deferred:** A lifecycle rule in R2 itself, which works by age, not by which release is served

## Consequences

With two Colorado-and-neighbours releases kept, the bucket holds about 4.8 GB, and about 7.2 GB while a new release uploads before pruning. Once the site switches to a new release, the release it was serving is the rollback. The 4 GB warning of DATA-019's size guard still holds, since an upload plus two kept releases must fit in 10 GB. The data build reads the served prefix from the default branch, not from the branch it runs on, and skips pruning with a warning if it cannot read it.
