// Service Worker - Taxi Romontois v2
const CACHE_NAME = 'taxi-romontois-v2';
const ASSETS = [
    './',
    './index.html',
    './style.css',
    './app.js',
    './manifest.json',
    './LogoTAXI_Romontois_fond%20transparent.png',
    './icons/icon-192x192.png',
    './icons/icon-512x512.png'
];

// Pré-cache des fichiers à l'installation
self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return cache.addAll(ASSETS);
        })
    );
    self.skipWaiting();
});

// Nettoyage des anciens caches
self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(
                keys.filter(function (k) { return k !== CACHE_NAME; })
                    .map(function (k) { return caches.delete(k); })
            );
        })
    );
    self.clients.claim();
});

// Stratégie : cache d'abord, réseau en fallback
self.addEventListener('fetch', function (event) {
    // Ne pas mettre en cache les CDN (jspdf, xlsx) : réseau d'abord pour eux
    if (event.request.url.includes('cdnjs.cloudflare.com')) {
        event.respondWith(
            fetch(event.request).then(function (response) {
                var clone = response.clone();
                caches.open(CACHE_NAME).then(function (cache) {
                    cache.put(event.request, clone);
                });
                return response;
            }).catch(function () {
                return caches.match(event.request);
            })
        );
        return;
    }

    // Fichiers locaux : cache d'abord
    event.respondWith(
        caches.match(event.request).then(function (cached) {
            return cached || fetch(event.request).then(function (response) {
                var clone = response.clone();
                caches.open(CACHE_NAME).then(function (cache) {
                    cache.put(event.request, clone);
                });
                return response;
            });
        })
    );
});
