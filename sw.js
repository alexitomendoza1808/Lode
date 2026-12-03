// LODE: funciona sin internet, recibe las actualizaciones al abrirse con conexión y muestra el aviso diario.
const CACHE = 'lode-v13';
const ARCHIVOS = ['./', './index.html', './manifest.webmanifest', './icono-180.png', './icono-192.png', './icono-512.png', './icono-512-maskable.png', './bienvenida.jpg', './inicio.jpg', './pie.jpg', './metal.webp', './metal-interior.webp', './caja-saludo.webp', './caja-frase.webp', './boton-azul.webp', './boton-verde.webp', './luz-azul.webp', './luz-verde.webp', './entrada.mp3', './record.mp3'];

// El video de bienvenida se guarda según el teléfono: HEVC (iPhone/iPad/Mac) o H.264 (los demás).
const APPLE = /iPhone|iPad|Macintosh/.test(self.navigator.userAgent);
const VIDEO = APPLE ? './bienvenida-hevc.mp4' : './bienvenida.mp4';
const VIDEO_INICIO = APPLE ? './inicio-hevc.mp4' : './inicio.mp4';
const VIDEO_PIE = APPLE ? './pie-hevc.mp4' : './pie.mp4';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.concat([VIDEO, VIDEO_INICIO, VIDEO_PIE]))).then(() => self.skipWaiting()));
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
      fetch(req, { cache: 'no-store' }) // siempre la versión más nueva, sin copias intermedias
        .then((res) => {
          if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copia)); }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  // Video de bienvenida: desde la copia guardada, respondiendo por trozos (Safari pide el video por rangos).
  if (req.url.endsWith('.mp4')) { e.respondWith(videoPorRangos(req)); return; }
  // Iconos, imágenes y manifiesto: primero la copia guardada.
  e.respondWith(caches.match(req).then((r) => r || fetch(req)));
});

// Aviso diario: llega del servidor con el título y la frase ya preparados.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { b: e.data ? e.data.text() : '' }; }
  const titulo = d.t || 'LODE';
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.b || '¡Hoy toca entrenar! 💪',
    icon: './icono-192.png',
    badge: './icono-192.png',
    tag: 'lode-aviso-diario',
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

async function videoPorRangos(req) {
  const c = await caches.open(CACHE);
  let res = await c.match(req.url, { ignoreSearch: true });
  if (!res) {
    try {
      res = await fetch(req.url);
      if (res.ok) await c.put(req.url, res.clone()); else return res;
    } catch (err) { return fetch(req); }
  }
  const rango = req.headers.get('range');
  if (!rango) return res;
  const buf = await res.arrayBuffer();
  const total = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(rango);
  let ini = 0, fin = total - 1;
  if (m && m[1]) { ini = +m[1]; if (m[2]) fin = Math.min(+m[2], total - 1); }
  else if (m && m[2]) { ini = Math.max(0, total - +m[2]); }
  if (ini > fin || ini >= total) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + total } });
  return new Response(buf.slice(ini, fin + 1), {
    status: 206,
    headers: { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes ' + ini + '-' + fin + '/' + total, 'Content-Length': String(fin - ini + 1), 'Accept-Ranges': 'bytes' }
  });
}
