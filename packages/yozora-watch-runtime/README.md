# Tsukiro Yozora Watch Runtime Host Adapter

This package is the host-owned boundary between Tsukiro and the independently released Yozora Watch Runtime.

## Ownership

Tsukiro supplies:
- Route context from the existing watch URL parameters.
- Stable series and episode identity.
- Resume position read from the existing Continue Watching store.
- Route/navigation authority.
- Durable Continue Watching writes.

Yozora supplies:
- Watch UI, title discovery, provider selection, source resolution, playback controls and recovery.
- Runtime asset versions and SRI metadata.
- Environment-specific Worker/proxy routing through the Yozora channel pointer.

The adapter must not receive workerBase, proxyBase, provider order, resolver URLs, or raw provider source URLs from Tsukiro.

## Load and mount

Load this adapter after the host's runtime configuration is available. The host must pin the bootstrap loader's SHA-384 value in reviewed configuration.

Example:

    <script src="/packages/yozora-watch-runtime/tsukiro-host-adapter.js"></script>
    <script>
    TsukiroYozoraHostAdapter.mount({
      target: '#yozora-watch-root',
      runtimeConfig: {
        channel: 'staging',
        manifestUrl: 'https://yozora-watch-runtime-staging.alihaideromer.workers.dev/channels/staging.json',
        loaderUrl: 'https://yozora-watch-runtime-staging.alihaideromer.workers.dev/bootstrap/yozora-watch-loader.js',
        loaderIntegrity: 'sha384-[PINNED-BUILD-DIGEST]',
        loaderVersion: '1.1.0'
      }
    });
    </script>

The adapter validates the Runtime distribution host, channel, loader path, loader version and SRI format. The release loader resolves the proxy Worker from the Yozora-owned channel pointer; the host does not supply it.

## Host events

- playback.progress: persists the normalized position and duration.
- playback.resume-applied: releases the resume guard after the player confirms the seek.
- diagnostic.summary with category resume and code resume-failed: releases the guard after a failed seek.
- playback.ended: persists or removes the record using the existing 92% completion threshold.
- discovery.selected: updates the display title used in the existing progress record key when no TMDB ID is present.
- episode.navigation-requested: invokes the optional onNavigate callback or dispatches tsukiro:episode-navigation-requested. The host remains responsible for route changes.

Events from another series or episode are ignored. The Runtime emits sanitized, versioned events; raw source URLs and upstream credentials are not persisted.

## Continue Watching compatibility

Storage key: tsukiro_continue_watching_v1

The existing record fields are preserved: key, tmdbId, title, season, episode, episodeName, poster, position, duration, updatedAt. The adapter preserves the 5-second Runtime progress throttle, resume-restoration guard, 92% completion removal, and 20-record cap.

## Candidate fixture

Use examples/watch-runtime-host-adapter-fixture.html to exercise the adapter against staging. It is diagnostic only: its integrity metadata is fetched from the same distribution origin. A production host must pin the loader SRI digest in reviewed source/configuration.

The live watch.html and yozora-config.js are deliberately unchanged until the fixture passes browser acceptance.
