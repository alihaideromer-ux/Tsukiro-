# Tsukiro Unified System

Status: consolidation branch; staging only.
Target: one source of truth for the Tsukiro application and its playback infrastructure.

## Repository shape

- `app/`: Tsukiro application pages, navigation, watch UI, episode flow, PWA assets, and user-facing settings.
- `packages/yozora-playback/`: the reusable Yozora SDK, stream discovery, provider orchestration, HLS playback, source failover, subtitle handling, and playback diagnostics.
- `workers/yozora-proxy/`: the Cloudflare Worker, provider adapters, media proxy, route validation, and proxy integration tests.
- `tools/yozora-lab/`: the standalone HLS/preview lab and provider workbenches, retained as development tools rather than a second production player.
- `tests/integration/`: cross-layer tests for title discovery, provider selection, proxy delivery, playback startup, subtitles, and progress.
- `docs/`: integration contract, environment map, provider matrix, release checklist, and migration record.

## Ownership boundaries

- Tsukiro owns product UI, catalogue presentation, watch navigation, continue-watching state, and user preferences.
- Yozora Playback owns title discovery, provider selection, stream resolution, HLS playback, recovery, and playback events.
- Yozora Proxy owns upstream provider requests, media delivery, CORS, URL validation, and Worker-specific routing.
- The lab is a development and verification surface; it must consume the same engine and proxy code as the app.

## Consolidation rules

1. Keep one canonical implementation of every provider adapter and playback behavior.
2. Preserve the verified provider priority and fallback order: MegaPlay, Xanime, AnimeParadise.
3. Combine progressive provider-result updates with exact-match fast auto-selection; neither behavior may be lost.
4. Preserve the known-working Japanese/native-title discovery and direct MegaPlay title lookup.
5. Keep external subtitle work deferred until playback startup, as already implemented.
6. Keep MegaPlay fragment recovery and browser-like upstream request headers, subject to integration tests.
7. Centralize SDK version, Worker base URL, environment, and proxy path in one configuration module.
8. The app, lab, and tests must use the same engine and proxy contract; no duplicated forked logic.
9. Production remains unchanged until staging passes the release gates.

## Migration sequence

1. Inventory the latest working commits and open PRs in Tsukiro, Yozora Playback Engine, and Yozora HLS Proxy.
2. Select compatible engine and proxy revisions, combining overlapping discovery changes rather than choosing one branch blindly.
3. Bring the engine and Worker source into this repository as first-party packages/workers.
4. Move the Tsukiro app onto local package imports and the single environment configuration.
5. Bring the lab and staging smoke tests onto the same source tree.
6. Run unit, provider, proxy transport, and end-to-end watch-page checks.
7. Deploy an isolated staging app and staging Worker from this repository.
8. Only after the complete staging matrix passes, prepare a production rollout PR.

## Safety

- This branch is isolated from `main`.
- Do not merge or deploy to production as part of the consolidation work.
- Keep the existing repositories and deployments intact as recovery references until the unified staging release is verified.
- Do not remove old branches or repositories during migration.
