(function(window){'use strict';
var preview=/\.tsukiro-pr-preview\.pages\.dev$/i.test(window.location.hostname);
var stagingWorker='https://yozora-hls-proxy-staging.alihaideromer.workers.dev';
var legacyProductionWorker='https://multi-provider-title-discovery-v1-yozora-hls-proxy.alihaideromer.workers.dev';
window.TSUKIRO_YOZORA_CONFIG=Object.freeze({
 environment:preview?'staging':'legacy-production',
 worker:Object.freeze({baseUrl:preview?stagingWorker:legacyProductionWorker,proxyPath:'/proxy/stream'})
});
})(window);
