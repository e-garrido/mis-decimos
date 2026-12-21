// Service worker: la app tiene que abrir el 22 por la mañana aunque no haya cobertura.

const VERSION = 'gordo-v4';
const PROPIOS = `${VERSION}-propios`;
const EXTERNOS = `${VERSION}-externos`;

const RECURSOS = [
  './',
  'index.html',
  'css/estilos.css',
  'js/app.js',
  'js/premios.js',
  'js/formato.js',
  'js/billete.js',
  'js/modal.js',
  'js/almacen.js',
  'manifest.webmanifest',
  'icons/icono-192.png',
  'icons/icono-512.png',
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(PROPIOS)
      .then((c) => c.addAll(RECURSOS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(
        claves.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (ev) => {
  const { request } = ev;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const propio = url.origin === self.location.origin;

  // Navegaciones: red primero, y si no hay, la copia guardada.
  if (request.mode === 'navigate') {
    ev.respondWith(
      fetch(request)
        .then((res) => {
          const copia = res.clone();
          caches.open(PROPIOS).then((c) => c.put('index.html', copia));
          return res;
        })
        .catch(() => caches.match('index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }

  // Todo lo demás: copia guardada primero, y de fondo se refresca.
  ev.respondWith(
    caches.match(request).then((guardado) => {
      const desdeRed = fetch(request)
        .then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copia = res.clone();
            caches.open(propio ? PROPIOS : EXTERNOS).then((c) => c.put(request, copia));
          }
          return res;
        })
        .catch(() => guardado);
      return guardado || desdeRed;
    }),
  );
});
