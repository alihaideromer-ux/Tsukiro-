# Unified architecture

## Ownership

- Tsukiro owns catalogue UI, title/episode navigation, watch progress, and user preferences.
- Yozora Playback owns progressive title discovery, exact-match fast auto-selection, provider identity mapping, provider resolution/fallback, HLS playback/recovery, subtitles, and playback diagnostics.
- Yozora Proxy owns upstream provider requests, URL/host policy, CORS, HLS playlist rewriting, and media delivery.
- Yozora Lab is a development/test surface that consumes the same playback package and proxy contract.

## Runtime flow

1. The app loads the local Yozora scripts from `packages/yozora-playback/src`.
2. `yozora-config.js` selects the verified Yozora staging Worker for Tsukiro Cloudflare Pages PR previews. All other hosts retain the existing legacy Tsukiro Worker until a production migration is separately approved.
3. The stream orchestrator performs discovery and provider resolution. Discovery results may stream progressively; exact high-confidence matches can auto-select early.
4. Provider resolution follows MegaPlay → Xanime → AnimeParadise.
5. The player SDK owns HLS, track selection, recovery, resume-seek handling, and source failover. Tsukiro observes events and persists viewing progress.
6. All upstream provider and media requests pass through the Worker in `workers/yozora-proxy`.

## Single-source rule

Do not fork provider logic into the page or Lab. Changes belong in the package/Worker and must be exercised by both app and Lab through their public interfaces.

## Deployment boundary

- The checked-in Wrangler configuration targets the staging Worker only.
- Cloudflare Pages is the preview target.
- No production Worker or Tsukiro production routing change is included in this consolidation branch.
