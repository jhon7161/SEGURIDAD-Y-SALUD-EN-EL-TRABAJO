/*
 * Service worker mínimo para que el terminal de EPP sea instalable.
 * No cachea respuestas: evita servir versiones viejas de la SPA o de sus
 * assets durante el desarrollo y las actualizaciones.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Sin respondWith: el navegador sigue su flujo normal de red.
});
