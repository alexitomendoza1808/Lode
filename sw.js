// LODE: abre al instante con la copia guardada, se actualiza en segundo plano y funciona sin internet.
// Dos cachés: la de la app (HTML, se renueva en cada versión) y la de medios (videos, imágenes y sonidos, que se conservan).
const APP = 'lode-app-v288';
const MEDIOS = 'lode-medios-v1';
// v279: './' fuera: era la misma página que './index.html' y se bajaba dos veces (la navegación ya responde con './index.html')
const ARCHIVOS_APP = ['./index.html', './legal.html', './legal-aceptar.js', './entrenador.js', './rutina.html', './rutina-link.js', './compartir.js', './manifest.webmanifest', './fondo-estrias.js', './estilo-glass.css', './adn-config.js', './adn-bienvenida.js', './inicio-hero.js', './secciones-datos.js', './tecnica.js', './academia.js', './juego.js', './secciones-lux.js', './secciones-lux.css', './pulido.css', './escritorio.css', './telefono.css', './escritorio.js', './pulido.js'];
const MEDIOS_LIGEROS = ['./icono-180.png', './icono-192.png', './icono-512.png', './icono-512-maskable.png', './pie.jpg', './liquida-h.jpg', './logo-lode-o.webp', './logo-letras-o.webp', './mapa-hombre.webp', './mapa-mujer.webp', './assets/3d/mapa_hombre_luz3.webp', './assets/3d/mapa_mujer_luz3.webp', './assets/3d/mapa_hombre_zonas.png', './assets/3d/mapa_mujer_zonas.png', './archivo-ancha.woff2', './montserrat.woff2', './unbounded-800.woff2', './portada-anim.jpg', './portada-anim.mp4', './gema-plata.png', './gema-oro.png', './gema-diamante.png', './gema4-plata.webp', './gema4-oro.webp', './gema4-diamante.webp',
  './metal.webp', './metal-interior.webp', './caja-saludo.webp', './caja-frase.webp', './boton-azul.webp', './boton-verde.webp', './luz-azul.webp', './luz-verde.webp',
  './avatar-masc.jpg', './avatar-fem.jpg', './avatar-unisex.jpg',
  './record-plata.jpg', './record-oro.jpg', './record-diamante.jpg'];
// v279: los videos de récord (1,6 MB, en los dos formatos) ya no se bajan al instalar: se guardan la primera vez que salen; mientras, se ve su póster.
const ES_MEDIO = /\.(mp4|jpg|jpeg|png|webp|mp3|vcf|woff2)(\?|$)/;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const app = await caches.open(APP);
    await app.addAll(ARCHIVOS_APP.map((u) => new Request(u, { cache: 'reload' })));
    const m = await caches.open(MEDIOS);
    await Promise.all(MEDIOS_LIGEROS.map(async (u) => { if (!(await m.match(u))) { try { await m.add(new Request(u, { cache: 'reload' })); } catch (err) { /* se guardará al usarse */ } } }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const m = await caches.open(MEDIOS);
    for (const k of await caches.keys()) {
      if (k === APP || k === MEDIOS) continue;
      // conservar los videos e imágenes que ya estaban guardados en versiones anteriores (no volver a descargarlos)
      const vieja = await caches.open(k);
      for (const req of await vieja.keys()) {
        if (ES_MEDIO.test(req.url) && !(await m.match(req.url))) { const r = await vieja.match(req); if (r) await m.put(req.url, r); }
      }
      await caches.delete(k);
    }
    for (const q of ['hombre', 'mujer']) await m.delete('./assets/3d/mapa_' + q + '_luz.webp'); // v267: las sustituyen las _luz3 (otro formato)
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // La página de instalación va siempre por internet (no es la app).
  if (req.mode === 'navigate' && /\/instalar(\.html)?\/?$/.test(new URL(req.url).pathname)) return;
  // v280: términos y aviso de privacidad (también dentro del marco de la app): copia guardada o internet, nunca la app.
  if (req.mode === 'navigate' && /\/legal(\.html)?\/?$/.test(new URL(req.url).pathname)) {
    e.respondWith(caches.match('./legal.html').then((g) => g || fetch(req)).catch(() => fetch(req)));
    return;
  }
  // v286: la rutina que alguien comparte por link se ve en su propia página, nunca en la app.
  if (req.mode === 'navigate' && /\/rutina(\.html)?\/?$/.test(new URL(req.url).pathname)) {
    e.respondWith(caches.match('./rutina.html').then((g) => g || fetch(req)).catch(() => fetch(req)));
    return;
  }
  // La página: se abre al instante con la copia guardada y se renueva en segundo plano.
  if (req.mode === 'navigate' || req.url.endsWith('/index.html')) {
    const red = fetch(req, { cache: 'no-store' }).then((res) => {
      if (res.ok) { const copia = res.clone(); caches.open(APP).then((c) => c.put('./index.html', copia)); }
      return res;
    });
    e.respondWith(caches.open(APP).then((c) => c.match('./index.html')).then((guardada) => guardada || red).catch(() => red));
    e.waitUntil(red.catch(() => {}));
    return;
  }
  // Videos: desde la copia guardada (por trozos, como los pide Safari); si aún no está, se reproduce desde internet al momento y se guarda aparte.
  if (/\.mp4(\?|$)/.test(req.url)) { e.respondWith(videoPorRangos(req, e)); return; }
  // El 3D (motor, avatares y sus formas de hombros y glúteos, .corr.bin) se pide solo al abrir un ejercicio y se guarda tras el primer uso.
  // v266: va en la caché de medios con su «?v=…»: actualizar la app no obliga a bajarlo otra vez si el 3D no cambió; al bajar una versión nueva se quita la vieja.
  // Igual con el mapa corporal 3D (mapa3d.js y sus cuerpos, assets/3d/mapa_*.bin): se pide al llegar al mapa.
  // El avatar anterior ya no existe: si lo pide una página de la v265 con un entreno en curso, recibe el nuevo (se puede quitar junto con ejercicio3d.js).
  if (/\/assets\/3d\/avatar\.glb$/.test(new URL(req.url).pathname)) { e.respondWith(modelo3d(new Request('./assets/3d/avatar_prueba.glb?v=261'))); return; }
  if (/\/(ejercicio3d(-v2)?\.js|assets\/3d\/avatar_(prueba|mujer)\.(glb|corr\.bin)|assets\/3d\/mapa_(hombre|mujer)\.bin|mapa3d\.js)$/.test(new URL(req.url).pathname)) { e.respondWith(modelo3d(req, e)); return; }
  // Imágenes, sonidos y demás: primero la copia guardada.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req).then((res) => {
    if (res.ok && /\/premium(-calculo)?\.js$/.test(new URL(req.url).pathname)) { const copia = res.clone(); caches.open(APP).then((c) => c.put(req.url.split('?')[0], copia)); } // Lode Premium: se guarda al usarlo, no al instalar
    if (res.ok && ES_MEDIO.test(req.url)) { const copia = res.clone(); caches.open(MEDIOS).then((c) => c.put(req.url.split('?')[0], copia)); }
    return res;
  })));
});

