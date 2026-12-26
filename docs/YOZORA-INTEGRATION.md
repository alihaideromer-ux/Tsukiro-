# Tsukiro × Yozora Integration Boundary

Status: active integration branch  
Date: 2026-12-27  
Target branch: `yozora-integration-boundary-v1`

## Ownership

- **Tsukiro owns the application:** catalogue and title pages, watch-page layout, episode navigation, user-facing controls, continue-watching UI, and persisted viewing progress.
- **Yozora owns playback infrastructure:** HLS engine, player SDK, stream/provider orchestration, source resolution and fallback, proxy contract, and playback diagnostics.
- Tsukiro consumes Yozora through its public SDK surface. Do not duplicate HLS parsing, provider resolution, or proxy logic inside Tsukiro.

## Consolidated Yozora engine

Yozora PR #28 was merged into Yozora `main`.

- Repository: `alihaideromer-ux/Yozora-Playback-Engine`
- Consolidated commit: `439a5bed1c71cadf238140c19257521ff6b12804`
- Merged PR: [Yozora PR #28](https://github.com/alihaideromer-ux/Yozora-Playback-Engine/pull/28)

The consolidated engine includes the shared HLS/player SDK, stream orchestration, fast title discovery, provider identity paths, saved-session restoration, provider fallback, MegaPlay fragment failover, diagnostics, and the associated engineering tools and tests.

## Worker environments

- Production Worker: `https://yozora-hls-proxy.alihaideromer.workers.dev`
- Staging Worker: `https://yozora-hls-proxy-staging.alihaideromer.workers.dev`
- Existing legacy hostname previously used by Tsukiro: `https://multi-provider-title-discovery-v1-yozora-hls-proxy.alihaideromer.workers.dev`

The legacy hostname was not found in the connected Cloudflare account inventory. Its ownership and status remain unverified.

**Environment rule:** Cloudflare Pages preview deployments use the staging Worker. Other hosts retain the existing legacy Worker until a production migration is explicitly approved. Cloudflare Pages is the integration preview and validation target; Vercel preview health checks are not a rollout gate.

No production Worker migration has been made.

## Tsukiro integration branch

- Branch: `yozora-integration-boundary-v1`
- Review PR: [Tsukiro PR #9](https://github.com/alihaideromer-ux/Tsukiro-/pull/9)
- Base branch: `main` (unchanged)
- Current integration SDK pin: `439a5bed1c71cadf238140c19257521ff6b12804`

The branch contains:

- `yozora-config.js` as the single source of truth for SDK repository/commit, Worker base URL, environment, and proxy path.
- `watch.html` loading the config before player startup and using the same Worker base for the orchestrator and playback proxy.
- This integration contract and rollout record.

The SDK pin update was merged into this integration branch through Tsukiro PR #11. Tsukiro `main` remains untouched.

## Current validation

- Consolidated Yozora engine checks passed, including Node 13.14.0, Node 22, Cloudflare Pages, and staging transport smoke tests.
- The Tsukiro Cloudflare Pages preview deployment completed successfully.
- User confirmed that playback starts in the Cloudflare Pages preview.
- Vercel preview Worker health-check failure is intentionally out of scope; Vercel is not the integration validation target.

Remaining watch-page regression checks before production rollout:

- Sub and dub source selection.
- Provider fallback and alternate-source selection.
- HLS quality and audio-track selection.
- Subtitle selection and display.
- Resume/session restoration and continue-watching progress persistence.

## Integration contract

1. Tsukiro calls the Yozora Stream Orchestrator for title search, provider selection, resolution, fallback, and playback-session restoration.
2. Tsukiro passes the selected stream/source to the Yozora Playback SDK; Yozora owns HLS loading, quality/audio/subtitle tracks, recovery, and player lifecycle.
3. Tsukiro may observe playback events and read the video element for progress persistence, but must not create a second playback engine or independently resolve provider URLs.
4. The Worker base URL is one configuration value shared by the orchestrator and playback proxy. Do not point them at different Worker hosts.
5. Keep provider priority and fallback policy in the orchestrator, not duplicated in page event handlers.
6. Keep session/progress keys namespaced by Tsukiro's title/episode identity. Tsukiro remains the owner of long-term watch progress; Yozora session restoration is a playback-session convenience.

## Production rollout gates

Do not change Tsukiro's production SDK pin or Worker host until:

- The selected Yozora commit and its public SDK methods are verified against Tsukiro's calls.
- The selected production Worker is confirmed to implement the exact routes and request parameters used by that SDK version.
- The remaining watch-page regression checks above pass against the Cloudflare Pages preview and staging Worker.
- The user explicitly approves the production rollout.

## Safety boundary

- Keep the integration branch isolated until review and explicit merge approval.
- Do not change Tsukiro `main` or its production Worker as part of preview validation.
- Do not promote the staging Worker or switch Tsukiro production to the new production Worker without explicit approval.
