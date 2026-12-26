(function(window){'use strict';
var preview=/-git-|\.pages\.dev$|\.vercel\.app$/i.test(window.location.hostname);
window.TSUKIRO_YOZORA_CONFIG=Object.freeze({
 environment:preview?'staging':'production',
 worker:Object.freeze({baseUrl:preview?'https://yozora-hls-proxy-unified-staging.alihaideromer.workers.dev':'https://yozora-hls-proxy.alihaideromer.workers.dev',proxyPath:'/proxy/stream'})
});
})(window);
