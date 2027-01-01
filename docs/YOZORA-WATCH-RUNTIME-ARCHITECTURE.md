# Yozora Watch Runtime — Tsukiro Integration Architecture

**Status:** WR-0 architecture baseline; Yozora WR-1/WR-2 implemented; WR-3 Runtime 0.1.0 published to staging and user-accepted; WR-4 isolated Tsukiro adapter and candidate fixture implemented; Runtime 0.1.1 channel-config release pending  
**Date:** 2027-01-01  
**Branch:** `yozora-watch-runtime-architecture-v1`  
**Tsukiro base:** `main` at `579506ed095596d55a5a24f307429d8c949ce059`

## 1. Objective

Tsukiro's Watch Page must not require code or markup changes whenever Yozora adds a provider, playback capability, player control, diagnostic feature, or other watch-related feature.

Tsukiro should provide a stable application shell and a mount point. Yozora should deliver and operate the complete, evolving watch experience through a separately versioned **Yozora Watch Runtime**.

The intended rule is:

> If a feature exists to make watching, selecting, resolving, controlling, recovering, or diagnosing playback better, it belongs in the Yozora Watch Runtime. Tsukiro's Watch Page only hosts the runtime and supplies application context.

This is an architectural target, not a claim that the runtime already exists.

## 2. Repository inspection: current state

Inspected Tsukiro `main` at the base commit above and prior integration branches.

The current `watch.html` contains or coordinates:
- Provider mode buttons (Sub/Dub), retry and next-provider controls.
- Title search and title-match rendering.
- Playback status and source list.
- Quality, audio, subtitle, and speed controls.
- Playback diagnostics and log controls.
- Construction of `YozoraPlayback` and `YozoraStreamOrchestrator` instances.
- Provider resolution and playback-failure handling.
- Continue-watching progress persistence.

The current `main` Watch Page loads Yozora implementation files from Tsukiro-local paths under `packages/yozora-playback/`. This creates a vendored copy boundary that can drift from the canonical Yozora repository.

A previous Tsukiro branch, `yozora-sdk-consolidation-pin-v1`, introduced an immutable Git commit pin through `yozora-config.js` and documented the existing SDK boundary. That is useful version-pinning work, but it still exposes separate low-level playback and stream APIs to the Watch Page. It does not provide one runtime that owns the complete watch experience.

The Yozora repository now exposes `YozoraWatchRuntime.mount(...)`, the Runtime-owned watch UI, and a versioned release loader. Runtime `0.1.0` is published to the staging distribution Worker. The user has confirmed that the staging-loader fixture connects and displays the version panel. Real-title discovery, actual playback, and the Tsukiro host adapter remain separate acceptance gates.

## 3. Target ownership

### Tsukiro owns
- Catalogue, title and episode identity as known by Tsukiro.
- Watch-page route and application navigation.
- The stable page shell and one runtime mount container.
- User/account context where applicable.
- Durable Continue Watching records and progress policy.
- Mapping runtime progress events to Tsukiro's catalogue identity.
- App-level accessibility, analytics consent and privacy policy.

### Yozora Watch Runtime owns
- All watch-specific interactive UI rendered inside the mount container.
- Provider discovery, provider list and provider selection.
- Sub/Dub selection and provider-specific capabilities.
- Source/server selection, retry, fallback and recovery controls.
- Player UI and player lifecycle.
- Quality, audio, subtitle, speed and future playback controls.
- Playback status, diagnostics and user-facing errors.
- Provider health and capability presentation.
- New watch-related features introduced after the initial integration.

### Yozora Engine and Worker own
- Provider adapters, identity resolution and episode/source resolution.
- Normalized source contracts and provider fallback policy.
- HLS/native playback mechanics, proxy transport, manifest/segment handling.
- Engine-level diagnostics, retry and recovery behavior.

### Yozora Lab owns
- Provider investigation and captured evidence.
- Evidence classification, provider intelligence and confidence.
- Experimental provider knowledge and validation workflows.
- Promotion of verified provider knowledge into versioned engine/registry contracts.

The Runtime consumes supported Engine capabilities. It must not read Lab IndexedDB directly or depend on Lab page internals.

## 4. Integration shape

Tsukiro should contain one stable mount point and a small bootstrap adapter:

```html
<div id="yozora-watch-root"></div>
<script src="/assets/yozora-watch-bootstrap.js"></script>
```

Conceptual host integration:

```js
var watch = await window.YozoraWatchRuntime.mount({
  target: document.getElementById('yozora-watch-root'),
  context: {
    contractVersion: 1,
    media: {
      title: 'Example title',
      seriesId: 'tsukiro-series-id',
      episodeId: 'tsukiro-episode-id',
      season: 1,
      episode: 1,
      episodeTitle: 'Episode 1',
      poster: '',
      identities: { anilistId: null, malId: null, tmdbId: null }
    },
    playback: { resumeAt: 0 }
  },
  onEvent: function (event) {
    // Tsukiro handles only host-level events such as progress and navigation.
  }
});
```

