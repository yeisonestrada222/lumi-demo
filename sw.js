/* Lumi · service worker — siempre la última versión, sin caché bloqueante.
   Estrategia "red primero" para el documento HTML: estando en línea trae
   siempre el código recién publicado (evita los ~10 min de caché de GitHub
   Pages); sin conexión, sirve la última copia guardada. */
const CACHE = 'lumi-rt-v1';

self.addEventListener('install', () => {
  self.skipWaiting();               // activa la versión nueva de inmediato
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();      // toma el control de las pestañas abiertas
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;   // solo mismo origen

  const isDoc = req.mode === 'navigate'
    || (req.headers.get('accept') || '').includes('text/html')
    || url.pathname.endsWith('.html')
    || url.pathname.endsWith('/');

  if (!isDoc) return;                 // el resto usa el comportamiento por defecto

  e.respondWith((async () => {
    try {
      // 'no-store': ignora la caché HTTP del navegador y pide la versión fresca
      const fresh = await fetch(req, { cache: 'no-store' });
      const cache = await caches.open(CACHE);
      cache.put(req, fresh.clone());  // guarda copia solo para uso sin conexión
      return fresh;
    } catch (err) {
      const cached = await caches.match(req);
      return cached || Response.error();
    }
  })());
});
