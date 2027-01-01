(function(window){'use strict';
var stagingWorker='https://yozora-hls-proxy-staging.alihaideromer.workers.dev';
window.TSUKIRO_YOZORA_CONFIG=Object.freeze({
 environment:'staging',
 worker:Object.freeze({baseUrl:stagingWorker,proxyPath:'/proxy/stream'})
});
})(window);
