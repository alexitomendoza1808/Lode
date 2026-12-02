// Bitácora de Hierro: funciona sin internet, recibe las actualizaciones al abrirse con conexión y muestra el aviso diario.
const CACHE = 'bitacora-v3';
const ARCHIVOS = ['./', './index.html', './manifest.webmanifest', './icono-180.png', './icono-192.png', './icono-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // La página: primero la red (para recibir cambios), si no hay conexión, la copia guardada.
  if (req.mode === 'navigate' || req.url.endsWith('/index.html')) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copia)); }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  // Iconos y manifiesto: primero la copia guardada.
  e.respondWith(caches.match(req).then((r) => r || fetch(req)));
});

// Aviso diario: llega del servidor con el título y la frase ya preparados.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { b: e.data ? e.data.text() : '' }; }
  const titulo = d.t || 'Bitácora de Hierro';
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.b || '¡Hoy toca entrenar! 💪',
    icon: './icono-192.png',
    badge: './icono-192.png',
    tag: 'bitacora-aviso-diario',
    data: { url: './' }
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL('./', self.location.href).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      const abierta = cs.find((c) => c.url.startsWith(url));
      return abierta ? abierta.focus() : self.clients.openWindow(url);
    })
  );
});
