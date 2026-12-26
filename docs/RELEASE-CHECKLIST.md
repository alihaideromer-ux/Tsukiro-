# Unified staging release checklist

- [ ] Engine unit tests pass on Node 13.14.0 and Node 22.
- [ ] Proxy unit tests pass on Node 20+.
- [ ] Proxy integration smoke passes against the staging Worker.
- [ ] Worker health, title search, identity resolution, HLS master/child playlist, byte-range segment, CORS, and redirect behavior pass.
- [ ] Japanese/native title discovery returns a verified title identity.
- [ ] MegaPlay resolves a known-playable title and plays video/audio.
- [ ] Xanime fallback plays video/audio.
- [ ] AnimeParadise fallback is verified or explicitly marked unavailable without breaking other providers.
- [ ] Sub/dub selection, HLS quality, audio tracks, subtitles, resume, and continue-watching persistence pass.
- [ ] Startup timing confirms discovery → source → metadata → first frame.
- [ ] HLS Lab and app use the same package and Worker contract.
- [ ] Production app and Worker remain unchanged until a separately approved release.