This API is implemented in the Yozora Runtime branch and published to staging as Runtime `0.1.0`. The host adapter must still validate the actual Tsukiro context and event mapping before replacing the current watch page.

The host must not pass provider names, provider order, resolver URLs, Worker proxy paths, or provider-specific options. Those belong to Yozora.

## 5. Host/runtime contract

### Host to Runtime
- Versioned media identity and episode context.
- Resume position and explicitly supported playback preferences.
- A small host capability declaration only where the Runtime genuinely needs to know whether an optional host action is supported.
- Optional locale/theme tokens, not page-specific DOM selectors or styling internals.

### Runtime to Host
Use versioned, normalized events. Initial event set:
- `runtime.ready`
- `runtime.error`
- `playback.progress` (throttled; position and duration, no provider secrets)
- `playback.started`
- `playback.ended`
- `episode.navigation-requested` (when the Runtime offers next/previous episode navigation)
- `diagnostic.summary` (optional, sanitized and consent-aware)

Tsukiro persists progress and decides what to do with navigation requests. Yozora controls playback and its internal provider lifecycle.

Provider-specific debug payloads, signed source URLs, cookies, authorization headers, and raw upstream response bodies must never be forwarded through the general host event contract.

## 6. Runtime delivery and independent upgrades

The Runtime must be independently releasable from Tsukiro.

Target delivery model:
1. Tsukiro's stable bootstrap requests a small Yozora Runtime release manifest.
2. The manifest selects a named release channel (initially staging or stable), immutable runtime asset URLs, runtime version, supported host contract range, and integrity metadata.
3. The bootstrap loads the selected immutable Runtime bundle and stylesheet.
4. The Runtime loads/uses compatible Yozora Engine capabilities and its configured Worker endpoints.
5. New Runtime releases can be promoted or rolled back by changing the Yozora release manifest, without editing `watch.html`.

Requirements:
- Immutable versioned assets; never silently mutate a versioned URL.
- Explicit host-contract compatibility range.
- Integrity verification for runtime assets (SRI or an equivalent verified mechanism).
- A last-known-good pinned fallback release.
- A staging channel and a stable channel.
- Rollback by manifest promotion, not by editing Tsukiro.
- Runtime must not use `eval`, dynamically execute downloaded source text, or accept arbitrary executable URLs from host context.
- CSP/CORS and asset origins must be explicitly documented.
- Runtime release must be tested against the actual Tsukiro host contract before stable promotion.

The host should not need to know the Yozora Worker URL, proxy path, provider registry, provider order, or individual provider list. These are Yozora deployment/runtime configuration.

## 7. Provider and feature upgrade behavior

### Adding a provider
1. Investigate and validate the provider in Yozora Lab.
2. Implement and test its adapter in Yozora Engine/Worker.
3. Publish the provider through the Engine's normalized provider/capability interface.
4. Update the Runtime only if it needs a new generic presentation or capability behavior.
5. Release the compatible Yozora Engine/Runtime.
6. Tsukiro Watch Page remains unchanged.

### Adding a watch feature
Implement the feature in the Runtime and any required Engine API. If the host contract does not need to change, ship a new Runtime release and promote its manifest. Tsukiro Watch Page remains unchanged.

A host contract change is allowed only when a feature truly requires new application-owned context or an action only Tsukiro can perform. Such changes must be additive where possible and versioned.

## 8. Migration sequence

1. **Architecture baseline:** documented in this branch.
2. **Runtime contract:** implemented in Yozora WR-0/WR-1; staging loader and version-panel connection accepted by the user.
3. **Runtime facade:** implemented in Yozora WR-1.
4. **Runtime UI ownership:** implemented in Yozora WR-2. The Tsukiro page still contains its old UI and orchestration and has not yet been migrated.
5. **Host bootstrap (WR-4):** implement a feature-isolated host adapter, then migrate the watch page only after compatibility and staging acceptance.
6. **Compatibility harness (WR-5):** test multiple Runtime releases against the same unchanged Tsukiro host fixture.
7. **Staging acceptance:** verify discovery, provider selection, Sub/Dub, playback, failover, quality/audio/subtitles, resume/progress, episode navigation, diagnostics, offline/error states and rollback.
8. **Stable promotion:** only after all host acceptance gates; requires separate approval.

## 9. Acceptance criteria

The architecture is successful when all of the following are demonstrated:
- A new provider can be added and enabled without changing Tsukiro `watch.html`.
- A new watch control/feature can be released without changing Tsukiro `watch.html`.
- The same Tsukiro host fixture works with at least two compatible Runtime releases.
- Tsukiro progress persistence and episode identity remain correct.
- Runtime/Engine incompatibility is detected before playback starts and produces a controlled fallback/error.
- A broken Runtime release can be rolled back without a Tsukiro code change.
- No provider resolver or provider-specific URL logic remains in Tsukiro's Watch Page.
- The Runtime does not access Lab storage directly.

