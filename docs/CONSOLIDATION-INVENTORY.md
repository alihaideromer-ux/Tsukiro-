# Consolidation Inventory

Checked: 2026-12-27
Target branch: `unified-system-v1`

## Current repositories

| Repository | Responsibility | Current role in the unified system |
|---|---|---|
| `Tsukiro-` | Product app | Canonical application and release target |
| `Yozora-Playback-Engine` | Shared playback SDK and discovery | Move into `packages/yozora-playback` |
| `Yozora-HLS-Proxy` | Cloudflare Worker and provider adapters | Move into `workers/yozora-proxy` |
| `Yozora` | Lab/workbench surface | Retain relevant lab tools under `tools/yozora-lab` after checking its current contents |

## Tsukiro work to preserve

- PR #7 `discovery-fast-autoselect-v1` (head `f19343b423655af4e16e3e5a8e0bb22430579b1e`): exact-match discovery and fast auto-selection.
- PR #8 `playback-startup-timing-v1` (head `24464a3946b628c73bba96cc84fa36a60c94bd54`): startup timing diagnostics, stacked on PR #7.
- PR #9 `yozora-integration-boundary-v1` (head `40a2ce479518fd4967a9adad882280dc300d12c5`): centralized SDK/Worker configuration and integration ownership documentation. Its SDK pin is older and must be updated only after selecting the unified engine revision.
- PR #6 `engine-discovery-v2-megaplay-fragment-failover-v1`: earlier engine/fragment-failover integration baseline.
- PR #3: PWA foundation; preserve the PWA work when the app shell is moved.

## Playback engine dependency chain

The most complete performance/reliability stack is:

1. PR #16 — early-return discovery and stream handoff.
2. PR #18 — MegaPlay route diagnostics and source metadata.
3. PR #21 — MegaPlay fragment failover.
4. PR #22 — exact-match fast auto-selection.
5. PR #23 — provider-identity fast paths, retry/serialization, and HLS buffer diagnostics.
6. PR #25 — defer external subtitle network requests until playback startup.

Heads observed:
- PR #22: `2147861be5d82056224e64768c42f4834e38742f`
- PR #23: `d79403b5a044954d9399776597cfcbb9460ad602`
- PR #25: `fa7c45fc518cf0da63af414bb2a7eb2f27dcc326`

Separate progressive-discovery branch:
- PR #24: `megaplay-hls-reference-v1`, head `c7596998683b181f0d64af6229d7a32bd588ad04`.
- PR #26: `consolidation-integration-v1`, head `c951ac642ec8c61159b53b80ed551edb691fffb3`, based on PR #24.
- PR #26 adds optional embed adapter, player customization studio, and staging smoke-test tooling. It does not include the PR #22 → #23 → #25 dependency stack.
- The PR #24 and PR #23/25 lines have diverged. Source inspection confirms the PR #25 head already has per-provider progressive `onResults` updates, a first-useful-result early return, and a separate first-confident-match fast auto-selection path. Therefore the discovery implementation from PR #25 preserves both discovery behaviors; do not overwrite it with PR #24's simpler progressive-search method. Port only the compatible PR #24 MegaPlay HLS profile/recovery changes into the PR #25 engine source, then add the independent PR #26 embed/studio/smoke-test tools selectively.

## Proxy work to preserve

- PR #11 `provider-identity-fast-paths-v1`, head `9780a600f1b6d73bb732f38f11e79822fecb1842`: direct Xanime and AnimeParadise identity resolution.
- PR #13 `megaplay-browser-request-headers-v1`, head `5597d424995d5d0e24048459bd5eef5a445c55a3`: browser-like upstream User-Agent to address MegaPlay media delivery.
- PR #7 `engine-anime-sdk-megaplay-v1`, head `048584d76fccac91414b24bff69938c6124cc5fe`: MegaPlay discovery fallback. Confirm its code is present in the selected proxy lineage before migration.
- Proxy PR #13 is stacked on PR #11 and its current `src/megaplay.mjs` already contains the Anikoto paginated-catalogue fallback observed in the earlier MegaPlay work. Preserve this file when consolidating. The PR #13 branch also includes provider-identity paths and the browser-like upstream User-Agent.

## Known validation evidence and gaps

- Engine PR #23 reports Node 13.14.0 and Node 22 tests passed, plus manual MegaPlay/Xanime buffer testing.
- Engine PR #25 adds tests for deferred external subtitle fetching; its PR description says CI was still awaiting validation at the time checked.
- Engine PR #26 reports its own engine tests passed and staging proxy transport smoke 4/4 passed (health, HLS playlist, child playlist, byte-range segment).
- PR #26's recorded live discovery test did not resolve the Japanese test title, and its MegaPlay title-only test did not resolve the configured title because no identity/episode mapping was found. Do not treat those as passing end-to-end provider checks.
- Proxy PR #13's PR description says CI/preview validation was still pending at the time checked.
- Keep the user's latest manually verified working provider behavior as the regression baseline. Do not claim that branch-level unit tests prove live provider playback.

## Integration order

1. Build a unified playback-engine source by reconciling PR #24 progressive result publishing with PR #22 fast exact-match auto-selection, then layer PR #23 and PR #25 behavior onto that source.
2. Reconcile the proxy identity branch, MegaPlay discovery fallback, and browser-like request header change; keep the same provider API contract expected by the engine.
3. Bring the selected engine and proxy source into the Tsukiro repository under the package/worker layout defined in `UNIFIED-SYSTEM.md`.
4. Move Tsukiro to one local engine import and one environment-aware Worker config.
5. Move diagnostics, staging smoke tests, and the optional lab tools to use the same package/worker source.
6. Run the combined test matrix and deploy only to isolated staging.
7. Keep the existing three repositories, PRs, and production deployments unchanged until the unified staging build is accepted.

## Safety

No PRs were merged and no production application, SDK pin, or Worker was changed during this inventory.


## Unified engine candidate created during consolidation

- Engine PR #27: https://github.com/alihaideromer-ux/Yozora-Playback-Engine/pull/27
- Branch: `unified-engine-v1`; head: `a215538b4691824afa696e8e8cde12f06c1dc9e5`.
- PR #27 is a draft to engine `main`; it consolidates the PR #25 stack and ports the MegaPlay-specific HLS profile/recovery behavior while preserving the PR #25 discovery and 403-fragment failover logic.
- Playback Engine Tests completed successfully for the PR #27 head. Vercel reported a build-rate-limit failure, so no new Vercel preview is available from this commit yet.

## Confirmed source-level consolidation decisions

- Use engine PR #25 head as the base for the unified playback package: it contains PR #22 fast auto-selection, PR #23 provider-identity/buffer reliability, and PR #25 deferred external subtitles. Its current search method already streams results as providers return and returns the first useful result early.
- Port PR #24's MegaPlay-specific HLS profile and bounded transient network restart into that engine base; do not replace the PR #25 discovery method with PR #24's older method.
- Use proxy PR #13 head as the unified Worker base. It contains provider-identity handling, the MegaPlay Anikoto lookup path, and the browser-like Chrome User-Agent.
- Keep the PR #26 optional embed adapter, customization studio, and manual staging smoke workflows as separate optional tools. Do not take PR #26's engine core files wholesale over the PR #25 stack.
