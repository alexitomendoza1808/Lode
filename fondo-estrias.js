/* ==========================================================================
   LODE · Fondo de vidrio estriado con luz detrás (sustituye al cilindro de cuerdas)
   - Luces azules (y alguna roja) muy difusas detrás de un vidrio de estrías verticales.
   - Las luces viven en la PÁGINA, no en la pantalla: al deslizar, las de arriba se quedan
     atrás y abajo aparecen otras nuevas (cada tramo de página tiene las suyas, siempre distintas).
   - Al tocar, la luz se aparta del dedo (un hueco suave que se cierra al soltar).
   - Ligero: las luces se pintan en un lienzo diminuto y el vidrio son unas cuantas copias
     estiradas de ese lienzo; en reposo se dibuja pocas veces por segundo.
   ========================================================================== */
(function () {
  'use strict';
  var CFG = {
    sinEstriasEn: 'en-inicio', // en Inicio solo los brillos: arriba ya está el video de la entrada
    fondo: '#020308',
    tramo: 640,               // px de página por cada grupo de luces nuevas
    parallax: 0.55,           // las luces se mueven a esta fracción del desplazamiento (profundidad)
    estria: 20,               // ancho de cada estría del vidrio (px)
    lente: 2.1,               // cuánto «encoge» cada estría lo que hay detrás (refracción)
    radioDedo: 160,           // px alrededor del dedo de los que se aparta la luz
    brilloAbajo: .62,         // intensidad de los brillos en la parte negra (sin estrías)
    fundeDesde: .32,          // el vidrio estriado empieza a difuminarse a esta fracción de la primera pantalla…
    fundeHasta: .72,          // …y desaparece aquí (abajo queda negro liso con brillos)
    fpsReposo: 0,             // v222: 0 = en reposo el fondo queda quieto (solo se mueve al tocar o deslizar).
                              // Redibujarlo obliga al teléfono a recalcular el desenfoque de todos los cristales encima:
                              // era lo que más trababa la app. Pon 24 para que las luces vuelvan a flotar solas.
    dprMax: 1                 // v222: resolución del lienzo (las luces ya son difusas; 1 = 4 veces menos píxeles que 2)
  };

  var lienzo = document.getElementById('fondoEstrias');
  if (!lienzo) { lienzo = document.createElement('canvas'); lienzo.id = 'fondoEstrias'; lienzo.className = 'fondo-estrias'; lienzo.setAttribute('aria-hidden', 'true'); document.body.insertBefore(lienzo, document.body.firstChild); }
  var ctx = lienzo.getContext('2d');
  document.documentElement.style.backgroundColor = CFG.fondo;
  var quieto = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  var ESC = 6;                                   // las luces se pintan a 1/6 de resolución (ya son difusas)
  var luz = document.createElement('canvas'), lc = luz.getContext('2d');
  var W = 0, H = 0, dpr = 1;

  // azar con semilla: cada tramo de página tiene siempre sus propias luces
  function azar(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  // solo azul eléctrico y rojo LODE (sin los azules pálidos que se veían verdosos)
  var COLORES = [[30, 64, 255], [58, 100, 255], [255, 40, 56]];
  var cache = {};
  function lucesDe(k) {
    if (cache[k]) return cache[k];
    var l = [], n = 2 + (azar(k * 3.1) > .55 ? 1 : 0);
    for (var i = 0; i < n; i++) {
      var s = k * 17 + i * 5.3, r = azar(s + 4);
      var esRojo = (k >= 1 && i === k % 2) || r < .22;   // en la parte negra hay un brillo rojo en cada tramo
      var col = esRojo ? COLORES[2] : COLORES[Math.floor(azar(s + 5) * 2)];
      l.push({ x: azar(s), y: k * CFG.tramo + azar(s + 1) * CFG.tramo, rx: .45 + azar(s + 2) * .55, ry: .22 + azar(s + 3) * .3,
        c: col, a: esRojo ? .62 : .42 + azar(s + 6) * .28, f: azar(s + 7) * 6.28, inc: (azar(s + 8) - .5) * .9 });
    }
    return (cache[k] = l);
  }

  function medir() {
    dpr = Math.min(CFG.dprMax || 1, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
    lienzo.style.width = W + 'px'; lienzo.style.height = H + 'px';
    luz.width = Math.ceil(W / ESC) + 2; luz.height = Math.ceil(H / ESC) + 2;
    // sombreado de una estría: cantos oscuros y un filo de luz, como vidrio acanalado
    var F = Math.max(1, Math.round(CFG.estria * dpr)), p = document.createElement('canvas'); p.width = F; p.height = 1;
    var g = p.getContext('2d'), gr = g.createLinearGradient(0, 0, F, 0);
    gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.16, 'rgba(0,0,0,.18)'); gr.addColorStop(.34, 'rgba(255,255,255,.07)');
    gr.addColorStop(.42, 'rgba(255,255,255,.015)'); gr.addColorStop(.78, 'rgba(0,0,0,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.6)');
    g.fillStyle = gr; g.fillRect(0, 0, F, 1);
    sombraE = ec.createPattern(p, 'repeat');

    pedir(true);
  }

  // dedos: la luz se aparta de ellos
  var dedos = {}, fuerza = 0, ultimaToque = 0;
  // v210: en el «estudio» del entreno en vivo el fondo es el del avatar: este lienzo se oculta y no se dibuja
  function oculto() { return document.hidden || document.body.classList.contains('estudio'); }
  // v222: con una hoja abierta encima (búsqueda, perfiles, catálogo…) el fondo apenas se ve: se queda quieto
  function tapado() { return document.body.classList.contains('con-hoja') || document.body.classList.contains('recortando'); }
  document.addEventListener('pointerdown', function (e) { if (tapado()) return; dedos[e.pointerId] = { x: e.clientX, y: e.clientY }; ultimaToque = performance.now(); pedir(); }, { passive: true });
  document.addEventListener('pointermove', function (e) { if (dedos[e.pointerId]) { dedos[e.pointerId].x = e.clientX; dedos[e.pointerId].y = e.clientY; ultimaToque = performance.now(); pedir(); } }, { passive: true });
  ['pointerup', 'pointercancel'].forEach(function (n) { document.addEventListener(n, function (e) { var d = dedos[e.pointerId]; if (d) { delete dedos[e.pointerId]; soltados.push({ x: d.x, y: d.y }); } pedir(); }, { passive: true }); });
  var soltados = [], huecos = [];   // huecos: {x, y, s} que se abren al tocar y se cierran solos al soltar

  function dibujar(t) {
    var sy = window.scrollY * CFG.parallax, seg = t / 1000;
    // 1) luces (lienzo pequeño)
    lc.globalCompositeOperation = 'source-over'; lc.fillStyle = CFG.fondo; lc.fillRect(0, 0, luz.width, luz.height);
    lc.globalCompositeOperation = 'lighter';
    var k0 = Math.floor((sy - CFG.tramo) / CFG.tramo), k1 = Math.floor((sy + H + CFG.tramo) / CFG.tramo);
    var activos = []; for (var id in dedos) activos.push(dedos[id]);
    for (var k = k0; k <= k1; k++) {
      var ls = lucesDe(k);
      for (var i = 0; i < ls.length; i++) {
        var L = ls[i];
        // cada luz flota a su ritmo: va y viene de lado, sube y baja, y respira (crece y se apaga un poco)
        var vel = .16 + (L.f % 1) * .12, x = (L.x + Math.sin(seg * vel + L.f) * .16 + Math.sin(seg * vel * 2.3 + L.f * 3) * .04) * W, y = L.y - sy + Math.cos(seg * vel * .8 + L.f) * 80;
        var resp = 1 + Math.sin(seg * vel * 1.7 + L.f * 2) * .14;
        // la luz se hace a un lado del dedo (solo un empujón suave)
        for (var j = 0; j < huecos.length; j++) {
          var hq = huecos[j], dx = x - hq.x, dy = y - hq.y, d = Math.sqrt(dx * dx + dy * dy) || 1, q = Math.max(0, 1 - d / (W * .9));
          x += dx / d * q * 120 * hq.s; y += dy / d * q * 80 * hq.s;
        }
        var rx = L.rx * W * resp, ry = L.ry * CFG.tramo * resp, ang = L.inc + Math.sin(seg * vel * .6 + L.f) * .35;
        lc.save(); lc.translate(x / ESC, y / ESC); lc.rotate(ang); lc.scale(rx / ESC, ry / ESC);
        var g = lc.createRadialGradient(0, 0, 0, 0, 0, 1), c = L.c;
        var al = L.a * (.8 + .2 * resp / 1.14); g.addColorStop(0, 'rgba(' + c + ',' + al.toFixed(3) + ')'); g.addColorStop(.45, 'rgba(' + c + ',' + (al * .42).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + c + ',0)');
        lc.fillStyle = g; lc.fillRect(-1, -1, 2, 2); lc.restore();
      }
    }
    // hueco suave donde está el dedo
    lc.globalCompositeOperation = 'destination-out';
    for (j = 0; j < huecos.length; j++) {
      var h = huecos[j], r = CFG.radioDedo / ESC, hg = lc.createRadialGradient(h.x / ESC, h.y / ESC, 0, h.x / ESC, h.y / ESC, r);
      hg.addColorStop(0, 'rgba(0,0,0,' + (.92 * h.s).toFixed(3) + ')'); hg.addColorStop(.55, 'rgba(0,0,0,' + (.5 * h.s).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = hg; lc.fillRect(h.x / ESC - r, h.y / ESC - r, r * 2, r * 2);
    }
    lc.globalCompositeOperation = 'source-over';

    // 2) abajo: negro liso con los brillos difusos moviéndose detrás (sin estrías)
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = CFG.fondo; ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.globalAlpha = CFG.brilloAbajo; ctx.drawImage(luz, 0, 0, luz.width - 2, luz.height - 2, 0, 0, lienzo.width, lienzo.height); ctx.globalAlpha = 1;

    // 3) arriba (la pantalla con la que entras a cada pestaña): el vidrio estriado, que se difumina a media pantalla
    var y0 = (H * CFG.fundeDesde - window.scrollY) * dpr, y1 = (H * CFG.fundeHasta - window.scrollY) * dpr;
    if (y1 > 0 && !document.body.classList.contains(CFG.sinEstriasEn)) {
      var F = CFG.estria, n = Math.ceil(W / F) + 1, sw = F * CFG.lente / ESC, alto = Math.min(lienzo.height, Math.ceil(y1));
      if (estr.width !== lienzo.width || estr.height !== lienzo.height) { estr.width = lienzo.width; estr.height = lienzo.height; }
      ec.globalCompositeOperation = 'source-over'; ec.clearRect(0, 0, estr.width, alto); ec.imageSmoothingEnabled = true;
      // cada estría muestra, encogida, una franja más ancha de lo que hay detrás
      for (i = 0; i < n; i++) {
        var cx = (i + .5) * F, sx = cx / ESC - sw / 2;
        sx = Math.max(0, Math.min(luz.width - sw, sx));
        ec.drawImage(luz, sx, 0, sw, (luz.height - 2) * alto / lienzo.height, Math.round(i * F * dpr), 0, Math.ceil(F * dpr) + 1, alto);
      }
      ec.fillStyle = sombraE; ec.fillRect(0, 0, estr.width, alto);
      var m = ec.createLinearGradient(0, y0, 0, y1);
      m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(.5, 'rgba(0,0,0,.55)'); m.addColorStop(1, 'rgba(0,0,0,0)');
      ec.globalCompositeOperation = 'destination-in'; ec.fillStyle = m; ec.fillRect(0, 0, estr.width, alto);
      ctx.drawImage(estr, 0, 0, estr.width, alto, 0, 0, estr.width, alto);
    }
  }
  var estr = document.createElement('canvas'), ec = estr.getContext('2d'), sombraE = null, grano = null;

  var raf = 0, ultimo = 0, scrollYPrev = -1, tReloj = 0, tPrevio = 0, sucio = true;
  function cuadro(t) {
    raf = 0;
    if (oculto()) { tPrevio = 0; return; }
    if (tapado() && !sucio) { tPrevio = 0; return; }
    // abrir / cerrar los huecos de los dedos con suavidad
    var dedosV = []; for (var id in dedos) dedosV.push(dedos[id]);
    var moviendo = dedosV.length > 0 || soltados.length > 0;
    huecos = huecos.filter(function (h) { return h.s > .01; });
    dedosV.forEach(function (d, i) {
      var h = huecos[i] && huecos[i].vivo ? huecos[i] : null;
      if (!h) { h = { x: d.x, y: d.y, s: 0, vivo: true }; huecos.splice(i, 0, h); }
      h.x += (d.x - h.x) * .35; h.y += (d.y - h.y) * .35; h.s += (1 - h.s) * .16;
    });
    huecos.forEach(function (h, i) { if (i >= dedosV.length) { h.vivo = false; h.s *= .9; if (h.s > .01) moviendo = true; } });
    soltados = [];
    var sc = window.scrollY !== scrollYPrev; scrollYPrev = window.scrollY;
    // reloj propio: solo avanza mientras el fondo se mueve, así las luces no «saltan» al volver a tocar
    if (tPrevio) tReloj += Math.min(50, t - tPrevio);
    tPrevio = t;
    var reposo = CFG.fpsReposo > 0 && !quieto.matches && !tapado();
    var intervalo = (moviendo || sc || sucio) ? 0 : (reposo ? 1000 / CFG.fpsReposo : Infinity);
    if (t - ultimo >= intervalo - 2 || sc) { ultimo = t; sucio = false; dibujar(quieto.matches ? 0 : tReloj); }
    if (moviendo || sc || reposo) raf = requestAnimationFrame(cuadro);
    else tPrevio = 0;
  }
  function pedir(ya) { if (ya) { ultimo = 0; sucio = true; } if (!raf && !oculto()) raf = requestAnimationFrame(cuadro); }

  window.addEventListener('resize', medir);
  window.addEventListener('scroll', function () { pedir(); }, { passive: true });
  document.addEventListener('visibilitychange', function () { pedir(true); });
  new MutationObserver(function () { pedir(true); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  medir();
  var BASE = COLORES;
  // Lode Premium: colores de las luces según el tema ([azul, azul claro, rojo]); null = los de LODE
  function colores(l) { COLORES = l || BASE; cache = {}; pedir(true); }
  window.LODE_FONDO = { medir: medir, colores: colores };
})();
