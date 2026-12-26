# Tsukiro × Yozora Integration Boundary

Status: integration planning baseline  
Date: 2026-12-26  
Target branch: `yozora-integration-boundary-v1`

## Ownership

- **Tsukiro owns the application:** catalogue and title pages, watch-page layout, episode navigation, user-facing controls, continue-watching UI, and persisted viewing progress.
- **Yozora owns playback infrastructure:** HLS engine, player SDK, stream/provider orchestration, source resolution and fallback, proxy contract, and playback diagnostics.
- Tsukiro should consume Yozora through its public SDK surface. Do not duplicate HLS parsing, provider resolution, or proxy logic inside Tsukiro.

## Current observed integration

Tsukiro `main` at `19d14dd39243b1e3764f711745184d6834cd5c97` already loads these Yozora assets from jsDelivr:

- `src/core/hls-engine.js`
- `src/yozora-playback.js`
- `src/yozora-stream.js`

Current pinned Yozora commit in `watch.html`:
`b207789ad10e9a27084b38113263a20e1321860a`

Current Worker configured in `watch.html`:
`https://multi-provider-title-discovery-v1-yozora-hls-proxy.alihaideromer.workers.dev`

The connected Cloudflare account currently exposes the separate production and staging Workers:

- Production: `https://yozora-hls-proxy.alihaideromer.workers.dev`
- Staging: `https://yozora-hls-proxy-staging.alihaideromer.workers.dev`

The older hostname in Tsukiro was not found in the connected account inventory. It may belong to another account; treat its ownership and status as unverified.

## Candidate engine status

Yozora candidate branch: `consolidation-integration-v1`  
Candidate commit: `c951ac642ec8c61159b53b80ed551edb691fffb3`  
Candidate PR: [Yozora PR #26](https://github.com/alihaideromer-ux/Yozora-Playback-Engine/pull/26)

Validation at this candidate commit:

- Playback Engine automated tests: passed.
- Staging Worker transport: 4/4 passed (health, HLS playlist, child playlist, byte-range segment delivery).
- Live Japanese title discovery: unresolved; upstream AniList/Xanime/AnimeParadise requests failed and Kitsu returned no matches.
- MegaPlay title-only lookup: unresolved for the configured test title because no AniList, MAL, or Anikoto episode mapping was found.

The candidate is not approved for production rollout. PR #26 remains draft and unmerged.

## Centralized configuration (implemented on this branch)

- `yozora-config.js` is now the single source of truth for the Yozora SDK repository/immutable commit, Worker base URL, and proxy path.
- `watch.html` loads that configuration before its player bootstrap and reads all three values from it.
- The existing SDK pin (`b207789ad10e9a27084b38113263a20e1321860a`) is preserved.
- Vercel preview hosts route to the dedicated staging Worker (`yozora-hls-proxy-staging`) for health and integration testing. Non-preview deployments retain the existing legacy Worker host until a production migration is approved.
- This preview-only routing does not promote staging or change the production Worker. The branch remains isolated and unmerged.

## Integration contract

1. Tsukiro calls the Yozora Stream Orchestrator for title search, provider selection, resolution, fallback, and session restoration.
2. Tsukiro passes the selected stream/source to the Yozora Playback SDK; Yozora owns HLS loading, quality/audio/subtitle tracks, recovery, and player lifecycle.
3. Tsukiro may observe playback events and read the video element for progress persistence, but must not create a second playback engine or independently resolve provider URLs.
4. The Worker base URL is a single environment/configuration value shared by the orchestrator and playback proxy. Do not leave the orchestrator and player pointed at different Worker hosts.
5. Keep provider priority and fallback policy in the orchestrator, not duplicated in page event handlers.
6. Keep session/progress keys namespaced by Tsukiro's title/episode identity. Tsukiro remains the owner of long-term watch progress; Yozora session restoration is a playback-session convenience.

## Rollout gates

Do not change Tsukiro's production SDK pin or Worker host until all are true:

- The selected Yozora commit is fixed and its public SDK methods are verified against Tsukiro's calls.
- The chosen Worker deployment is confirmed to implement the exact routes and request parameters used by that SDK version.
- A staging test demonstrates Japanese/native-title discovery with at least one real title.
- A staging test demonstrates MegaPlay resolution for a title already confirmed playable in the catalogue.
- Manual watch-page checks pass for sub/dub, provider fallback, HLS playback, quality, audio, subtitles, resume, and progress persistence.

## Safe next implementation sequence

1. Keep this branch isolated from Tsukiro `main`.
2. Resolve and document the Worker/API contract using the staging Worker only.
3. Add a small Tsukiro-side Yozora configuration boundary (one SDK version and one Worker base), without changing watch-page behavior.
4. Run the existing watch-page regression checks against staging.
5. Only after those checks pass, prepare a separate reviewable PR for the Tsukiro integration change.

## Safety boundary

No changes to Tsukiro `main`, Yozora `main`, PR #26 merge state, or the production Worker are authorized by this planning branch.
