// Service worker: la app tiene que abrir el 22 por la mañana aunque no haya
// cobertura, pero sin quedarse anclada a una versión vieja.
//
// El código (HTML, JS, CSS) va a RED PRIMERO con respaldo en la copia guardada:
// así cada arranque trae lo último si hay internet, y sigue funcionando si no.
// Lo que no cambia —iconos y tipografías— va a copia primero, que es más rápido.

const VERSION = 'gordo-v6';
const PROPIOS = `${VERSION}-propios`;
const EXTERNOS = `${VERSION}-externos`;

const PORTADA = 'index.html';

const RECURSOS = [
  './',
  PORTADA,
  'css/estilos.css',
  'js/app.js',
  'js/premios.js',
  'js/formato.js',
  'js/billete.js',
  'js/modal.js',
  'js/almacen.js',
  'manifest.webmanifest',
  'decimos-iniciales.json',
  'icons/icono-192.png',
  'icons/icono-512.png',
];

// Si la red tarda más que esto, tiramos de la copia: el día 22 las redes van justas.
const ESPERA_MAXIMA = 3500;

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

const esCodigo = (url) => /\.(?:html|js|css|webmanifest|json)$/.test(url.pathname)
  || url.pathname.endsWith('/');

/** Pide a la red con un plazo; si falla o tarda, devuelve lo guardado. */
async function redPrimero(request, clave) {
  const guardado = await caches.match(clave || request);

  const conPlazo = new Promise((resolve, reject) => {
    const reloj = setTimeout(() => reject(new Error('plazo agotado')), ESPERA_MAXIMA);
    fetch(request).then(
      (res) => { clearTimeout(reloj); resolve(res); },
      (err) => { clearTimeout(reloj); reject(err); },
    );
  });

  try {
    const res = await conPlazo;
    if (res && res.ok) {
      const copia = res.clone();
      const cache = await caches.open(PROPIOS);
      await cache.put(clave || request, copia);
    }
    return res;
  } catch {
    if (guardado) return guardado;
    throw new Error('sin red y sin copia');
  }
}

async function copiaPrimero(request, nombreCache) {
  const guardado = await caches.match(request);
  if (guardado) return guardado;
  const res = await fetch(request);
  if (res && (res.ok || res.type === 'opaque')) {
    const cache = await caches.open(nombreCache);
    await cache.put(request, res.clone());
  }
  return res;
}

self.addEventListener('fetch', (ev) => {
  const { request } = ev;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const propio = url.origin === self.location.origin;

  if (request.mode === 'navigate') {
    ev.respondWith(
      redPrimero(request, PORTADA).catch(() => caches.match(PORTADA)),
    );
    return;
  }

  if (propio && esCodigo(url)) {
    ev.respondWith(redPrimero(request).catch(() => caches.match(request)));
    return;
  }

  ev.respondWith(
    copiaPrimero(request, propio ? PROPIOS : EXTERNOS).catch(() => caches.match(request)),
  );
});