## 10. Explicit non-goals for this milestone

- No Watch Page implementation changes.
- No provider adapter changes.
- No production SDK/Runtime pin change.
- No Worker route or production Worker change.
- No migration of Tsukiro progress storage into Yozora.
- No merge into either default branch.
- No production pin, stable promotion, Worker route change or production deployment without separate approval.

## Related Yozora contract

The corresponding Engine-side contract and implementation roadmap live in Yozora Playback Engine:
`docs/YOZORA_WATCH_RUNTIME_CONTRACT.md`.


## Catalogue identity continuity

Provider discovery can refine the displayed title, but it must not rewrite Tsukiro's canonical route title, series identity, or episode identity. The adapter maintains the discovery display title separately from the host route identity. Navigation requests are accepted only when their `fromEpisodeId` matches the active host context. Episode bounds remain catalogue-owned metadata; neither Runtime nor adapter may guess them.


## Host-owned episode navigation contract — 2027-01-01

Episode navigation is a host capability, not a provider or Lab dependency. The Runtime emits `episode.navigation-requested`; the Tsukiro adapter forwards the request to the host-supplied `resolveEpisode({ direction, route, context })` catalogue resolver. The resolver returns the authoritative destination episode (including season and optional episode count). The adapter validates that the series identity is unchanged, updates its route and Continue Watching key, restores any saved destination position, and calls `runtime.updateContext(nextContext)` before notifying the host. This keeps the mounted page alive and gives Yozora the new canonical episode context.

The isolated fixture uses an explicit bounded catalogue resolver as a test double. A real Tsukiro watch-page integration must provide the resolver from its actual catalogue/episode model; it must not infer counts from provider discovery results or hardcode a series total. Without a resolver, the adapter retains its conservative bounded fallback and does not guess missing metadata.

Acceptance coverage exercises the Runtime navigation request through the adapter, host resolver, and Runtime context update. Browser acceptance against the real Tsukiro catalogue remains a separate gate.


## Episode-switch title continuity regression — 2027-01-01

The host adapter initializes its discovery-selection state only from a real catalogue title; the fixture now falls back to its known Frieren test route whenever the URL has no `title` parameter, including URLs containing unrelated query parameters. On episode changes, the adapter carries the selected discovery title into the new Runtime context before restoring and resolving the selected result. If no title has ever been selected, navigation is rejected before `updateContext()` so the currently playing episode is not torn down. Regression tests cover selected-title restoration and the no-title non-destructive failure path.


## Episode discovery serialization follow-up — 2027-01-01

Runtime `updateContext()` rebuilds the player/stream and its default lifecycle also starts a Watch UI auto-search. The host adapter separately restores the selected discovery title so it can await the result, select the exact title, and resolve the destination episode. Running both searches concurrently can race and leave the new episode in a loading state. During the synchronous context rebuild, the adapter now temporarily suppresses Runtime auto-search, restores the original setting immediately afterward, then performs exactly one awaited search and resolves the normalized exact-title match. A regression test verifies auto-search suppression/restoration and the single-search handoff. Title comparison normalizes case and punctuation while still requiring an exact normalized title match.


## Episode navigation discovery reuse — 2027-01-01

The host adapter first checks the Runtime's current discovery results after an episode context update. The Runtime preserves the previously selected provider identity across same-series episode changes, so the adapter can select that carried result and call `resolve()` directly. It performs title discovery only when the selected result is unavailable. This removes a redundant multi-source catalogue lookup from the common Next/Previous path while preserving a safe fallback. Automated coverage verifies that a previously selected title is reused and no second title search is issued during navigation.


## Latest WR-4 staging status — 2027-01-01

The isolated host-adapter fixture is deployed at https://0a5d037e.tsukiro-pr-preview.pages.dev/examples/watch-runtime-host-adapter-fixture.html. The user confirmed that the latest Runtime version is displayed, episode navigation works normally, and resume works during episode navigation; streaming playback and Sub/Dub had been confirmed earlier in the fixture. Tsukiro CI run [53120460497](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53120460497) passed all five jobs on Node 13.14.0/22 plus proxy-worker tests. Continue Watching resume/progress browser round-trip and the broader controls/provider-fallback/error matrix remain pending. The live Watch Page remains unchanged; no merge, production routing, stable promotion or Android changes are included.


## Documentation-refresh CI — 2027-01-01

The documentation/status refresh was checked by Unified system tests run [53120974376](https://github.com/alihaideromer-ux/Tsukiro-/actions/runs/53120974376). All five jobs passed: proxy-worker, host-adapter on Node 13.14.0 and Node 22, and playback-engine on both Node versions.


## Additional browser acceptance — 2027-01-01

The user has now confirmed that resume works during episode navigation in the latest staging host-adapter fixture. This closes the episode-navigation resume check. It does not yet verify Continue Watching restoration after refresh/re-entry, durable progress persistence across a fresh session, or completion cleanup.
