# WR-4 Implementation Plan — Tsukiro Host Adapter

**Status:** Host audit and WR-4 plan complete; Yozora channel-owned Worker configuration is being implemented in Yozora PR #46; host adapter implementation remains gated on that contract  
**Date:** 2027-01-01  
**Branch:** feat/yozora-watch-runtime-host-adapter-v1  
**Base:** yozora-watch-runtime-architecture-v1  
**Yozora Runtime:** staging 0.1.0 (loader 1.0.0, Engine 0.6.0)

## Objective

Replace Tsukiro's page-owned provider/player orchestration with a small, stable host adapter that mounts the independently released Yozora Watch Runtime. Tsukiro retains catalogue identity, route authority, and durable Continue Watching persistence. Yozora owns the watch UI and playback lifecycle.

The first implementation must be isolated and reversible. The existing watch.html remains the fallback until the candidate adapter passes staging acceptance.

## Host audit — current implementation

The current watch.html on main:
- Parses title, season, episode, episode name, poster, TMDB, AniList and MAL values from query parameters.
- Loads ArtPlayer, hls.js, the local HLS engine, Playback SDK, Provider Health and Stream Orchestrator separately.
- Owns title search, title-match rendering, direct MegaPlay lookup, Sub/Dub, retry and next-provider controls.
- Owns quality/audio/subtitle/speed controls and player/source DOM.
- Owns diagnostic log UI and provider/playback event interpretation.
- Owns Continue Watching persistence in localStorage under tsukiro_continue_watching_v1.
- Derives the current progress key from TMDB ID (or normalized title), season and episode; saves position/duration and removes completed items at 92%.
- Uses yozora-config.js to select the staging HLS Proxy Worker on Tsukiro PR preview hosts and the legacy production Worker elsewhere.

The current page therefore still duplicates the responsibilities that WR-2 moved into the Yozora Runtime. The local vendored package and direct CDN dependency loading are not the target host integration.

## Ownership contract

### Tsukiro host adapter
- Parse and validate route/query parameters.
- Build stable seriesId and episodeId values and the versioned Runtime context.
- Mount/unmount the Runtime and handle page lifecycle.
- Persist normalized playback.progress and completion events using the existing storage key and record shape.
- Handle episode.navigation-requested by applying a validated route change; never let Runtime mutate host routing directly.
- Keep the existing route/back behavior and Continue Watching compatibility.
- Present a controlled unavailable/error state if the loader or Runtime cannot start.

### Yozora Runtime
- Own all watch UI inside #yozora-watch-root.
- Own title discovery, provider selection, Sub/Dub, source fallback, player controls, status, diagnostics and recovery.
- Emit only versioned, sanitized host events.
- Never write Tsukiro's localStorage directly or inspect Tsukiro page DOM outside the mount root.

### Configuration boundary

The host must not choose providers, provider order, resolver URLs, individual source URLs, vendor script URLs or Runtime asset paths. Runtime channel and release origin are deployment configuration. The Runtime's required Worker/proxy configuration must be supplied through a Yozora-owned, validated configuration contract rather than being reimplemented in watch.html. Yozora PR #46 (https://github.com/alihaideromer-ux/Yozora-Playback-Engine/pull/46) implements the channel-owned Worker configuration and allowlist validation. It remains unmerged and untested to completion; WR-4 must not depend on it until CI passes and a compatible Runtime release is published to staging.

## Implementation sequence

1. **Host adapter module:** add a standalone classic-script adapter under packages/yozora-watch-runtime/; do not change the active watch.html yet.
2. **Route/context mapping:** map existing query parameters into contract version 1 media identity, episode metadata, poster and AniList/MAL/TMDB identities. Preserve the current Continue Watching key semantics.
3. **Progress adapter:** translate Runtime progress/ended events into the current localStorage record format; retain the 5-second write ceiling, resume guard, 92% completion removal, and maximum 20 records.
4. **Navigation adapter:** translate normalized next/previous requests into validated same-series episode route updates. Do not guess cross-season episode counts; if host catalogue data cannot establish the target, report navigation unavailable.
5. **Bootstrap:** pin the staging bootstrap SHA-384 in the candidate host configuration, load it once, mount Runtime 0.1.0 through the staging channel, and surface loader/runtime errors.
6. **Candidate fixture:** add a separate examples/watch-runtime-host-adapter-fixture.html using the same route/context/progress adapter without replacing the live page.
7. **Tests:** add Node-compatible tests for query parsing, identity stability, progress serialization, resume thresholds, completion cleanup, navigation validation, event privacy and teardown.
8. **Acceptance:** verify in a browser: loader/version panel; title discovery; title match; Sub/Dub; provider resolution; playback; alternate provider; quality/audio/subtitles/speed; resume; progress persistence; completion removal; episode navigation; refresh/re-entry; failure/offline handling; no duplicate mount/listeners.
9. **Cutover proposal:** only after fixture acceptance, prepare a minimal watch.html shell that loads the adapter. Keep the current page available on a rollback branch/commit until a separately reviewed PR is ready.

## Compatibility and safety requirements

- Preserve existing URL parameter names and Continue Watching storage key/schema.
- Preserve legacy production Worker routing until a separate production migration is approved; staging adapter must explicitly use staging configuration only.
- Never send raw provider URLs, signed URLs, tokens, cookies, authorization headers or upstream response bodies to Tsukiro event handlers or storage.
- No Lab/IndexedDB dependency in the Runtime.
- No Android Probe changes.
- No HLS Proxy Worker behavior or provider adapter changes as part of WR-4.
- No production release, stable-channel promotion, DNS change or production routing change.
- No merge to main without explicit approval.

## Acceptance gates

| Gate | Required evidence | Status |
|---|---|---|
| Staging loader connection | User confirms loader connects and Runtime mounts | Accepted |
| Version panel | Runtime/channel/Engine/loader metadata visible | Accepted |
| Runtime config contract | Worker/proxy configuration supplied without page-owned provider logic | In progress — Yozora PR #46 |
| Route/context mapping | Stable IDs and metadata tested against real Tsukiro routes | Pending |
| Progress compatibility | Existing Continue Watching records round-trip correctly | Pending |
| Navigation adapter | Host route changes only on valid Runtime request | Pending |
| Real discovery/playback | Real title resolves and plays through staging | Pending |
| Full browser regression | Controls, resume, completion, errors, cleanup | Pending |
| Cutover | Separate review and explicit approval | Not authorized |

## Stop boundary

This branch may implement and test the isolated adapter and fixture. Do not replace the live Watch Page, merge, promote stable, deploy production, alter the HLS Proxy Worker, or change Android Probe behavior without a separate approval.

## Source references

- docs/ARCHITECTURE.md
- docs/CONSOLIDATION-INVENTORY.md
- docs/RELEASE-CHECKLIST.md
- watch.html
- yozora-config.js
- Yozora contract: docs/YOZORA_WATCH_RUNTIME_CONTRACT.md
- Yozora WR-3 plan: docs/YOZORA_WATCH_RUNTIME_WR3_PLAN.md


## Cross-repository dependency — 2027-01-01

The host audit found that Runtime 0.1.0 requires workerBase at mount time. The consumer must not supply this infrastructure setting. Yozora PR #46 adds channel-owned Worker configuration, validates the staging/stable endpoint boundary, and prepares Runtime 0.1.1 / loader 1.1.0. WR-4 adapter implementation will use this contract only after the PR's Node 13.14 and Node 22 CI passes and the compatible staging release is published. Until then, the existing Tsukiro watch page and configuration remain unchanged.
