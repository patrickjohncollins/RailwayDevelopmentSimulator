---
title: Build previews in GitHub Actions
date: 2026-12-05
status: Accepted
phase: hosting
source: chat
requirements: WEB-024
specs: 005
prs: 
---

# 0070 Build previews in GitHub Actions

## Question

On 5 December 2026, during a Cloudflare incident ("Increased latency and errors for Workflows, Pages, and Workers Builds in WNAM"), four Pages builds failed with "unable to submit build job" and one preview build sat in "initialize" for over half an hour without starting. The free Pages plan runs one build at a time and does not time out a build that never starts, so two terrain previews, another preview and a production deploy of `main` all waited behind it. Every push to every branch also queued a build, docs-only pull requests included, and each pull request got a bot comment. How should previews be built so that one stuck build cannot hold up the rest?

## Options

- **Chosen:** Build previews in GitHub Actions and upload them with `wrangler pages deploy` (Patrick, 5 December 2026). An upload uses no Cloudflare build slot. A newer push cancels the older build, docs-only pull requests get no preview, the preview is reported as a commit status with its link instead of a comment, and `VITE_PROTOMAPS_KEY` comes from a GitHub secret
- **Chosen:** Keep production on Cloudflare's Git build of `main`, and turn off Cloudflare's Git preview builds and pull request comments once the Actions previews work, so nothing builds twice. With previews gone from Cloudflare's queue, production no longer waits behind them
- **Deferred:** Deploy production from Actions too. It would remove the last dependence on Cloudflare's build queue, but it changes how the live site ships; worth doing if production builds stall again
- **Rejected:** A paid Pages plan for more concurrent builds. It costs money and a stuck build would still hold a slot
- **Rejected:** A third-party action that posts and updates a preview comment. Patrick prefers less bot email, and the status already links the preview

## Consequences

Three GitHub secrets are needed: `CLOUDFLARE_API_TOKEN`, a token limited to Account → Cloudflare Pages → Edit; `R2_ACCOUNT_ID`, already set; and `VITE_PROTOMAPS_KEY`. Until the token is set, the workflow builds the app and skips the upload with a warning. Previews built this way carry the Protomaps key, which Cloudflare's Git previews did not, since the key was set for Production only. The key's allowed origins already include `https://*.railsimulator.pages.dev` (decision 0067). Code from a branch of this repository runs with the Pages token, the same trust Cloudflare's own builds had; forks get no secrets and no preview. Each preview adds about a minute of Actions time, which is free for a public repository. After switching over, Patrick sets Cloudflare's preview deployments to None and turns off pull request comments in the Pages project's settings, under Builds and Branch control.

## Sources

- Project chat, 5 December 2026: Patrick: "building previews in GitHub Actions and uploading them to Cloudflare - do it this way"
- Cloudflare Pages deployments of the `railsimulator` project, 5 December 2026, and [Cloudflare status](https://www.cloudflarestatus.com/)
- [Cloudflare Pages: Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/): "For existing Git-integrated projects, you can manually create deployments using `wrangler pages deploy`"
