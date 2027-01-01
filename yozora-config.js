(function(window){'use strict';
var preview=/\.tsukiro-pr-preview\.pages\.dev$/i.test(window.location.hostname);
var stagingWorker='https://yozora-hls-proxy-staging.alihaideromer.workers.dev';
var productionWorker='https://yozora-hls-proxy.alihaideromer.workers.dev';
window.TSUKIRO_YOZORA_CONFIG=Object.freeze({
 environment:preview?'staging':'production',
 worker:Object.freeze({baseUrl:preview?stagingWorker:productionWorker,proxyPath:'/proxy/stream'})
});
})(window);