const bajando3d = new Map(); // v270: si el mismo archivo se pide dos veces a la vez (el adelanto y el entreno), baja una sola
async function modelo3d(req, evento) {
  const c = await caches.open(MEDIOS), ya = await c.match(req.url);
  if (ya) return ya;
  try {
    if (!bajando3d.has(req.url)) {
      const baja = fetch(req.url);
      bajando3d.set(req.url, baja);
      const guarda = baja.then(async (res) => {
        if (!res.ok) return;
        await c.put(req.url, res.clone());
        const ruta = new URL(req.url).pathname;
        for (const k of await c.keys()) if (k.url !== req.url && new URL(k.url).pathname === ruta) await c.delete(k);
      }).catch(() => {}).finally(() => bajando3d.delete(req.url));
      if (evento) evento.waitUntil(guarda); // que el teléfono no duerma al service worker antes de guardarlo
    }
    const res = await bajando3d.get(req.url);
    if (res.ok) return res.clone();
  } catch (err) { /* sin internet */ }
  return (await c.match(req.url, { ignoreSearch: true })) || Response.error(); // sin conexión: mejor el 3D de la versión anterior que nada
}

const enMemoria = new Map();
// Aviso diario: llega del servidor con el título y la frase ya preparados.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { b: e.data ? e.data.text() : '' }; }
  const titulo = d.t || 'LODE';
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.b || '¡Hoy toca entrenar! 💪',
    icon: './icono-192.png',
    badge: './icono-192.png',
    tag: d.tag || 'lode-aviso-diario',
    data: { url: typeof d.u === 'string' && d.u.startsWith('./') ? d.u : './' }
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL('./', self.location.href).href;
  const destino = new URL((e.notification.data && e.notification.data.url) || './', self.location.href).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      const abierta = cs.find((c) => c.url.startsWith(url));
      if (!abierta) return self.clients.openWindow(destino);
      if (destino !== url) abierta.postMessage({ tipo: 'abrir', url: destino });
      return abierta.focus();
    })
  );
});

const bajandoVideo = new Map(), falloVideo = new Map(); // v282: tras un fallo, 10 min sin volver a bajarlo entero (se sirve directo de internet)
async function videoPorRangos(req, evento) {
  const url = req.url.split('?')[0];
  const c = await caches.open(MEDIOS);
  let res = await c.match(url);
  if (!res) {
    // v279: sin copia, se baja UNA vez completo y se responde desde ella. Antes se pedía por trozos a internet y, a la vez, entero
    // para guardarlo: cada video se bajaba dos veces la primera vez. Los videos tienen póster, así que esperar un momento no se nota.
    if (Date.now() - (falloVideo.get(url) || 0) < 600000) return fetch(req);
    let descarga = bajandoVideo.get(url);
    if (!descarga) {
      descarga = fetch(url).then((r) => { if (!r.ok) throw new Error('video ' + r.status); return c.put(url, r); }).finally(() => bajandoVideo.delete(url));
      bajandoVideo.set(url, descarga);
      if (evento) evento.waitUntil(descarga.catch(() => {}));
    }
    try { await descarga; res = await c.match(url); } catch (err) { falloVideo.set(url, Date.now()); /* sin señal o error: directo de internet */ }
    if (!res) return fetch(req);
  }
  const rango = req.headers.get('range');
  if (!rango) return res;
  // el video leído se guarda en memoria para responder rápido a los trozos que pide Safari
  if (!enMemoria.has(url)) enMemoria.set(url, res.arrayBuffer());
  let buf;
  try { buf = await enMemoria.get(url); } catch (err) { enMemoria.delete(url); return fetch(req); } // v282: si falla, no se queda atorado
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
