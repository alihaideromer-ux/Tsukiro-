# Tsukiro — Unified System

Tsukiro is the anime application. Its canonical playback infrastructure is maintained in this same repository under the Yozora packages and Worker.

## Repository layout

- `index.html`, `watch.html`: application and watch experience.
- `yozora-config.js`: one environment-aware Worker configuration boundary.
- `packages/yozora-playback/`: shared discovery, provider orchestration, HLS engine, recovery, subtitles, and diagnostics.
- `workers/yozora-proxy/`: Cloudflare Worker, provider adapters, HLS proxy, policy, and tests.
- `tools/yozora-lab/`: HLS Lab and staging workbenches, using the same source packages.
- `docs/`: architecture, migration inventory, and release gates.

## Core commands

- Engine tests: `npm run test:engine`
- Proxy tests: `npm run test:proxy` (Node.js 20+)
- All tests: `npm test`
- Proxy staging integration: `npm run test:proxy:integration`

## Provider policy

Playback order is MegaPlay → Xanime → AniNeko → AniZone → AnimeParadise. AniNeko and AniZone are Sub-only. AnimeGG is parked while its Worker resolver is investigated; AnimeParadise remains a deferred, currently non-working final fallback. Title discovery may use the faster streaming-catalogue and identity sources in parallel; discovery ranking does not change playback-provider order.

## Deployment safety

The checked-in Wrangler configuration targets the verified staging Worker. Tsukiro PR previews use that staging Worker; other hosts retain the existing legacy production Worker route. Production application and Worker deployments remain unchanged until the full staging checklist in `docs/RELEASE-CHECKLIST.md` passes and a separate rollout is approved.
