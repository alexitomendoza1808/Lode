/* LODE · Comportamiento propio de la computadora (acompaña a escritorio.css). En teléfono y tableta no hace nada.
   1. Animaciones: Windows avisa «reducir movimiento» cuando se quitan los efectos visuales para que el equipo vaya más ligero
      (lo normal en Windows 7), y eso apagaba todas las animaciones de LODE. Aquí se mantienen encendidas; quien quiera
      quitarlas tiene el botón al pie de Perfil.
   2. Barras de píldoras: se deslizan como en el teléfono, con la rueda, arrastrando con el ratón o con las flechas del teclado.
   Se carga en <head>, antes que nada, para que el resto de la app ya encuentre las animaciones activas. */
(function () {
  var real = window.matchMedia && window.matchMedia.bind(window);
  if (!real || !real('(min-width: 960px) and (hover: hover) and (pointer: fine)').matches) return;
  window.LODE_PC = true;
  var CLAVE = 'lode.pc.animaciones', PIDE = real('(prefers-reduced-motion: reduce)').matches, quiere = true;
  try { quiere = localStorage.getItem(CLAVE) !== 'no'; } catch (e) { /* sin memoria: encendidas */ }

  if (PIDE && quiere) {
    window.matchMedia = function (q) {
      if (/prefers-reduced-motion/.test(q)) return real(/no-preference/.test(q) ? 'all' : 'not all');
      return real(q);
    };
    var limpiar = function (reglas) {
      for (var i = 0; i < reglas.length; i++) {
        var r = reglas[i], m = r.media && r.media.mediaText;
        if (m && /prefers-reduced-motion/.test(m)) r.media.mediaText = /no-preference/.test(m) ? 'all' : 'not all';
        else if (r.cssRules) limpiar(r.cssRules);
      }
    };
    var hojas = function () {
      for (var i = 0; i < document.styleSheets.length; i++) { try { limpiar(document.styleSheets[i].cssRules || []); } catch (e) { /* hoja de otro sitio */ } }
    };
    document.addEventListener('DOMContentLoaded', hojas); window.addEventListener('load', hojas);
    // v274: también las hojas que llegan después (juego, bienvenida, botón líquido…)
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) {
        if (n.nodeName === 'STYLE') hojas(); else if (n.nodeName === 'LINK') n.addEventListener('load', hojas);
      }); });
    }).observe(document.head, { childList: true });
  }

  /* Botón al pie de Perfil: solo aparece si Windows pide menos movimiento */
  document.addEventListener('DOMContentLoaded', function () {
    var pie = document.getElementById('pfVersion'); if (!PIDE || !pie) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'pcAnimaciones';
    b.textContent = quiere ? 'Quitar animaciones' : 'Activar animaciones';
    b.addEventListener('click', function () { try { localStorage.setItem(CLAVE, quiere ? 'no' : 'si'); } catch (e) { return; } location.reload(); });
    pie.append(' ', b);
  });

  /* ---------- Barras que se deslizan ---------- */
  var BARRAS = '.chips-ej, .adm-cat-chips';
  var barraDe = function (n) { var b = n && n.closest && n.closest(BARRAS); return b && b.scrollWidth > b.clientWidth + 2 ? b : null; };
  var tocada = function (b) { b.dispatchEvent(new CustomEvent('lode-desliza')); }; // la barra de ejercicios elige el que queda en el centro
  function centrada(b, haciaX) { // píldora más cercana al centro si la barra estuviera en haciaX
    var c = haciaX + b.clientWidth / 2, mejor = null, d = Infinity, r0 = b.getBoundingClientRect().left - b.scrollLeft;
    Array.prototype.forEach.call(b.children, function (h) { var r = h.getBoundingClientRect(), x = r.left - r0 + r.width / 2; if (Math.abs(x - c) < d) { d = Math.abs(x - c); mejor = { n: h, x: x }; } });
    return mejor;
  }
  function llevar(b, x) { b.scrollTo({ left: Math.max(0, Math.min(b.scrollWidth - b.clientWidth, x)), behavior: 'smooth' }); }
  function alCentro(b, p) { if (p) llevar(b, p.x - b.clientWidth / 2); }

  // rueda: solo si el giro empieza sobre la barra; si vienes bajando por la página, la página sigue
  var ultima = 0, duena = null, paso = 0;
  document.addEventListener('wheel', function (e) {
    var ahora = Date.now(), b = barraDe(e.target);
    if (ahora - ultima > 260) duena = b;
    ultima = ahora;
    if (!b || duena !== b || e.ctrlKey) return;
    var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, max = b.scrollWidth - b.clientWidth;
    if ((d < 0 && b.scrollLeft <= 1) || (d > 0 && b.scrollLeft >= max - 1)) return;
    e.preventDefault(); tocada(b);
    if (getComputedStyle(b).scrollSnapType === 'none') { b.scrollLeft += e.deltaMode ? d * 34 : d; return; }
    if (ahora - paso < 170) return;
    paso = ahora; vecina(b, d > 0 ? 1 : -1);
  }, { passive: false });
  function vecina(b, dir) {
    var h = Array.prototype.slice.call(b.children), a = centrada(b, b.scrollLeft); if (!a) return;
    var n = h[h.indexOf(a.n) + dir]; if (!n) return;
    var r = n.getBoundingClientRect(); alCentro(b, { x: r.left - b.getBoundingClientRect().left + b.scrollLeft + r.width / 2 });
  }

  // arrastrar con el ratón, con un poco de impulso al soltar
  var A = null;
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    var b = barraDe(e.target); if (b) A = { b: b, x: e.clientX, s: b.scrollLeft, mov: false, v: 0, px: e.clientX, pt: e.timeStamp };
  }, true);
  window.addEventListener('pointermove', function (e) {
    if (!A) return;
    var dx = e.clientX - A.x;
    if (!A.mov) { if (Math.abs(dx) < 6) return; A.mov = true; A.b.classList.add('arrastrando'); }
    A.b.scrollLeft = A.s - dx;
    var dt = Math.max(1, e.timeStamp - A.pt); A.v = A.v * .6 + (e.clientX - A.px) / dt * .4; A.px = e.clientX; A.pt = e.timeStamp;
  });
  var soltar = function () {
    if (!A) return;
    var a = A; A = null; if (!a.mov) return;
    var destino = a.b.scrollLeft - a.v * 220;
    if (getComputedStyle(a.b).getPropertyValue('--pc-iman').trim()) alCentro(a.b, centrada(a.b, destino)); else llevar(a.b, destino);
    tocada(a.b);
    setTimeout(function () { a.b.classList.remove('arrastrando'); }, 420);
    // el clic que llega al soltar no debe elegir la píldora de debajo
    var no = function (ev) { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', no, true); setTimeout(function () { window.removeEventListener('click', no, true); }, 0);
  };
  window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
  document.addEventListener('dragstart', function (e) { if (barraDe(e.target)) e.preventDefault(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var b = barraDe(e.target), h = b && e.target.closest('button, label'); if (!h) return;
    var n = e.key === 'ArrowRight' ? h.nextElementSibling : h.previousElementSibling; if (!n || !n.focus) return;
    e.preventDefault(); tocada(b); n.focus({ preventScroll: true });
    var r = n.getBoundingClientRect(); alCentro(b, { x: r.left - b.getBoundingClientRect().left + b.scrollLeft + r.width / 2 });
  });
})();
