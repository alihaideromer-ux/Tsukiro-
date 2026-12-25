/* Tsukiro PWA service worker.
   Cache only the application shell. Streaming, provider APIs, HLS manifests,
   media segments, subtitles and third-party resources always use the network. */
'use strict';

var CACHE_NAME = 'tsukiro-shell-v1';
var SHELL_FILES = [
  './index.html',
  './watch.html',
  './manifest.webmanifest',
  './icons/tsukiro.svg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(SHELL_FILES); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key.indexOf('tsukiro-shell-') === 0 && key !== CACHE_NAME) {
            return caches.delete(key);
          }
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      }).catch(function () {
        return caches.match(request, { ignoreSearch: true })
          .then(function (cached) {
            return cached || caches.match('./index.html');
          });
      })
    );
    return;
  }

  var path = url.pathname;
  var isShellFile = SHELL_FILES.some(function (file) {
    return path === new URL(file, self.registration.scope).pathname;
  });
  if (!isShellFile) return;

  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      });
    })
  );
});
