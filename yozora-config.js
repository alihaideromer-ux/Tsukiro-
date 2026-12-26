/* Tsukiro -> Yozora integration configuration.
 * Cloudflare Pages preview deployments use the dedicated staging Worker.
 * Other hosts retain the existing Worker until a production migration is approved.
 */
(function (window) {
  'use strict';

  var hostname = window.location.hostname;
  var isCloudflarePagesPreview = /\.tsukiro-pr-preview\.pages\.dev$/i.test(hostname);
  var legacyWorker = 'https://multi-provider-title-discovery-v1-yozora-hls-proxy.alihaideromer.workers.dev';
  var stagingWorker = 'https://yozora-hls-proxy-staging.alihaideromer.workers.dev';

  window.TSUKIRO_YOZORA_CONFIG = Object.freeze({
    sdk: {
      repository: 'alihaideromer-ux/Yozora-Playback-Engine',
      commit: '439a5bed1c71cadf238140c19257521ff6b12804'
    },
    worker: {
      baseUrl: isCloudflarePagesPreview ? stagingWorker : legacyWorker,
      environment: isCloudflarePagesPreview ? 'staging' : 'legacy-production',
      proxyPath: '/proxy/stream'
    }
  });
})(window);
