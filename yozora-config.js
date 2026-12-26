/* Tsukiro -> Yozora integration configuration.
 * Vercel and Cloudflare Pages preview deployments use the dedicated staging Worker.
 * Non-preview deployments retain the existing Worker until production migration is approved.
 */
(function (window) {
  'use strict';

  var hostname = window.location.hostname;
  var isPreviewDeployment = /.vercel.app$/i.test(hostname) ||
    /-git-yozora-integration-boundary-v1/i.test(hostname) ||
    /.tsukiro-pr-preview.pages.dev$/i.test(hostname);
  var legacyWorker = 'https://multi-provider-title-discovery-v1-yozora-hls-proxy.alihaideromer.workers.dev';
  var stagingWorker = 'https://yozora-hls-proxy-staging.alihaideromer.workers.dev';

  window.TSUKIRO_YOZORA_CONFIG = Object.freeze({
    sdk: {
      repository: 'alihaideromer-ux/Yozora-Playback-Engine',
      commit: '439a5bed1c71cadf238140c19257521ff6b12804'
    },
    worker: {
      baseUrl: isPreviewDeployment ? stagingWorker : legacyWorker,
      environment: isPreviewDeployment ? 'staging' : 'legacy-production',
      proxyPath: '/proxy/stream'
    }
  });
})(window);
