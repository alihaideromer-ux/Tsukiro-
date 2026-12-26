/* Tsukiro -> Yozora integration configuration.
 * Keep this file as the single source of truth for the SDK pin and Worker host.
 * Values intentionally preserve the currently deployed watch-page behavior.
 */
(function (window) {
  'use strict';

  window.TSUKIRO_YOZORA_CONFIG = Object.freeze({
    sdk: {
      repository: 'alihaideromer-ux/Yozora-Playback-Engine',
      commit: 'b207789ad10e9a27084b38113263a20e1321860a'
    },
    worker: {
      baseUrl: 'https://multi-provider-title-discovery-v1-yozora-hls-proxy.alihaideromer.workers.dev',
      proxyPath: '/proxy/stream'
    }
  });
})(window);
