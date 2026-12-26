/* Tsukiro -> Yozora integration configuration.
 * Keep this file as the single source of truth for the SDK pin and Worker host.
 * Values intentionally preserve the currently deployed watch-page behavior.
 */
(function (window) {
  'use strict';

  var isVercelPreview = /\\.vercel\\.app$/i.test(window.location.hostname) || /-git-yozora-integration-boundary-v1/i.test(window.location.hostname);\n  var legacyWorker = 'https://multi-provider-title-discovery-v1-yozora-hls-proxy.alihaideromer.workers.dev';\n  var stagingWorker = 'https://yozora-hls-proxy-staging.alihaideromer.workers.dev';\n\n  window.TSUKIRO_YOZORA_CONFIG = Object.freeze({
    sdk: {
      repository: 'alihaideromer-ux/Yozora-Playback-Engine',
      commit: 'b207789ad10e9a27084b38113263a20e1321860a'
    },
    worker: {
      baseUrl: isVercelPreview ? stagingWorker : legacyWorker,\n      environment: isVercelPreview ? 'staging' : 'legacy-production',
      proxyPath: '/proxy/stream'
    }
  });
})(window);
