# Yozora Playback Package

Canonical playback engine used by Tsukiro. Owns progressive title discovery, exact-match fast auto-selection, provider resolution and fallback, HLS playback/recovery, playback events, and deferred external subtitle loading.

Run tests with `npm test` from this directory.


## Provider health and circuit breaker

Load `src/provider-health.js` before `src/yozora-stream.js`. The orchestrator then tracks resolution and playback outcomes for MegaPlay, Xanime, AnimeDunya, AnimeGG, AniZone, and AnimeParadise without changing their configured order.

Three consecutive ordinary failures open a provider circuit with an exponential cooldown (up to 15 minutes). HTTP 401/403/410 receive a 5-minute blocked cooldown; HTTP 429 receives a 2-minute rate-limit cooldown. HTTP 404 is treated as an episode/title-level failure, not a provider-wide block. Expired circuits become half-open and can be retried. Local-storage persistence is optional and expires old records after 24 hours.

The app should call `reportPlaybackFailure(getCurrentProvider(), error)` when all source candidates from the current provider fail, and `reportPlaybackSuccess(getCurrentProvider())` when the video emits its first `playing` event. Inspect state with `getProviderHealth()`.


## AnimeDunya provider

AnimeDunya is a Sub-only direct-HLS fallback placed after Xanime. The browser-side orchestrator resolves a missing MAL ID through the existing Kitsu identity service, then sends only that MAL ID to the AnimeDunya Worker resolver. The provider Worker does not call AniList GraphQL. Identity lookup failures are kept separate from AnimeDunya provider health. The returned HLS manifest uses the existing Worker proxy, with media and subtitle hosts restricted to the `anime-dunya.com` domain family. Live playback must be confirmed against the staging Worker before considering the provider production-ready.
