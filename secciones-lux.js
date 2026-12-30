/* LODE · Secciones visuales de ENTRENO y NUTRICIÓN (un solo componente para las dos).
   Estilo: negro con rayas de luz azul y roja, retícula fina, cristal, objetos de metal líquido hechos con SVG.
   Uso en el HTML:  <div data-lx-hero="entreno"></div>  …  <div data-lx-resto="entreno"></div>
   Datos: secciones-datos.js (window.LODE_SECCIONES). Estilos: secciones-lux.css.
   Animaciones sin librerías (la app funciona sin internet): CSS + IntersectionObserver. Respeta «reducir movimiento». */
(function () {
  'use strict';
  const reducido = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = new Intl.NumberFormat('es');

  /* ---------- Metal líquido (SVG): degradados azul / violeta / rojo con brillos blancos ---------- */
  let nId = 0;
  function metal(id) {
    return '<defs>' +
      '<linearGradient id="' + id + 'm" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#05060a"/><stop offset=".18" stop-color="#1E6BFF"/><stop offset=".3" stop-color="#cfe0ff"/>' +
      '<stop offset=".42" stop-color="#3a1f7a"/><stop offset=".6" stop-color="#FF2D3D"/><stop offset=".72" stop-color="#ffd2d6"/>' +
      '<stop offset=".84" stop-color="#5b0d18"/><stop offset="1" stop-color="#05060a"/></linearGradient>' +
      '<linearGradient id="' + id + 'o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1d26"/><stop offset="1" stop-color="#030305"/></linearGradient>' +
      '<radialGradient id="' + id + 's" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#1E6BFF" stop-opacity=".55"/><stop offset=".6" stop-color="#FF2D3D" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '</defs>';
  }
  // Arco grande del hero: un tubo curvo de metal líquido
  function arco() {
    const id = 'lxa' + (++nId);
    return '<svg class="lx-arco3d" viewBox="0 0 400 260" aria-hidden="true">' + metal(id) +
      '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a0b12"/><stop offset=".22" stop-color="#1E6BFF"/><stop offset=".38" stop-color="#e9f0ff"/><stop offset=".5" stop-color="#2a1458"/><stop offset=".66" stop-color="#FF2D3D"/><stop offset=".78" stop-color="#ffe0e3"/><stop offset="1" stop-color="#0a0b12"/></linearGradient>' +
      '<ellipse cx="200" cy="236" rx="190" ry="26" fill="url(#' + id + 's)"/>' +
      '<path d="M40 250 C40 110 120 40 200 40 C280 40 360 110 360 250" fill="none" stroke="#020203" stroke-width="64" stroke-linecap="round"/>' +
      '<path d="M40 250 C40 110 120 40 200 40 C280 40 360 110 360 250" fill="none" stroke="url(#' + id + 'b)" stroke-width="58" stroke-linecap="round"/>' +
      '<path d="M40 250 C40 110 120 40 200 40 C280 40 360 110 360 250" fill="none" stroke="url(#' + id + 'm)" stroke-width="30" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M58 238 C62 126 128 62 200 60 C272 62 338 126 342 238" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M30 250 C30 100 118 26 200 26" fill="none" stroke="#9fc0ff" stroke-width="1.4" opacity=".55"/>' +
      '<path d="M200 26 C282 26 370 100 370 250" fill="none" stroke="#ff9aa4" stroke-width="1.4" opacity=".55"/>' +
      '</svg>';
  }
  // Iconos «3D»: la forma se extruye hacia atrás (capas oscuras) y el frente es de metal con un filo de luz
  const FORMAS = {
    flecha: 'M24 70 L54 40 L41 40 L41 26 L76 26 L76 61 L62 61 L62 48 L33 79 Z',
    check: 'M18 52 L33 37 L45 50 L69 22 L84 37 L45 80 Z',
    pesa: 'M10 40h10v20H10z M21 32h11v36H21z M33 45h34v10H33z M68 32h11v36H68z M80 40h10v20H80z',
    llama: 'M50 12 C64 30 76 42 76 60 C76 76 64 88 50 88 C36 88 24 76 24 60 C24 47 32 40 37 29 C42 40 46 44 50 47 C50 34 47 24 50 12 Z',
    diana: 'M50 14 a36 36 0 1 0 .1 0 Z M50 28 a22 22 0 1 1 -.1 0 Z M50 41 a9 9 0 1 0 .1 0 Z',
    macros: 'M46 18 A34 34 0 1 0 82 54 L46 54 Z M54 12 A34 34 0 0 1 88 46 L54 46 Z',
    calendario: 'M14 22h20v20H14z M40 22h20v20H40z M66 22h20v20H66z M14 48h20v20H14z M40 48h20v20H40z M66 48h20v20H66z M14 74h20v12H14z M40 74h20v12H40z',
    bloques: 'M12 58 L44 40 L76 58 L44 76 Z M44 76 L76 58 L76 70 L44 88 Z M12 58 L44 76 L44 88 L12 70 Z M40 24 L72 8 L94 22 L62 38 Z M62 38 L94 22 L94 34 L62 50 Z'
  };

  /* ---------- Media rueda líquida (réplica con código del video de la entrada): un cuerpo oscuro y brillante que se deforma
     despacio, con luz roja y azul que recorre su canto y brillos de color por dentro ---------- */
  function liquido(cv) {
    const ctx = cv.getContext('2d'); if (!ctx) return;
    let W = 0, H = 0, d = 1, visible = false, raf = 0, prev = 0, t = Math.random() * 40;
    const N = 132, px = new Float32Array(N + 1), py = new Float32Array(N + 1), ang = new Float32Array(N + 1);
    const medir = () => {
      const r = cv.getBoundingClientRect(); d = Math.min(2, window.devicePixelRatio || 1);
      const nw = Math.round(r.width * d), nh = Math.round(r.height * d);
      if (nw && nh && (nw !== cv.width || nh !== cv.height)) { cv.width = nw; cv.height = nh; }
      W = cv.width; H = cv.height;
    };
    const ROJO = [255, 58, 44], AZUL = [52, 112, 255];
    function contorno() {
      const cx = W / 2 + Math.sin(t * .23) * W * .02, base = H * 1.0, Rx = W * .43, Ry = H * .84, giro = Math.sin(t * .17) * .06;
      for (let i = 0; i <= N; i++) {
        const th = Math.PI + (i / N) * Math.PI; // de izquierda (abajo) a derecha pasando por arriba
        const c = Math.cos(th), sn = Math.sin(th);
        const ex = Math.sign(c) * Math.pow(Math.abs(c), .62), ey = -Math.pow(Math.abs(sn), .62);   // casi un cuadrado redondeado
        const k = 1 + .055 * Math.sin(2 * th + t * .5) + .04 * Math.sin(3 * th - t * .71 + 1.3) + .025 * Math.sin(5 * th + t * .93);
        let x = ex * Rx * k, y = ey * Ry * k * (1 + .06 * Math.sin(t * .31 + th));
        const xr = x * Math.cos(giro) - y * Math.sin(giro), yr = x * Math.sin(giro) + y * Math.cos(giro);
        px[i] = cx + xr; py[i] = base + yr; ang[i] = i / N;
      }
      return { cx, base, Rx, Ry };
    }
    function camino() {
      ctx.beginPath(); ctx.moveTo(px[0], H + 4); ctx.lineTo(px[0], py[0]);
      for (let i = 1; i <= N; i++) ctx.lineTo(px[i], py[i]);
      ctx.lineTo(px[N], H + 4); ctx.closePath();
    }
    const brillo = (u) => { // luces que recorren el canto
      let b = .16;
      const p1 = .5 + .42 * Math.sin(t * .37), p2 = .5 + .45 * Math.sin(t * .29 + 2.1), p3 = (t * .045) % 1;
      [[p1, 1.35], [p2, 1.1], [p3, .9]].forEach(([p, f]) => { const x = 1 - Math.min(1, Math.abs(u - p) * 4.2); if (x > 0) b += f * x * x * x; });
      return Math.min(1.5, b);
    };
    let cambio = true; if ('ResizeObserver' in window) new ResizeObserver(() => { cambio = true; }).observe(cv);
    function pintar() {
      if (cambio || !W) { medir(); cambio = !('ResizeObserver' in window); } if (!W) return; // v273: se mide solo al cambiar de tamaño
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      const g = contorno();
      // cuerpo oscuro y brillante
      camino();
      const cuerpo = ctx.createLinearGradient(0, g.base - g.Ry, 0, H);
      cuerpo.addColorStop(0, 'rgba(40,24,26,.95)'); cuerpo.addColorStop(.3, 'rgba(9,8,12,.94)'); cuerpo.addColorStop(1, 'rgba(3,3,6,.9)');
      ctx.fillStyle = cuerpo; ctx.fill();
      // brillos de color por dentro (rojo y azul que se mueven despacio)
      ctx.save(); camino(); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
      const manchas = [
        [g.cx + g.Rx * (-.5 + .25 * Math.sin(t * .21)), g.base - g.Ry * (.42 + .12 * Math.sin(t * .33)), g.Rx * .34, AZUL, .46, .62],
        [g.cx + g.Rx * (.62 + .18 * Math.sin(t * .17 + 2.4)), g.base - g.Ry * (.5 + .15 * Math.cos(t * .27)), g.Rx * .3, ROJO, .5, .55],
        [g.cx + g.Rx * .3 * Math.cos(t * .13 + 1), g.base - g.Ry * .78, g.Rx * .5, ROJO, .16, 1.4]
      ];
      manchas.forEach(([x, y, r, c, a, sx]) => {   // brillos alargados, como reflejos dentro del vidrio
        ctx.save(); ctx.translate(x, y); ctx.scale(sx, 1.25 / Math.max(.6, sx));
        const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        rg.addColorStop(0, 'rgba(' + c + ',' + a + ')'); rg.addColorStop(.45, 'rgba(' + c + ',' + (a * .4) + ')'); rg.addColorStop(1, 'rgba(' + c + ',0)');
        ctx.fillStyle = rg; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
      });
      // reflejo interior: un segundo canto más tenue, un poco hacia dentro
      ctx.lineCap = 'round'; ctx.lineWidth = 1.2 * d;
      for (let i = 1; i <= N; i++) {
        const u = ang[i], b = brillo(1 - u) * .35; if (b < .08) continue;
        const m = .5 + .5 * Math.sin(u * 5 - t * .4), c = m > .5 ? ROJO : AZUL;
        ctx.strokeStyle = 'rgba(' + c + ',' + (b * .7).toFixed(3) + ')'; ctx.beginPath();
        ctx.moveTo(g.cx + (px[i - 1] - g.cx) * .9, g.base + (py[i - 1] - g.base) * .9 + 6 * d); ctx.lineTo(g.cx + (px[i] - g.cx) * .9, g.base + (py[i] - g.base) * .9 + 6 * d); ctx.stroke();
      }
      ctx.restore();
      // canto iluminado: halo ancho, línea de color y núcleo blanco donde hay más luz
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = 1; i <= N; i++) {
        const u = ang[i], b = brillo(u);
        const m = .5 + .5 * Math.sin(u * 3.1 + t * .35), r = ROJO[0] * m + AZUL[0] * (1 - m), gg = ROJO[1] * m + AZUL[1] * (1 - m), bb = ROJO[2] * m + AZUL[2] * (1 - m);
        const col = (r | 0) + ',' + (gg | 0) + ',' + (bb | 0);
        ctx.beginPath(); ctx.moveTo(px[i - 1], py[i - 1]); ctx.lineTo(px[i], py[i]);
        ctx.lineWidth = 11 * d; ctx.strokeStyle = 'rgba(' + col + ',' + (b * .16).toFixed(3) + ')'; ctx.stroke();
        ctx.lineWidth = 2.8 * d; ctx.strokeStyle = 'rgba(' + col + ',' + Math.min(1, b * .85).toFixed(3) + ')'; ctx.stroke();
        if (b > .5) { ctx.lineWidth = 1.2 * d; ctx.strokeStyle = 'rgba(255,236,220,' + Math.min(1, (b - .5) * 1.2).toFixed(3) + ')'; ctx.stroke(); }
      }
      // se funde hacia abajo
      ctx.globalCompositeOperation = 'destination-out';
      const f = ctx.createLinearGradient(0, g.base - g.Ry * .35, 0, H);
      f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.fillStyle = f; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    function bucle(ahora) {
      raf = 0; if (!visible || document.hidden) return;
      const dt = prev ? Math.min(.1, (ahora - prev) / 1000) : 0;
      if (!prev || (dt >= 1 / 32 && (window.LODE_PC || !document.documentElement.classList.contains('desplazando')))) { prev = ahora; t += dt; pintar(); }   // ~30 cuadros por segundo
      raf = requestAnimationFrame(bucle);
    }
    const seguir = () => { if (reducido) { pintar(); return; } if (visible && !document.hidden && !raf) { prev = 0; raf = requestAnimationFrame(bucle); } };
    if ('IntersectionObserver' in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; seguir(); }, { rootMargin: '60px 0px' }).observe(cv);
    else { visible = true; seguir(); }
    document.addEventListener('visibilitychange', seguir);
    pintar();
  }

  function icono3d(forma, clase) {
    const id = 'lxi' + (++nId), d = FORMAS[forma] || FORMAS.check;
    let capas = '';
    for (let k = 7; k >= 1; k--) capas += '<path d="' + d + '" transform="translate(' + (k * .9) + ' ' + (k * 1.2) + ')" fill="url(#' + id + 'o)" fill-rule="evenodd"/>';
    return '<svg class="' + (clase || 'lx-ico3d') + '" viewBox="0 0 100 100" aria-hidden="true">' + metal(id) +
      '<ellipse cx="54" cy="92" rx="34" ry="6" fill="url(#' + id + 's)"/>' + capas +
      '<path d="' + d + '" fill="url(#' + id + 'm)" fill-rule="evenodd"/>' +
      '<path d="' + d + '" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".9" fill-rule="evenodd"/></svg>';
  }
  // icono de puntos para las métricas
  const PUNTOS = '<svg class="lx-mini" viewBox="0 0 14 14" aria-hidden="true">' +
    [2, 7, 12].map((y, j) => [2, 7, 12].map((x, i) => '<circle cx="' + x + '" cy="' + y + '" r="1.5" opacity="' + ((i + j) % 2 ? .45 : 1) + '"/>').join('')).join('') + '</svg>';
  const ETQ = (t) => '<p class="lx-etq2"><i aria-hidden="true"><b></b><b></b><b></b></i>' + esc(t) + '</p>';

  /* ---------- Plantillas ---------- */
  function htmlHero(c, d) {
    const letras = Array.from(d.palabra).map((l, i) => '<span style="--i:' + i + '">' + esc(l) + '</span>').join('');
    return '<section class="lx-s lx-hero2' + (d.nav ? '' : ' lx-solo') + '" aria-label="' + esc(d.palabra) + '">' +
      (d.nav ? '<nav class="lx-nav" aria-label="Secciones">' + d.nav.map((n) => '<a href="#' + n[1] + '-' + c + '" class="lx-pildora">' + esc(n[0]) + '</a>').join('') + '</nav>' : '') +
      '<h2 class="lx-gigante" aria-label="' + esc(d.palabra) + '"><span class="lx-gig-in" aria-hidden="true">' + letras + '</span></h2>' +
      '<div class="lx-obj lx-liq" data-lx-perezoso="liquido"></div>' +
      (d.hueco ? '<div class="lx-frase2 lx-vidrio2 lx-hueco"></div>' :
        d.frase ? '<p class="lx-frase2 lx-vidrio2">' + esc(d.frase.texto) + ' <b>' + esc(d.frase.fuerte) + '</b></p>' : '') +
      '</section>';
  }
  function htmlResto(c, d, solo) {
    const g = d.grid, f = d.fases, s = d.stats, x = s.destacado;
    const max = Math.max(s.de, s.a) || 1;
    const partes = {
      // B) cuadrícula
      lxGrid: '<section class="lx-s lx-bloque lx-grid-b" id="lxGrid-' + c + '">' +
        '<div class="lx-rayas suave" aria-hidden="true"></div>' +
        '<div class="lx-cen">' + ETQ(g.etiqueta) + '<h3 class="lx-tit2 lx-rev">' + esc(g.titulo) + '</h3></div>' +
        '<div class="lx-tiles">' + g.tiles.map((t, i) => '<div class="lx-tile lx-rev" style="--i:' + i + '">' + esc(t) + '</div>').join('') + '</div>' +
      '</section>',
      // C) 4 tarjetas escalonadas
      lxFases: '<section class="lx-s lx-bloque lx-fases" id="lxFases-' + c + '">' +
        '<div class="lx-fases-cab">' + ETQ(f.etiqueta) + '<h3 class="lx-tit2 lx-rev">' + esc(f.titulo) + '</h3><p class="lx-lado lx-rev">' + esc(f.lado) + '</p></div>' +
        '<div class="lx-tarjetas">' + f.tarjetas.map((t, i) =>
          '<article class="lx-tarj lx-rev' + (i === f.tarjetas.length - 1 ? ' destacada' : '') + '" style="--i:' + i + '">' +
          '<div class="lx-tarj-ico" data-lx-perezoso="' + esc(t.icono) + '"></div>' +
          '<h4>' + esc(t.titulo) + '</h4><p>' + esc(t.texto) + '</p></article>').join('') + '</div>' +
      '</section>',
      // D) estadísticas
      lxStats: '<section class="lx-s lx-stats" id="lxStats-' + c + '">' +
        '<div class="lx-st-izq lx-rev">' + ETQ(s.etiqueta) +
          '<h3 class="lx-tit2 escalon"><span>' + esc(s.titulo[0]) + '</span><span>' + esc(s.titulo[1]) + '</span></h3>' +
          '<p class="lx-pildora fina">' + esc(s.pildora) + '</p>' +
          '<p class="lx-dea">de <b data-lx-cuenta="' + s.de + '">0</b>' + esc(s.sufijo) + ' a <b data-lx-cuenta="' + s.a + '">0</b>' + esc(s.sufijo) + '<small>' + esc(s.descripcion) + '</small></p>' +
          '<div class="lx-barras">' +
            '<div class="lx-barra antes" style="--h:' + (s.de / max) + '"><span>' + s.de + esc(s.sufijo) + '</span><i></i></div>' +
            '<div class="lx-barra ahora" style="--h:' + (s.a / max) + '"><span>' + s.a + esc(s.sufijo) + '</span><i></i></div>' +
            '<p class="lx-delta"><b>▲ ' + esc(s.delta) + '</b>' + esc(s.deltaTexto) + '</p>' +
          '</div>' +
          '<ul class="lx-metricas">' + s.metricas.map((m) => '<li>' + PUNTOS + '<b data-lx-cuenta="' + m.n + '" data-lx-suf="' + esc(m.sufijo || '') + '">0</b><span>' + esc(m.texto) + '</span></li>').join('') + '</ul>' +
        '</div>' +
        '<div class="lx-st-der lx-rev" style="--i:1">' +
          '<div class="lx-tags">' + x.tags.map((t, i) => '<span class="lx-pildora' + (i ? ' fina' : ' roja') + '">' + esc(t) + '</span>').join('') + '</div>' +
          '<p class="lx-pildora fina blanca">' + esc(x.etiqueta) + '</p>' +
          '<p class="lx-numero"><b data-lx-cuenta="' + x.numero + '">0</b></p>' +
          '<p class="lx-st-txt">' + esc(x.texto) + '</p>' +
          '<div class="lx-st-obj" data-lx-perezoso="bloques"></div>' +
          '<button type="button" class="lx-pildora roja lx-vermas" data-lx-accion="' + esc(x.accion || '') + '" data-lx-sec="' + c + '">' + esc(x.boton) + '</button>' +
        '</div>' +
      '</section>'
    };
    return solo ? partes[solo] || '' : partes.lxGrid + partes.lxFases + partes.lxStats;
  }

  /* ---------- Animaciones: aparecer al hacer scroll, contadores y barras ---------- */
  function contar(b) {
    const fin = +b.dataset.lxCuenta || 0, suf = b.dataset.lxSuf || '';
    if (reducido) { b.textContent = fmt.format(fin) + suf; return; }
    const t0 = performance.now(), dur = 1400;
    const paso = (t) => { const x = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - x, 3); b.textContent = fmt.format(Math.round(fin * e)) + suf; if (x < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  }
  function perezoso(el) { // los objetos «3D» se crean solo cuando están por verse
    const q = el.dataset.lxPerezoso; delete el.dataset.lxPerezoso;
    if (q === 'liquido') { const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); el.append(cv); liquido(cv); return; }
    el.innerHTML = q === 'arco' ? arco() : icono3d(q, q === 'bloques' ? 'lx-bloques3d' : 'lx-ico3d');
  }
  const obs = 'IntersectionObserver' in window ? new IntersectionObserver((ents) => {
    ents.forEach((en) => {
      const el = en.target;
      // v171: al salir de la pantalla se reinicia, así la animación vuelve a salir cada vez que regresas
      if (en.intersectionRatio < .12 && en.isIntersecting && en.intersectionRect.height < innerHeight * .3) return; // v274: asoma un poco: ni entra ni se reinicia
      if (!en.isIntersecting) { if (el.offsetParent && el.classList.contains('lx-visto')) { el.classList.remove('lx-visto'); el.querySelectorAll('[data-lx-cuenta]').forEach((b) => { b.textContent = '0'; }); } return; }
      if (el.dataset.lxPerezoso) perezoso(el);
      if (el.classList.contains('lx-visto')) return;
      el.classList.add('lx-visto');
      el.querySelectorAll('[data-lx-cuenta]').forEach(contar);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: [0, .12] }) : null;

  function vigilar(raiz) {
    raiz.querySelectorAll('.lx-hero2, .lx-rev, .lx-stats, [data-lx-perezoso]').forEach((el) => {
      if (obs) obs.observe(el); else { if (el.dataset.lxPerezoso) perezoso(el); el.classList.add('lx-visto'); el.querySelectorAll('[data-lx-cuenta]').forEach(contar); }
    });
  }
  // la palabra gigante ocupa todo el ancho
  function ajustarGigante(raiz) {
    raiz.querySelectorAll('.lx-gigante').forEach((h) => {
      const cs = getComputedStyle(h), w = h.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); if (w <= 0) return;
      const s = h.querySelector('.lx-gig-in'); s.style.fontSize = '100px';
      const ancho = s.getBoundingClientRect().width || 1; s.style.fontSize = Math.floor(100 * w * .98 / ancho * 10) / 10 + 'px';
    });
  }

  function pintar(c) {
    const d = window.LODE_SECCIONES && LODE_SECCIONES[c]; if (!d) return;
    document.querySelectorAll('[data-lx-hero="' + c + '"]').forEach((h) => {
      // v181: el recuadro de cristal guarda controles reales de la app (se mueven, no se copian: siguen funcionando igual)
      const antes = h.querySelector('.lx-hueco'), guardados = antes ? [...antes.childNodes] : null;
      h.innerHTML = htmlHero(c, d);
      const hueco = h.querySelector('.lx-hueco');
      if (hueco) (guardados || (d.hueco || []).map((id) => document.getElementById(id)).filter(Boolean)).forEach((n) => hueco.append(n));
      vigilar(h); ajustarGigante(h);
    });
    // v168: los bloques ya no van en la pestaña; se abren en un recuadro flotante desde las píldoras
    document.querySelectorAll('[data-lx-resto="' + c + '"]').forEach((r) => { r.innerHTML = ''; });
  }

  /* ---------- v168 · Recuadro flotante (cristal líquido, sin animación) con el bloque de cada píldora ---------- */
  let modal = null, volverA = null;
  function cerrarModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true; modal.querySelector('.lx-modal-cont').innerHTML = '';
    document.documentElement.classList.remove('lx-modal-abierto');
    if (volverA && volverA.focus) volverA.focus({ preventScroll: true });
  }
  function abrirModal(c, bloque, origen) {
    const d = window.LODE_SECCIONES && LODE_SECCIONES[c]; if (!d) return;
    if (!modal) {
      modal = document.createElement('div'); modal.className = 'lx-modal'; modal.hidden = true;
      modal.innerHTML = '<div class="lx-modal-caja" role="dialog" aria-modal="true"><button type="button" class="lx-modal-x" aria-label="Cerrar">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg></button>' +
        '<div class="lx-modal-cont"></div></div>';
      document.body.append(modal);
      modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('.lx-modal-x')) cerrarModal(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarModal(); });
    }
    const cont = modal.querySelector('.lx-modal-cont');
    cont.innerHTML = htmlResto(c, d, bloque);
    const nombre = origen ? origen.textContent.trim() : '';
    modal.querySelector('.lx-modal-caja').setAttribute('aria-label', nombre ? nombre.charAt(0).toUpperCase() + nombre.slice(1) : d.palabra);
    // todo visible al instante: sin aparecer, sin contadores animados
    cont.querySelectorAll('[data-lx-perezoso]').forEach(perezoso);
    cont.querySelectorAll('.lx-rev, .lx-stats, .lx-s').forEach((el) => el.classList.add('lx-visto'));
    cont.querySelectorAll('[data-lx-cuenta]').forEach((b) => { b.textContent = fmt.format(+b.dataset.lxCuenta || 0) + (b.dataset.lxSuf || ''); });
    volverA = origen; modal.hidden = false; cont.scrollTop = 0;
    document.documentElement.classList.add('lx-modal-abierto');
    modal.querySelector('.lx-modal-x').focus({ preventScroll: true });
  }

  function iniciar() {
    ['entreno', 'nutricion', 'graficas'].forEach(pintar);
    window.addEventListener('resize', () => ajustarGigante(document));
    // al mostrarse la pestaña (estaba oculta) se ajusta la palabra
    if ('ResizeObserver' in window) { const ro = new ResizeObserver(() => ajustarGigante(document)); document.querySelectorAll('[data-lx-hero]').forEach((h) => ro.observe(h)); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ajustarGigante(document));
    // navegación de píldoras: desplazamiento suave a cada bloque
    document.addEventListener('click', (e) => {
      if (e.target.closest('.lx-modal .lx-vermas')) { cerrarModal(); return; }
      const a = e.target.closest('.lx-nav a'); if (!a) return;
      e.preventDefault();
      const h = a.getAttribute('href').slice(1), k = h.lastIndexOf('-');
      abrirModal(h.slice(k + 1), h.slice(0, k), a);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

  window.LODE_SECCION = { refrescar: pintar };
})();
