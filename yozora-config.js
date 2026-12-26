/* Tsukiro -> Yozora integration configuration.
 * Vercel preview deployments use the dedicated staging Worker.
 * Non-preview deployments retain the existing Worker until production migration is approved.
 */
(function (window) {
  'use strict';

  var isVercelPreview = /.vercel.app$/i.test(window.location.hostname) ||
    /-git-yozora-integration-boundary-v1/i.test(window.location.hostname);
  var legacyWorker = 'https://multi-provider-title-discovery-v1-yozora-hls-proxy.alihaideromer.workers.dev';
  var stagingWorker = 'https://yozora-hls-proxy-staging.alihaideromer.workers.dev';

  window.TSUKIRO_YOZORA_CONFIG = Object.freeze({
    sdk: {
      repository: 'alihaideromer-ux/Yozora-Playback-Engine',
      commit: 'b207789ad10e9a27084b38113263a20e1321860a'
    },
    worker: {
      baseUrl: isVercelPreview ? stagingWorker : legacyWorker,
      environment: isVercelPreview ? 'staging' : 'legacy-production',
      proxyPath: '/proxy/stream'
    }
  });
})(window);
