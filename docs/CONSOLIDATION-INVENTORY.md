# Unified consolidation inventory

## Scope and deployment boundary

- Repository: `alihaideromer-ux/Tsukiro-`
- Integration branch: `unified-system-v1`
- Draft integration PR: [#10](https://github.com/alihaideromer-ux/Tsukiro-/pull/10)
- Preview Worker: `yozora-hls-proxy-staging` (verified staging deployment)
- Production app and production Worker remain separate and unchanged. Do not merge or deploy production as part of consolidation.

## Consolidated source tree

| Area | Canonical location | Responsibility |
|---|---|---|
| Tsukiro app | `index.html`, `watch.html` | Catalogue UI, episode navigation, watch experience, progress persistence |
| Environment config | `yozora-config.js` | Preview/staging versus production Worker selection |
| Playback package | `packages/yozora-playback/` | Discovery, provider identity and resolution, fallback, HLS playback/recovery, subtitles, diagnostics, embed adapter |
| Proxy Worker | `workers/yozora-proxy/` | Provider routes, upstream policy, CORS, playlist rewriting, media delivery |
| Lab and workbenches | `tools/yozora-lab/` | HLS inspection, source/provider/proxy compatibility, embed and customization tools |
| CI and staging checks | `.github/workflows/`, package test scripts | Engine and Worker unit tests, manual staging smoke tests |
| Documentation | `docs/` | Architecture, inventory, and release gates |

## Single-source integration

- Tsukiro loads the local playback package; provider and player logic are not duplicated in the app.
- HLS Lab, Provider Compatibility, Proxy Compatibility, Source Registry, Customization Studio, and Embed Adapter load the canonical package under `packages/yozora-playback/src/`.
- Lab proxy workbenches default to the verified `yozora-hls-proxy-staging` Worker.
- The Lab is a development/verification surface, not a second production playback engine.
- Playback provider order remains MegaPlay → Xanime → AnimeParadise.
- The standalone MegaPlay Lab comparison is intentionally deferred; it is separate from the actual Tsukiro/Yozora engine.

## Verification ledger

### Confirmed

- Playback engine unit suite passed on Node 13.14.0 and Node 22 in the completed CI runs after the resume fix.
- Proxy Worker unit suite passed in completed CI runs.
- Continue Watching runtime behavior has not been confirmed on this unified candidate; verification is deferred to the post-consolidation bug backlog.
- Native HLS startup optimization was confirmed in user testing; one measured run reached first frame about 2.3 seconds after source return.
- Staging Worker telemetry previously showed successful MegaPlay and Xanime playlist/media requests and subtitle requests (HTTP 200).
- All six Lab HTML entrypoints were checked for valid local script/style references; no missing paths or legacy `../src/` package references remained after the Lab wiring consolidation.

### Still required before release review

- Run the manual staging proxy smoke workflow against the verified `yozora-hls-proxy-staging` Worker.
- Verify Worker health, HLS master/child playlist rewriting, byte-range segment delivery, CORS, redirects, and title/identity routes.
- Verify Japanese/native title discovery against a known identity.
- Verify MegaPlay playback, Xanime fallback playback, and AnimeParadise fallback or explicitly record its unavailable status.
- Complete watch-page checks for sub/dub selection, quality, audio tracks, subtitles, and progress persistence after consolidation. Continue Watching runtime verification is also deferred to the post-consolidation bug backlog.
- Record end-to-end discovery → source → metadata → first-frame timings.
- Perform a final integrated review of the app, playback package, Worker, and Lab contract before considering a merge.

## Working order

1. Finish consolidation and integration verification.
2. Review the unified system as a whole.
3. Collect remaining defects into a separate bug list without interrupting consolidation for non-blocking issues.
4. Fix and review defects one at a time after consolidation is complete.
5. Consider production rollout only after explicit approval and a separate release decision.
