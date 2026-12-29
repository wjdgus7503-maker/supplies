/* 비품확인 PWA — 서비스 워커
 * 네트워크 우선(Network First): 온라인일 때는 항상 최신 화면을 받아오고,
 * 오프라인일 때만 캐시로 띄웁니다. (index.html 을 고쳐 다시 올리면 새로 설치 없이 바로 반영)
 * Apps Script API(script.google.com · googleusercontent.com) 응답은 절대 가로채거나 캐시하지 않습니다.
 */
var CACHE_NAME = 'supplies-check-v1';
var CORE_ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(CORE_ASSETS).catch(function () { /* 일부 파일이 없어도 설치 진행 */ });
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  /* 다른 출처는 절대 캐시하지 않음 — Apps Script API(script.google.com, googleusercontent.com 등)는
     여기서 그대로 통과시켜 브라우저가 직접 서버와 통신하게 둡니다. */
  if (url.origin !== self.location.origin) return;
  if (url.hostname === 'script.google.com' || url.hostname.indexOf('googleusercontent.com') >= 0) return;

  event.respondWith(
    fetch(req)
      .then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); }).catch(function () {});
        }
        return res;
      })
      .catch(function () {
        return caches.match(req).then(function (hit) {
          if (hit) return hit;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('오프라인 상태입니다.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        });
      })
  );
});
