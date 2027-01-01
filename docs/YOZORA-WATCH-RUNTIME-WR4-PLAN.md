# WR-4 Implementation Plan — Tsukiro Host Adapter

**Status:** Isolated host adapter and staging fixture implemented; user-confirmed Runtime 0.1.4 staging connection, streaming playback, Sub/Dub, episode navigation, resume during episode navigation and after refresh, provider fallback, automatic title selection/playback, and player controls; offline/upstream recovery remains an optional final fixture check; real Watch Page integration and live cutover remain separate and gated  
**Date:** 2027-01-01  
**Branch:** feat/yozora-watch-runtime-host-adapter-v1  
**Base:** yozora-watch-runtime-architecture-v1  
**Yozora Runtime:** staging 0.1.4 (loader/Engine versions are reported by the active release manifest)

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

The host must not choose providers, provider order, resolver URLs, individual source URLs, vendor script URLs or Runtime asset paths. Runtime channel and release origin are deployment configuration. The Runtime's required Worker/proxy configuration must be supplied through a Yozora-owned, validated configuration contract rather than being reimplemented in watch.html. Yozora PR #46 (https://github.com/alihaideromer-ux/Yozora-Playback-Engine/pull/46) was squash-merged into the WR-3 feature branch. Runtime 0.1.1 / Loader 1.1.0 is published to the staging distribution Worker. The host adapter loads this channel-owned release in the candidate fixture; the user has confirmed streaming playback in the current fixture. Version-panel visibility and the remaining host regression checks are tracked separately.

## Implementation sequence

1. **Host adapter module:** added standalone classic-script adapter at packages/yozora-watch-runtime/tsukiro-host-adapter.js; it does not change the active watch.html.
2. **Route/context mapping:** map existing query parameters into contract version 1 media identity, episode metadata, poster and AniList/MAL/TMDB identities. Preserve the current Continue Watching key semantics.
3. **Progress adapter:** implemented translation of Runtime progress/ended events into the current localStorage record format; retains the resume-restoration guard, 92% completion removal, and 20-record cap. Runtime 0.1.1 PR #46 adds the normalized playback.resume-applied event required to release the resume guard.
4. **Navigation adapter:** translate normalized next/previous requests into validated same-series episode route updates. Do not guess cross-season episode counts; if host catalogue data cannot establish the target, report navigation unavailable.
5. **Bootstrap:** pin the staging bootstrap SHA-384 in the candidate host configuration, load it once, mount Runtime 0.1.1 through the staging channel, and surface loader/runtime errors.
6. **Candidate fixture:** added examples/watch-runtime-host-adapter-fixture.html using the same route/context/progress adapter without replacing the live page. It requires staging Loader 1.1.0 and uses same-origin integrity metadata for diagnostic testing only.
7. **Tests:** added Node-compatible tests for route parsing, stable identities, resume restoration gating, progress persistence, completion cleanup, navigation event dispatch and teardown. CI wiring added for Node 13.14.0 and Node 22.
8. **Acceptance:** user-confirmed: staging loader mount, streaming playback and visible Runtime version panel. Automated adapter coverage: route/context, stable identities, resume gate, progress persistence, completion cleanup, bounded episode-navigation events, teardown/idempotence and duplicate-mount rejection. Remaining interactive browser checks: real-title discovery/match, Sub/Dub, provider fallback, quality/audio/subtitles/speed, Continue Watching across refresh/re-entry, route navigation integration, and offline/error behavior.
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
| Staging loader connection | User confirms the Tsukiro host adapter loads the staging channel and mounts Runtime | Accepted — user-confirmed streaming in the current Tsukiro host-adapter fixture |
| Version panel | Runtime/channel/Engine/loader metadata visible inside the Tsukiro host fixture | Accepted — user confirmed the panel is now visible in this Tsukiro fixture |
| Runtime config contract | Worker/proxy configuration supplied without page-owned provider logic | Accepted for the streaming fixture — staging Runtime configuration is functioning without host-supplied workerBase/proxyBase |
| Route/context mapping | Stable IDs and metadata tested against real Tsukiro routes | Implemented and unit-tested; browser verification pending |
| Progress compatibility | Existing Continue Watching records round-trip correctly | Implemented and unit-tested; browser storage verification pending |
| Navigation adapter | Host route changes only on valid Runtime request | Adapter callback and fixture route reload now implemented; catalogue links now carry known episode bounds; fresh CI passed in run 53071539722 across all five jobs; browser confirmation pending |
| Real discovery/playback | Real title resolves and plays through staging | Streaming playback accepted by user in the current fixture; full discovery/provider matrix remains to be regression-tested |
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

The host audit found that Runtime 0.1.0 requires workerBase at mount time. The consumer must not supply this infrastructure setting. Yozora PR #46 was squash-merged into the WR-3 feature branch at `c748081dd636146e7011dd81f668e28dd60fce3f`; Runtime 0.1.1 / Loader 1.1.0 is prepared and CI-verified. The tag `yozora-runtime-v0.1.1` now exists at `bc13743680ec5e5cf4c9ccba2d08705165888b74`, and the staging publication has since completed (workflow run 53068501119; Cloudflare deployment version `1a814466-d38b-42fc-91fb-ab1ba0e91dec` serves 100% of staging traffic). The adapter and candidate fixture are implemented in isolation; Tsukiro CI run 53063797391 passed on Node 13.14.0 and Node 22. The Vercel preview was rate-limited, so the current candidate is served by the successful Cloudflare Pages preview. The user has confirmed that the current host-adapter fixture streams successfully. The existing Tsukiro watch page and configuration remain unchanged.


