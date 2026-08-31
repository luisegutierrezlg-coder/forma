/**
 * FORMA — service worker.
 *
 * Objetivo: después de la primera carga, la app funciona SIN INTERNET.
 * Entrenar nunca puede depender de la conexión.
 *
 * Estrategia: cache-first para el shell (todo es estático y versionado),
 * con actualización en segundo plano. Los datos de la usuaria NO pasan por
 * aquí: viven en IndexedDB, en su dispositivo.
 */

const CACHE = 'forma-v1';

const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './src/app.js',
  './src/types.js',
  './src/config/program.js',
  './src/config/copy.js',
  './src/engine/loads.js',
  './src/engine/progression.js',
  './src/engine/calibration.js',
  './src/engine/fatigue.js',
  './src/engine/substitutions.js',
  './src/engine/quickWorkout.js',
  './src/engine/missedWorkouts.js',
  './src/engine/program.js',
  './src/engine/barbellTransition.js',
  './src/engine/session.js',
  './src/engine/planner.js',
  './src/data/db.js',
  './src/data/repositories.js',
  './src/data/migrations.js',
  './src/ui/dom.js',
  './src/ui/media.js',
  './src/ui/onboarding.js',
  './src/ui/home.js',
  './src/ui/workout.js',
  './src/ui/progress.js',
  './src/ui/settings.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // addAll falla entero si un archivo falla; añadimos uno a uno para que un
    // recurso opcional ausente no rompa la instalación.
    await Promise.all(SHELL.map((url) => cache.add(url).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navegación: si no hay red, servimos el shell cacheado.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch {
        const cache = await caches.open(CACHE);
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) {
      // Refresco silencioso para la próxima visita.
      fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone());
      }).catch(() => null);
      return cached;
    }
    try {
      const response = await fetch(request);
      if (response.ok) cache.put(request, response.clone());
      return response;
    } catch {
      return Response.error();
    }
  })());
});
