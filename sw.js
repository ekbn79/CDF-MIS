/* Service worker: caches the app shell so web, mobile and USSD pages open offline.
   API calls always go to the network (the store queues changes while offline). */
var CACHE = 'cdf-lgmis-v5';
var SHELL = ['./', 'index.html', 'mobile.html', 'ussd.html', 'manifest.webmanifest', 'assets/css/app.css', 'assets/css/mobile.css', 'assets/img/icon.svg', 'assets/img/coat-of-arms.jpg', 'assets/img/icon-192.png',
  'assets/js/config.js', 'assets/js/sha256.js', 'assets/js/seed.js', 'assets/js/engine.js', 'assets/js/simulate.js', 'assets/js/national.js', 'assets/js/national-ui.js', 'assets/js/store.js', 'assets/js/ui.js', 'assets/js/forms.js', 'assets/js/capture.js', 'assets/js/uat.js', 'assets/js/app.js', 'assets/js/mobile.js', 'assets/js/ussd.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.indexOf('/api/') >= 0) return;
  e.respondWith(fetch(e.request).then(function (r) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return r; }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); }); }));
});