## Initial adapter implementation — 2027-01-01

Added the isolated host adapter and focused tests without editing watch.html or yozora-config.js. The adapter parses the existing route parameters, derives stable media identities, reads the existing Continue Watching key/schema, supplies only host context to the Runtime loader, handles normalized progress/resume/ended events, and dispatches episode-navigation requests back to the host. The adapter requires a pinned SHA-384 loader configuration and intentionally does not accept workerBase or proxyBase from Tsukiro. The staging release is published. Live mounting and streaming in the candidate host fixture are user-confirmed; this does not authorize replacing the active watch page.


## Candidate host fixture — 2027-01-01

Added examples/watch-runtime-host-adapter-fixture.html. It loads the isolated adapter, fetches the staging loader integrity metadata, and attempts a mount through the staging channel without passing workerBase or proxyBase from Tsukiro. It uses the existing route parameter names and exercises normalized host events. The fixture is intentionally diagnostic: same-origin integrity metadata is not a production trust anchor, and the live watch.html remains unchanged. Runtime 0.1.1 / Loader 1.1.0 is now published to staging. The user subsequently confirmed successful streaming in the current host-adapter fixture. The version panel and remaining host regression checks remain separate acceptance gates.


## Release-loader hardening dependency — 2027-01-01

The Yozora WR-3 loader audit found that a channel pointer could omit its Worker configuration while a caller-supplied endpoint remained in the loader options. Loader 1.1.0 now requires the Yozora-owned `engine` configuration in the channel pointer and rejects missing configuration before loading release assets. The WR-3 branch head `295ebd268477af0a39d0b30101bbd2a836f5d469` passed Node 13.14.0, Node 22 and Worker CI in run [53067182929](https://github.com/alihaideromer-ux/Yozora-Playback-Engine/actions/runs/53067182929). This hardening does not require a Tsukiro adapter API change: the adapter already passes only `channel`, `manifestUrl` and host context to the loader, and does not pass `workerBase` or `proxyBase`.

The tag `yozora-runtime-v0.1.1` points to the Runtime release source commit `bc13743680ec5e5cf4c9ccba2d08705165888b74`; the current WR-3 workflow packages the shared Loader 1.1.0 bootstrap from its release branch, so the post-tag loader validation fix is included in the bootstrap produced by that workflow. Staging publication completed in workflow run 53068501119. No Tsukiro watch-page cutover or production deployment is authorized.


## Episode navigation boundary — 2027-01-01

Hardened the host adapter so Runtime navigation requests are translated only when the direction is exactly `-1` or `1`, the host route supplies a known episode count, and the target episode remains within the current season's known range. The adapter emits the computed target episode and series identity to the host; it does not infer cross-season transitions. Invalid or unbounded requests are surfaced as `host.navigation-unavailable` and do not dispatch a route event. Tests cover unknown episode counts, invalid direction, valid next/previous requests, and season-boundary rejection. Live catalogue routing remains host-owned and browser verification is still pending.


## User acceptance update — 2027-01-01

The user confirmed that the current Tsukiro host-adapter fixture is streaming successfully. This accepts the staging loader connection, Runtime mount and at least one successful playback path in the fixture. It does not establish that the Runtime version panel is visible inside this Tsukiro fixture: the separate confirmation that the Lab preview has its version panel applies only to the Lab. Remaining WR-4 browser checks include the Tsukiro fixture's version panel, route/context behavior against real routes, Continue Watching round-trip, resume restoration, progress persistence, completion cleanup, episode navigation, controls/fallback/error handling, refresh/re-entry and duplicate-mount cleanup. The active `watch.html` and `yozora-config.js` remain unchanged; no merge, production routing, stable promotion or Android/Lab changes are authorized by this acceptance.

## Runtime version panel — 2027-01-01

Added a host-level Runtime version panel to `examples/watch-runtime-host-adapter-fixture.html`. After the adapter mount resolves, the fixture reads `host.getRuntimeInfo()` and renders the actual `releaseInfo`: Runtime version, release channel, Loader version, host-contract compatibility, Engine version and compatibility range, and active-versus-fallback release state. Missing release metadata is shown explicitly rather than inferred. The panel is distinct from the fixture's explanatory text. Cloudflare Pages successfully deployed commit `8d2a8bdd07ba166517b7bbdbe69e346de62018ca` at https://91d8cf0e.tsukiro-pr-preview.pages.dev/examples/watch-runtime-host-adapter-fixture.html. Automated workflow runs were not returned for this commit, and the combined GitHub status currently reports the Vercel check as failed due to its deployment-rate limit; Cloudflare Pages deployment is successful. The panel's visibility and values still require user browser confirmation. No watch-page migration, merge, production routing or Android changes are authorized.

## Duplicate-mount lifecycle hardening — 2027-01-01

The host adapter now reserves each mount target while a Runtime is mounting or active, rejects a second mount into the same target, and releases the reservation on mount failure or `destroy()`. This prevents accidental duplicate player trees and competing Runtime instances during refresh/re-entry or repeated host initialization. Added a regression assertion for duplicate mount rejection. Commit `5542f43e02d53d8a8639b67b39d31f4b164294fa` contains the guard; test follow-up `d213c8cc13f3d8e67b119def162810596cfdefd8` adds coverage. The latest reported full CI run `53070188643` passed Node 13.14.0 and Node 22 adapter tests plus both playback-engine jobs and proxy-worker tests, but it predates these two commits; a fresh run for the latest head has not yet been reported. User confirmation now accepts the Tsukiro fixture version panel. Interactive browser regression beyond the confirmed streaming and panel remains outstanding; connected-browser access is unavailable in this ChatGPT session, so those checks cannot be represented as completed here.


## Episode navigation handoff fix — 2027-01-01

The user reported that episode navigation did not work while Sub/Dub worked. The cause was in the candidate fixture's host callback: it only logged `onNavigate` and never applied the requested episode to the route. In addition, catalogue-generated watch URLs did not include the known episode upper bound, so the adapter correctly rejected navigation as unbounded. The fixture now applies validated navigation by updating the `episode` and `name` query parameters and reloading the same fixture route. The catalogue now passes the maximum known episode number from its loaded episode list as `episodeCount`; this is additive route metadata and does not change the existing watch-page player. Added a regression assertion that valid navigation reaches the host's `onNavigate` callback with the computed target episode. Sub/Dub implementation was not changed. Latest commits: `42940374d9a7ef04599edbf218e969fd19468cef` (fixture route handoff), `42fcc0383b9bf7188cd327d8384509b94d073e16` (callback test), `0f1c28bbe5ef0c15827c21f8c148bcd92bcb5321` (catalogue episode bounds). Fresh CI and user browser confirmation are pending; no watch.html cutover, merge, or production change is included.


## Episode navigation CI result — 2027-01-01

Fresh CI for the episode-navigation handoff fix completed successfully in run [53071539722](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53071539722). All five jobs passed: host adapter on Node 13.14.0 and Node 22, playback engine on both versions, and proxy-worker tests. Cloudflare Pages deployed the code-bearing commit `0f1c28b` successfully at https://24bb7565.tsukiro-pr-preview.pages.dev; the docs-only follow-up is `270fabc`. Browser confirmation of next/previous route changes remains pending. No live watch-page cutover, merge or production change was performed.


## Catalogue identity continuity — 2027-01-01

A real navigation event log showed that `discovery.selected` changed `route.title` from the original host route title to the provider-discovered title, while the mounted Runtime retained the original `context.media.episodeId`. Navigation then combined the Runtime's original `fromEpisodeId` with a newly derived host `seriesId`, producing inconsistent identity. The adapter now keeps catalogue route identity immutable and stores the provider-discovered title separately for Continue Watching display/key behavior. Navigation also rejects a supplied `fromEpisodeId` that does not match the active host episode. The fixture now logs both Runtime event media identity and the host's mounted media/episode-count context, making future identity mismatches visible. Regression tests cover discovery followed by Next, preservation of the catalogue series identity, and rejection of stale episode context. This is an adapter-side integration correction; it does not fabricate missing catalogue metadata or assume an episode count. Latest CI and browser confirmation remain pending. No active watch-page migration, merge, production routing, stable promotion or Android/Lab changes are included.


## Catalogue identity continuity CI result — 2027-01-01

The identity-continuity regression suite passed in GitHub Actions run [53073545240](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53073545240). All five jobs passed: host adapter on Node 13.14.0 and Node 22, playback engine on both versions, and proxy-worker tests. Cloudflare Pages successfully deployed the latest branch commit `3147dee549f2be527ffe399dffd42f25d45a0fdd` at https://fff17e8a.tsukiro-pr-preview.pages.dev. The new browser event log exposes both Runtime `event.media` and the host's mounted media identity/episode count. Interactive confirmation of discovery → Next/Previous on this latest preview remains pending.


## Latest staging acceptance update — 2027-01-01

- The latest Tsukiro fixture preview is `https://0a5d037e.tsukiro-pr-preview.pages.dev/examples/watch-runtime-host-adapter-fixture.html`, built from head `04118c88b3f877cb4a298c07010fddd3fbd0ea32`.
- User-confirmed on this latest preview: the version panel reports the latest staging Runtime; episode navigation works normally. Earlier streaming playback and Sub/Dub selection in this fixture were also user-confirmed. Do not treat this as acceptance of the remaining resume/progress or full control/error matrix.
- Latest CI run [53120460497](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53120460497) passed all five jobs: host adapter on Node 13.14.0 and Node 22, playback engine on both versions, and proxy-worker tests.
- Automated tests cover resume gating until resume-applied/resume-failed, progress persistence, stale-episode event rejection, completion cleanup, host navigation handoff, selected discovery identity reuse, direct episode resolution, and teardown/duplicate-mount behavior.
- Remaining browser acceptance: confirm the restored Continue Watching position after a refresh/re-entry, progress persistence after playback, and completion cleanup in browser storage; then exercise provider fallback, quality/audio/subtitle/speed controls and offline/error recovery. These require interactive browser playback and must not be marked complete from CI alone.
- WR-4 remains an isolated candidate adapter/fixture. Live `watch.html` and `yozora-config.js` are unchanged. PR #18 remains draft/open/unmerged; no production routing, stable promotion, Android or Lab changes.


## Documentation-refresh CI — 2027-01-01

The documentation/status refresh was checked by Unified system tests run [53120974376](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53120974376). All five jobs passed: proxy-worker, host-adapter on Node 13.14.0 and Node 22, and playback-engine on both Node versions.


## Additional browser acceptance — 2027-01-01

The user has now confirmed that resume works during episode navigation in the latest staging host-adapter fixture. This closes the episode-navigation resume check. It does not yet verify Continue Watching restoration after refresh/re-entry, durable progress persistence across a fresh session, or completion cleanup.


## WR-4 acceptance refresh — 2027-01-01

- Current PR: [Tsukiro PR #18](https://github.com/alihaideromer-ux/Tsukiro-/pull/18), branch `feat/yozora-watch-runtime-host-adapter-v1`, head `f0b582dde605e761aad464a88f7200bf627429f1`.
- Current Cloudflare Pages branch preview deployed successfully for this head: https://feat-yozora-watch-runtime-ho.tsukiro-pr-preview.pages.dev/examples/watch-runtime-host-adapter-fixture.html (deployment `e2e8b72b-9775-4d0e-8845-6b7e8e29fa42`). This is a newer deployment than the previously user-confirmed `0a5d037e` preview; do not treat the new deployment as browser-accepted until the user verifies it.
- Latest unified CI run [53122251382](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53122251382) passed all five jobs: host adapter on Node 13.14.0 and Node 22, playback engine on both Node versions, and proxy-worker.
- Existing user-confirmed behavior remains: staging Runtime/version panel, streaming playback, Sub/Dub, episode navigation, and resume during episode navigation. The latter is distinct from refresh/re-entry persistence.
- Remaining browser acceptance: (1) refresh/re-entry restores the saved Continue Watching position and progress, (2) completion removes the saved item at the established completion threshold, (3) provider fallback works, (4) quality/audio/subtitle/speed controls work, and (5) offline/upstream error states recover or fail visibly without leaving stale player state.
- The current fixture uses a bounded test resolver; it does not establish integration with Tsukiro's live catalogue resolver. `watch.html` and `yozora-config.js` remain unchanged. PR #18 remains draft/open/unmerged. No stable promotion, production routing, live Watch Page migration, HLS Proxy change, Lab change, or Android change is included or authorized.


## Latest WR-4 progress update — 2027-01-01

- User-confirmed acceptance remains: staging Runtime connection and version panel, streaming playback, Sub/Dub selection, episode navigation, and resume while navigating between episodes.
- **Refresh/re-entry is not accepted.** The user reports that the saved session resets after page refresh, even though the playback source is supplied by the Lab. A shared playback source does not itself share saved-session state. The Tsukiro adapter's persistence contract is the existing `tsukiro_continue_watching_v1` localStorage key and Tsukiro record shape; the fixture does not automatically inherit the Lab's separate browser storage. The exact failure still needs tracing across route-derived progress identity, the saved record, resume-context construction, and the Runtime `playback.resume-applied` / `resume-failed` lifecycle before changing code. Do not mark refresh persistence complete.
- **Chrome preview reachability remains open.** User reports the preview opens reliably from the device's default browser but not when pasted into Chrome. The immutable latest docs-refresh deployment is `https://72d38980.tsukiro-pr-preview.pages.dev/examples/watch-runtime-host-adapter-fixture.html` (deployment `72d38980-da39-4684-a57a-1f25e4110326`); branch alias is `https://feat-yozora-watch-runtime-ho.tsukiro-pr-preview.pages.dev/examples/watch-runtime-host-adapter-fixture.html`. Cloudflare reports the deployment succeeded, which does not establish Chrome reachability. Await the exact Chrome error before changing code or DNS.
- Remaining interactive browser acceptance: refresh/re-entry restoration and durable progress; completion cleanup at the established threshold; provider fallback; quality/audio/subtitle/speed controls; offline/upstream error recovery without stale player state.
- The fixture still uses a bounded test resolver; live Tsukiro catalogue resolver integration is not established.
- Latest documented CI run [53122251382](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53122251382) passed all five jobs (host adapter Node 13.14.0 and Node 22, playback engine both versions, and proxy-worker). CI does not replace browser acceptance.
- PR #18 remains draft/open/unmerged. `watch.html` and `yozora-config.js` remain unchanged. No merge, stable promotion, production routing, HLS Proxy change, Lab change, or Android change is included or authorized.


## Browser validation channel update — 2027-01-01

The user confirmed that the latest fixture preview opens stably in Vivo Browser and explicitly authorized using Vivo Browser for the remaining WR-4 interactive acceptance. Treat Vivo Browser as the active manual-test environment. Chrome continues to fail with `ERR_QUIC_PROTOCOL_ERROR`, including after the user's QUIC-disable test; record this as a separate Chrome/network compatibility issue, not as a blocker to conducting WR-4 acceptance in Vivo Browser. Do not claim Chrome compatibility is fixed.

The next manual acceptance sequence in Vivo Browser is:
1. Confirm the fixture's Runtime version panel and staging channel.
2. Play an episode long enough for a progress event to be persisted, then refresh/re-enter the exact same fixture URL and verify the same episode and resume position are restored.
3. Verify Continue Watching progress remains after re-entry, and confirm the completed item is removed when playback reaches the adapter's 92% completion threshold.
4. Exercise provider fallback, quality, audio, subtitle and speed controls.
5. Exercise offline/upstream failure and recovery; verify errors are visible and no stale player state remains.

Record each result independently. Existing acceptance for streaming, Sub/Dub, episode navigation, and resume during episode navigation remains unchanged. Refresh/re-entry persistence remains an integration issue to investigate and fix if the Vivo Browser test reproduces it. The fixture's bounded test resolver still does not prove live Tsukiro catalogue resolver integration. PR #18 remains draft/open/unmerged; no watch.html cutover, merge, stable promotion, production routing, HLS Proxy changes, Lab changes, or Android changes are authorized.


## Fixture scope clarification — 2027-01-01

This section supersedes earlier wording in this plan that treated refresh/re-entry persistence as a failing acceptance test of the isolated fixture.

### What this fixture is

`examples/watch-runtime-host-adapter-fixture.html` is an isolated host-adapter contract/integration harness. It validates that Tsukiro can construct host context, load and mount the staging Yozora Runtime, exchange normalized playback and navigation events, and exercise the adapter lifecycle. It uses a bounded test episode resolver and its own preview-origin browser storage. It is not the production Tsukiro Watch Page and does not reproduce the full catalogue, routing, persistence, or navigation environment.

### Acceptance boundary

The following remain valid fixture-level acceptance checks:
- Staging Runtime mount and version/channel reporting.
- Playback, Sub/Dub, and episode navigation.
- Resume behavior during episode navigation.
- Host event flow and adapter lifecycle, including teardown and duplicate-mount protection.
- Provider fallback, quality/audio/subtitle/speed controls, and visible offline/upstream error handling where exposed by the fixture.

The user has confirmed staging/version-panel visibility, streaming playback, Sub/Dub, episode navigation, and resume during episode navigation. Vivo Browser is the active manual-test environment for any remaining fixture-level checks. Chrome's `ERR_QUIC_PROTOCOL_ERROR` remains a separate browser/network compatibility issue and does not invalidate Vivo Browser acceptance.

### Deferred to a real Watch Page integration

The following are not established by this isolated fixture and must be tested against a dedicated integration using the actual Tsukiro Watch Page and its real catalogue/navigation/persistence ownership:
- Refresh and re-entry route reconstruction.
- Durable Continue Watching restoration and progress across a fresh page session.
- Real catalogue series/episode identity and live catalogue resolver integration.
- Completion behavior as represented in the actual Watch Page's Continue Watching experience.

Accordingly, refresh/re-entry is **not applicable / not established by the isolated fixture**, rather than a confirmed fixture defect or a passed acceptance gate. Do not change the fixture merely to imitate the full Watch Page. Create a dedicated real Watch Page integration test when that host integration is in scope, and validate route reconstruction, identity, storage round-trip, resume restoration, and completion there.

### Storage and Lab boundary

The fact that the Lab supplies or helps discover a playback source does not mean the Lab's browser storage or investigation session is shared with the Tsukiro Watch Page. The Lab is a diagnostics/investigation workspace, not the production Watch Runtime or the owner of Tsukiro Continue Watching state. Do not add a Lab storage dependency to the Runtime or treat source handoff as proof of session handoff.

### Current stop boundary

This clarification changes test classification only. It does not claim that a real Watch Page integration has been implemented or accepted. The bounded fixture resolver still does not prove live catalogue integration. `watch.html` and `yozora-config.js` remain unchanged. PR #18 remains draft/open/unmerged. No merge, stable promotion, production routing, HLS Proxy change, Lab change, or Android change is included or authorized.


## Fixture-scope clarification CI result — 2027-01-01

The documentation clarification commit `0dc2348a935d2b16e8325d5154918ffc90e0e370` passed Unified system tests in run [53130430408](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53130430408). All five jobs passed: host adapter on Node 13.14.0 and Node 22, playback engine on both Node versions, and proxy-worker. The host-adapter test command and both playback-engine test commands completed successfully. This verifies the branch's automated regression suite at this commit; it does not constitute interactive browser acceptance of provider fallback, player controls, or offline/upstream recovery.


## Provider fallback acceptance — 2027-01-01

The user has now confirmed that provider fallback is working in the staging fixture. Mark provider fallback accepted. This closes the provider-switching browser check; it does not imply every provider is healthy or certify the full provider matrix. The remaining fixture-level manual checks are quality selection, audio/subtitle switching, playback speed, and offline/upstream error recovery. Refresh/re-entry, durable Continue Watching round-trip, completion in the real Watch Page, and live catalogue resolver integration remain deferred to the real Watch Page integration boundary described above. Vivo Browser remains the active manual acceptance environment; Chrome's QUIC issue is separate. No merge, stable promotion, production routing, watch.html cutover, HLS Proxy, Lab, or Android changes are authorized.


## Player-controls acceptance — 2027-01-01

The user has confirmed that the staging fixture's quality selection, audio switching, subtitle switching, and playback-speed controls all work. Mark the player-controls browser check accepted. Together with the previously confirmed streaming, Sub/Dub, episode navigation, resume during episode navigation, and provider fallback, the primary playback and control path is accepted in the fixture. The only remaining fixture-level manual acceptance item is offline/upstream error handling and recovery, including confirming that failures are visible and do not leave stale player state. Refresh/re-entry, durable Continue Watching round-trip, completion in the actual Watch Page, and live catalogue resolver integration remain deferred to a real Watch Page integration. No merge, stable promotion, production routing, watch.html cutover, HLS Proxy, Lab, or Android changes are authorized.


## Fixture default-title and reload reconstruction — 2027-01-01

The user approved a bounded fixture enhancement after observing that reconnecting and refreshing the page restarted the fixture session. The fixture already had a fallback title (Frieren: Beyond Journey's End), but it previously supplied that fallback only to the adapter and did not canonicalize it into the browser URL. Episode navigation also updated the mounted Runtime context without updating the fixture URL.

The fixture now:
- Canonicalizes the default Frieren title, season, episode, episode count, AniList ID and MAL ID into the URL when opened without a title parameter.
- Rewrites the fixture URL with the current title/episode route after successful episode navigation, preserving known identity, episode name, poster and Sub/Dub mode.
- Uses the URL as the reload reconstruction source, so refreshing the same fixture page re-enters the same test title and episode; the adapter can then read its existing preview-origin Continue Watching record and pass the saved position into Runtime mount.
- Adds automated coverage for progress persistence followed by a fresh adapter mount on the same title/episode route, plus fixture checks for default-title and URL-route persistence wiring.

This is a fixture-only reload probe. It does not claim user/browser acceptance until the updated preview is manually tested in Vivo Browser, and it does not establish the real Watch Page's routing, catalogue resolver, or Continue Watching integration. The fixture still uses its bounded test episode resolver and preview-origin storage. No changes to `watch.html`, `yozora-config.js`, production routing/runtime, HLS Proxy, Lab, or Android are included. PR #18 remains draft/open/unmerged; no merge, stable promotion or production release is authorized.


## Fixture reload reconstruction CI and preview — 2027-01-01

The fixture route persistence and remount-resume test changes passed Unified system tests in run [53132646104](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53132646104). All five jobs passed: host adapter on Node 13.14.0 and Node 22, playback engine on both Node versions, and proxy-worker. The host-adapter regression test completed successfully on Node 13.14.0 and Node 22.

Cloudflare Pages successfully deployed the updated branch preview from commit `bf2447fdc682044898e54987bb23dc3966066092` at https://feat-yozora-watch-runtime-ho.tsukiro-pr-preview.pages.dev/examples/watch-runtime-host-adapter-fixture.html. Deployment success confirms publication only; the user must still verify default-route initialization, episode URL update, refresh/re-entry and restored playback position in Vivo Browser. PR #18 remains draft/open/unmerged. No production or Android changes were made.


## Title-page initiated fixture handoff — 2027-01-01

The user identified that a standalone fixture is not equivalent to the normal watch flow: Tsukiro's real Watch Page is entered through a Watch action on a selected title page. The previous default-title/reload enhancement did not reproduce that lifecycle, so it is no longer treated as the primary integration test.

A staging-only fixture mode now exercises the actual Tsukiro title-page action without replacing the real Watch Page:
- Open the title page with `?watchRuntimeFixture=1`.
- The existing title-page Watch action and episode-list links use the same `watchUrl()` route builder as normal navigation, passing the selected title, episode, episode name, episode count and available AniList/TMDB identity to the host-adapter fixture.
- In this explicit mode only, the destination is `examples/watch-runtime-host-adapter-fixture.html`; outside fixture mode, the normal destination remains `watch.html`.
- The fixture records that it was entered through the title-page action and initializes the adapter from the incoming route rather than its fallback title.
- Automated tests assert both fixture-mode routing and preservation of the ordinary Watch Page destination.

This is a staging branch test harness. It does not change `watch.html`, `yozora-config.js`, production routing, stable promotion, HLS Proxy, Lab or Android. Browser acceptance must now begin at the title page and use its Watch action; direct fixture opening is not a substitute for this test. PR #18 remains draft/open/unmerged.


### Title-page handoff verification record

The title-page handoff implementation and static route assertions passed Unified system tests run [53133284166](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53133284166): all five jobs passed, including host adapter and playback engine on Node 13.14.0 and Node 22, plus proxy-worker. Cloudflare Pages deployment from the updated branch completed successfully at https://feat-yozora-watch-runtime-ho.tsukiro-pr-preview.pages.dev (deployment `f4d3f0b7-15b9-42b2-9d6b-28d9c685c8c6`). CI and deployment establish code/test/build success; the title-page-to-fixture browser flow and reload behavior still require user verification in Vivo Browser.


## Title-page automatic playback handoff — 2027-01-01

The user confirmed the title-page Watch action successfully opens the fixture with the selected title, but the fixture still required manually pressing **Use title** before playback resolution. This showed that route handoff alone did not complete the title-selection lifecycle.

The staging-only fixture now automatically:
- Searches the title received from the Tsukiro title-page Watch action.
- Selects a result only when its normalized title exactly matches the handed-off title.
- Calls the Runtime episode resolver after exact selection, without requiring the user to press **Use title**.
- Logs each automatic-start phase and reports a visible error/stop state if an exact match or resolution is unavailable.

Automatic start is limited to source=title-page; direct fixture visits retain the manual diagnostic flow. The change is confined to the fixture and its regression assertions. It does not alter watch.html, yozora-config.js, production routing, stable promotion, HLS Proxy, Lab, or Android. PR #18 remains draft/open/unmerged. CI, deployment and browser playback on the new preview must be verified separately; this implementation is not yet browser-accepted.


## Automatic-start resume restoration — 2027-01-01

The user confirmed that title-page handoff now automatically starts playback and that refresh also automatically starts the same title/episode. The remaining observed defect was that refresh playback restarted at zero rather than using the saved position.

The adapter now exposes a pre-resolution resume preparation step. After discovery returns an exact title match, the fixture asks the host adapter to recompute the progress key using the selected Yozora title, read the matching Continue Watching record, rebuild the Runtime context with the saved resume position, and update Runtime context with implicit auto-search temporarily suppressed. Only after this preparation does the fixture select the exact discovery result and resolve playback. This addresses the ordering issue where the initial host route title can differ from the selected Yozora discovery title, so the saved record key is not known until discovery completes.

Regression coverage verifies a title alias mismatch, saved-position lookup after discovery, Runtime context update before resolution, suppression/restoration of auto-search, and that progress cannot overwrite the saved position before resume-applied. The latest change is committed in branch history; CI and a fresh preview deployment/browser verification are pending. Do not mark refresh resume accepted until the user confirms the saved position is restored in Vivo Browser.

Scope remains the staging fixture/host-adapter branch. No watch.html, yozora-config.js, production routing, stable promotion, HLS Proxy, Lab or Android changes. PR #18 remains draft/open/unmerged.


## Automatic-start resume restoration CI and preview — 2027-01-01

The resume-ordering regression and its follow-up test correction passed Unified system tests run [53136212760](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53136212760). All five jobs passed: host adapter on Node 13.14.0 and Node 22, playback engine on both Node versions, and proxy-worker.

Cloudflare Pages deployed the latest branch head `067dc156b8093fceeae2b68d2a482d5b2c547b5c` successfully as deployment `11eb7e7d-3a84-446b-9760-c1590a5e27eb`; the branch alias now points to that deployment: https://feat-yozora-watch-runtime-ho.tsukiro-pr-preview.pages.dev. This is a staging preview only. The user must verify in Vivo Browser that the refreshed title-page-launched fixture resumes from the saved position. PR #18 remains draft/open/unmerged.


## Title-page resume route continuity — 2027-01-01

A follow-up edge case was closed: after host episode navigation, the fixture rewrites its URL. That rewrite now preserves `source=title-page` when the session originated from the real title-page Watch action, ensuring a refresh on a later episode still runs the automatic discovery/resolution and resume-preparation path. A regression assertion covers preservation of this entry mode.

Unified system tests run [53136428632](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53136428632) completed all five test steps successfully: host adapter on Node 13.14.0 and Node 22, playback engine on both Node versions, and proxy-worker. Cloudflare Pages successfully deployed code head `3dd5c09c933c73d1f6c1ebe5e79467817f1994e0` as `23633e4e-5425-45ab-bf3f-78ee25bcbede`; the branch alias points to that preview: https://feat-yozora-watch-runtime-ho.tsukiro-pr-preview.pages.dev.

Browser acceptance is still pending for saved-position restoration after refresh. The user should test in Vivo Browser by letting the episode play long enough to save progress, refreshing the same fixture URL, and checking that the resumed playback position is retained. This remains staging fixture acceptance only; actual Watch Page integration and production Continue Watching remain deferred. PR #18 stays draft/open/unmerged, with no production or Android changes.


## Player-owned Playback Session connected to staging fixture — 2027-01-01

The Yozora Playback Engine Runtime 0.1.4 release has been published to the staging channel and the existing Tsukiro fixture already mounts through that channel's distribution pointer. The fixture therefore follows the active staging release automatically; it does not pin a version-specific Runtime asset URL. The release workflow completed successfully in [run 53141276350](https://github.com/alihaideromer-ux/Yozora-Playback-Engine/actions/runs/53141276350). Cloudflare deployed Worker version `80a8ef9b-be5f-4596-9f6c-69c1d1f69ae6` at `https://yozora-watch-runtime-staging.alihaideromer.workers.dev`. The active channel is staging Runtime `0.1.4`; stable deployment was skipped.

Runtime 0.1.4 adds player-owned playback sessions keyed by stable series/season/episode identity rather than provider or stream URL. The player's `yozora_player_session_v1` saved position is authoritative. The Tsukiro adapter's `tsukiro_continue_watching_v1` position remains a fallback only when the player has no saved session. The fixture now documents this ownership and its version panel/event log exposes the active release and `playback.resume-applied` event. Session storage belongs to the fixture preview's browser origin; it is not shared with Lab or another host origin.

The fixture code change is deliberately limited to release/session documentation and regression assertions confirming that it follows the staging channel pointer, fetches current loader integrity metadata, and exposes resume-applied events. It does not hard-pin Runtime 0.1.4, so future staging releases remain discoverable through the same channel pointer.

### Browser acceptance still required

In Vivo Browser, open the latest Tsukiro PR preview at the same URL for both playback and refresh. Confirm the version panel reports Runtime `0.1.4` and channel `staging`; play an episode for at least 30 seconds; refresh; and confirm the player resumes near its saved timestamp with a `playback.resume-applied` event. Then change provider/stream and confirm the same episode session is retained, while a different episode starts from its own session. These checks validate the staging fixture only; the real Watch Page, production Continue Watching, stable channel, HLS Proxy, Lab and Android remain outside this integration.


## Refresh resume acceptance — 2027-01-01

The user has now confirmed that playback resume survives a full page refresh in the latest Tsukiro WR-4 staging fixture. This closes the previously pending saved-position restoration check for the fixture: after playback progress is saved, refreshing the page restores playback near the saved position rather than restarting at zero. Combined with the earlier user-confirmed automatic title selection/playback after refresh, title-page handoff and resume restoration are accepted for this isolated fixture.

The final reported Unified system CI run for branch head `eacb916c26fccf2286c31daf805a1a10afae878d` is [53141699574](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53141699574). All five jobs completed successfully: proxy-worker; playback-engine on Node 22 and Node 13.14.0; and host-adapter on Node 22 and Node 13.14.0. This confirms the required legacy Node 13.14.0 compatibility on the current branch head.

### WR-4 fixture acceptance status

- Staging Runtime 0.1.4 channel connection and version metadata: user-confirmed.
- Automatic title selection and playback from title-page handoff, including after refresh: user-confirmed.
- Playback resume across episode navigation: user-confirmed.
- Playback resume after full page refresh: user-confirmed; accepted.
- Sub/Dub, provider fallback, quality/audio/subtitle/speed controls: user-confirmed.
- Offline/upstream error visibility and recovery: not yet explicitly accepted.
- Real Tsukiro Watch Page integration, live catalogue resolver, and production Continue Watching integration: separate future scope, not part of this fixture acceptance.

The WR-4 staging fixture's tested playback/resume acceptance is therefore complete. The offline/upstream recovery check may remain as a separate optional fixture regression; it does not reopen the now-confirmed refresh-resume gate. PR #18 remains draft/open/unmerged. No changes were made to `watch.html`, `yozora-config.js`, production routing, stable promotion, HLS Proxy, Lab or Android.

## Real Watch Page Runtime preview — 2027-01-01

Opened Tsukiro PR #19 on `feat/tsukiro-watch-page-yozora-runtime-v1` against the WR-4 host-adapter branch. The real `watch.html` now has an opt-in Runtime mode guarded to the Cloudflare Pages preview hostname and the explicit `yozoraRuntime=staging` route flag. The title page can enter this mode with `?watchRuntimePage=1`; its existing default Watch route and the standalone WR-4 fixture remain available.

The preview Watch Page reuses `packages/yozora-watch-runtime/tsukiro-host-adapter.js`, loads the active staging channel through the staging distribution metadata, and hands title/episode context to Runtime. Automatic selection calls the orchestrator with `autoSelect:true`, preserving its parallel Xanime/AnimeGG/AniZone/AnimeParadise discovery and Kitsu/AniList identity mapping; the orchestrator then resolves through the provider-specific identity and fallback chain. Episode navigation is routed through the host adapter and updates the Watch URL. No Lab dependency is introduced.

Cloudflare Pages preview for the latest implementation: `https://3ef85a47.tsukiro-pr-preview.pages.dev` (deployment commit `6adbeea5e8b89ab7add28a2f449d3601f91661fd`; a subsequent auto-selection refinement is committed after that deployment and requires a fresh preview build). The initial inline JavaScript parse check passed for Watch Page, title page and regression test sources. Full CI and real-browser acceptance remain outstanding. This is preview-only: no production cutover, stable Runtime promotion, merge, HLS Proxy, Lab or Android changes.


## 2027-01-01 — real Watch Page automatic title selection refinement

The staging-only real Watch Page handoff now waits for complete Yozora Runtime discovery before deciding whether a title can be auto-selected. The handoff maps Runtime selections by canonical AniList/MAL identity and recognizes exact canonical/alternate title aliases when matching a discovery result to its selectable index. This closes the gap where a title could appear in discovery but the Watch Page failed to map the selected identity and left the user with a manual “Use title” step. Runtime's existing confidence threshold remains authoritative; this change does not force-select ambiguous matches. Added regression assertions for complete discovery, identity mapping, and alias matching. Browser acceptance and CI remain pending; no production, stable, Android, Lab, or HLS Proxy changes.
