/* 错题笔记本 Service Worker —— 离线缓存核心 */
const CACHE_NAME = 'cuotiben-v3';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/base.css',
  './css/app.css',
  './vendor/katex/katex.min.css',
  './vendor/katex/katex.min.js',
  './vendor/katex/auto-render.min.js',
  './vendor/marked/marked.min.js',
  './vendor/chartjs/chart.umd.js',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './js/app.js',
  './js/router.js',
  './js/db.js',
  './js/store.js',
  './js/templates.js',
  './js/icons.js',
  './js/theme.js',
  './js/utils.js',
  './js/ui.js',
  './js/image.js',
  './js/markdown.js',
  './js/srs.js',
  './js/charts.js',
  './js/backup.js',
  './js/learning.js',
  './js/tts.js',
  './js/views/home.js',
  './js/views/editor.js',
  './js/views/detail.js',
  './js/views/notes.js',
  './js/views/noteEdit.js',
  './js/views/quiz.js',
  './js/views/review.js',
  './js/views/stats.js',
  './js/views/spell.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // 全部资源都在本地，无跨域

  // 页面导航：优先网络，离线时回退到缓存的 index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 静态资源：缓存优先，离线可用
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});