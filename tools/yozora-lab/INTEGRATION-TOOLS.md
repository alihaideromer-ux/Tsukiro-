# Yozora integration preview tools

These standalone tools are part of the unified `unified-system-v1` branch.

- `embed-adapter.html` — classify and test direct HLS, direct video, and external embed URLs through the optional Embed Source Adapter.
- `customization-studio.html` — experiment with the ArtPlayer appearance and controls while keeping the playback engine unchanged.

Both tools load the canonical modules directly from `packages/yozora-playback/src/`. No duplicate `src/` copy or Pages build-time copy is required.

These pages are isolated development tools. They do not change Tsukiro or any production Worker. The staging proxy smoke workflow is manual-only and targets the isolated `yozora-hls-proxy-unified-staging` Worker through `YOZORA_WORKER_BASE`.
