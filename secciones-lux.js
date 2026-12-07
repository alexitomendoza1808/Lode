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
    return '<section class="lx-s lx-hero2" aria-label="' + esc(d.palabra) + '">' +
      '<div class="lx-rayas" aria-hidden="true"></div><div class="lx-reticula" aria-hidden="true"></div>' +
      '<nav class="lx-nav" aria-label="Secciones">' + d.nav.map((n) => '<a href="#' + n[1] + '-' + c + '" class="lx-pildora">' + esc(n[0]) + '</a>').join('') + '</nav>' +
      '<h2 class="lx-gigante" aria-label="' + esc(d.palabra) + '"><span class="lx-gig-in" aria-hidden="true">' + letras + '</span></h2>' +
      '<div class="lx-obj" data-lx-perezoso="arco"></div>' +
      '<p class="lx-frase2 lx-vidrio2">' + esc(d.frase.texto) + ' <b>' + esc(d.frase.fuerte) + '</b></p>' +
      '</section>';
  }
  function htmlResto(c, d) {
    const g = d.grid, f = d.fases, s = d.stats, x = s.destacado;
    const max = Math.max(s.de, s.a) || 1;
    return '' +
      // B) cuadrícula
      '<section class="lx-s lx-bloque lx-grid-b" id="lxGrid-' + c + '">' +
        '<div class="lx-rayas suave" aria-hidden="true"></div>' +
        '<div class="lx-cen">' + ETQ(g.etiqueta) + '<h3 class="lx-tit2 lx-rev">' + esc(g.titulo) + '</h3></div>' +
        '<div class="lx-tiles">' + g.tiles.map((t, i) => '<div class="lx-tile lx-rev" style="--i:' + i + '">' + esc(t) + '</div>').join('') + '</div>' +
      '</section>' +
      // C) 4 tarjetas escalonadas
      '<section class="lx-s lx-bloque lx-fases" id="lxFases-' + c + '">' +
        '<div class="lx-fases-cab">' + ETQ(f.etiqueta) + '<h3 class="lx-tit2 lx-rev">' + esc(f.titulo) + '</h3><p class="lx-lado lx-rev">' + esc(f.lado) + '</p></div>' +
        '<div class="lx-tarjetas">' + f.tarjetas.map((t, i) =>
          '<article class="lx-tarj lx-rev' + (i === f.tarjetas.length - 1 ? ' destacada' : '') + '" style="--i:' + i + '">' +
          '<div class="lx-tarj-ico" data-lx-perezoso="' + esc(t.icono) + '"></div>' +
          '<h4>' + esc(t.titulo) + '</h4><p>' + esc(t.texto) + '</p></article>').join('') + '</div>' +
      '</section>' +
      // D) estadísticas
      '<section class="lx-s lx-stats" id="lxStats-' + c + '">' +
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
      '</section>';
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
    el.innerHTML = q === 'arco' ? arco() : icono3d(q, q === 'bloques' ? 'lx-bloques3d' : 'lx-ico3d');
  }
  const obs = 'IntersectionObserver' in window ? new IntersectionObserver((ents) => {
    ents.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target; obs.unobserve(el);
      if (el.dataset.lxPerezoso) perezoso(el);
      el.classList.add('lx-visto');
      el.querySelectorAll('[data-lx-cuenta]').forEach(contar);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .12 }) : null;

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
    document.querySelectorAll('[data-lx-hero="' + c + '"]').forEach((h) => { h.innerHTML = htmlHero(c, d); vigilar(h); ajustarGigante(h); });
    document.querySelectorAll('[data-lx-resto="' + c + '"]').forEach((r) => { r.innerHTML = htmlResto(c, d); vigilar(r); });
  }
  function iniciar() {
    ['entreno', 'nutricion'].forEach(pintar);
    window.addEventListener('resize', () => ajustarGigante(document));
    // al mostrarse la pestaña (estaba oculta) se ajusta la palabra
    if ('ResizeObserver' in window) { const ro = new ResizeObserver(() => ajustarGigante(document)); document.querySelectorAll('[data-lx-hero]').forEach((h) => ro.observe(h)); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ajustarGigante(document));
    // navegación de píldoras: desplazamiento suave a cada bloque
    document.addEventListener('click', (e) => {
      const a = e.target.closest('.lx-nav a'); if (!a) return;
      const t = document.getElementById(a.getAttribute('href').slice(1)); if (!t) return;
      e.preventDefault(); t.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

  window.LODE_SECCION = { refrescar: pintar };
})();
