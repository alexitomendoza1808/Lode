/* ==========================================================================
   LODE · Capa de pulido (animaciones y detalles "premium")
   - Entrada escalonada al cambiar de pestaña
   - Tarjetas que aparecen al llegar a ellas con el scroll
   - Números que cuentan hasta su valor
   - Brillo que nace donde tocas un botón
   Sin librerías: Web Animations API nativa (funciona sin internet).
   Respeta "Reducir movimiento" del sistema.
   ========================================================================== */
(function () {
  var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  function sinMovimiento() { return !!(quieto && quieto.matches) || !Element.prototype.animate; }
  var SUAVE = 'cubic-bezier(.16, 1, .3, 1)';
  var BLOQUES = 'section, .caja, .banner, .hero-entreno, .prog-barra, .seis-fondo, .rutina, .reg, .lista-cab, .vacio, .acciones, .panel, .pf-cab, .tarjeta';

  /* Elementos "bloque" de una vista, sin anidar unos dentro de otros */
  function bloques(vista) {
    var todos = Array.prototype.slice.call(vista.querySelectorAll(BLOQUES));
    return todos.filter(function (el) {
      if (el.hidden || !el.offsetParent) return false;
      for (var p = el.parentElement; p && p !== vista; p = p.parentElement) if (todos.indexOf(p) >= 0 && !p.matches('section[aria-labelledby]')) return false;
      return true;
    }).filter(function (el) { // de las secciones genéricas, preferir sus hijos si son bloques
      return !(el.matches('section[aria-labelledby]') && el.querySelector(BLOQUES));
    });
  }

  // computadora: entradas más amplias, cada bloque con su propio gesto (en el teléfono, la de siempre)
  var GESTOS = [{ translate: '0 70px' }, { translate: '-90px 0' }, { translate: '90px 0' }, { translate: '0 40px', scale: '.94' }];
  function aparecer(el, retraso) {
    if (window.LODE_PC) {
      var g = GESTOS[[].indexOf.call(el.parentElement.children, el) % GESTOS.length];
      el.animate([Object.assign({ opacity: 0 }, g), { opacity: 1, translate: '0 0', scale: '1' }], { duration: 1000, delay: retraso * 1.6, easing: SUAVE, fill: 'backwards' });
      return;
    }
    el.animate([
      { opacity: 0, translate: '0 18px' },
      { opacity: 1, translate: '0 0' }
    ], { duration: 620, delay: retraso, easing: SUAVE, fill: 'backwards' });
  }

  /* --- Entrada al mostrar una pestaña --- */
  // v171: cada bloque vuelve a aparecer (y sus números a contar) cada vez que regresa a la pantalla, no solo la primera
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (en) {
    en.forEach(function (e) {
      var el = e.target;
      if (!e.isIntersecting) { if (el.offsetParent) el._lodeFuera = true; return; }
      if (el._lodeFuera && !sinMovimiento()) { el._lodeFuera = false; aparecer(el, 0); contarEn(el); }
    });
  }, { rootMargin: '0px 0px -8% 0px' }) : null;

  function entrarVista(vista) {
    if (sinMovimiento()) return;
    var alto = window.innerHeight || 800, n = 0;
    bloques(vista).forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < alto && r.bottom > 0) { el._lodeFuera = false; if (n < 8) aparecer(el, n++ * 55); }
      else el._lodeFuera = true;
      if (io) io.observe(el);
    });
    contarEn(vista);
  }

  /* --- Números que cuentan --- */
  var CIFRAS = '#progTiles .marcador strong, .pf-cifra strong, .marcador strong';
  function contar(el) {
    var nodo = null;
    for (var i = 0; i < el.childNodes.length; i++) if (el.childNodes[i].nodeType === 3 && /\d/.test(el.childNodes[i].nodeValue)) { nodo = el.childNodes[i]; break; }
    if (!nodo) return;
    var txt = nodo.nodeValue, m = txt.match(/^(\s*)([\d.,]+)(.*)$/);
    if (!m) return;
    var limpio = m[2].replace(/\./g, '').replace(',', '.'), fin = parseFloat(limpio);
    if (!isFinite(fin) || fin === 0) return;
    var dec = (limpio.split('.')[1] || '').length, miles = m[2].indexOf('.') >= 0, t0 = null, dur = Math.min(1100, 500 + Math.log10(fin + 1) * 220);
    function fmt(v) { var p = v.toFixed(dec).split('.'); return (miles ? p[0].replace(/\B(?=(\d{3})+$)/g, '.') : p[0]) + (p[1] ? ',' + p[1] : ''); } // números en español: 12.532.800 y 3,5
    function paso(t) {
      if (!nodo.isConnected) return;
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      nodo.nodeValue = m[1] + fmt(fin * e) + m[3];
      if (k < 1) requestAnimationFrame(paso); else nodo.nodeValue = txt;
    }
    requestAnimationFrame(paso);
  }
  function contarEn(raiz) {
    if (sinMovimiento()) return;
    // espera a que la vista pinte sus datos (renderProgreso, pintarPerfil...)
    requestAnimationFrame(function () { raiz.querySelectorAll(CIFRAS).forEach(contar); });
  }

  /* Observa cuando una pestaña deja de estar oculta */
  function vigilar() {
    var vistas = document.querySelectorAll('[role="tabpanel"]');
    var mo = new MutationObserver(function (cambios) {
      cambios.forEach(function (c) { if (c.attributeName === 'hidden' && !c.target.hidden) entrarVista(c.target); });
    });
    vistas.forEach(function (v) { mo.observe(v, { attributes: true, attributeFilter: ['hidden'] }); });
  }

  /* --- Brillo que nace donde tocas --- */
  var BOTONES = '.btn-anotar, .btn-sec, .btn-borrar, .cp-btn, .mini, .chips label, .copias summary';
  document.addEventListener('pointerdown', function (e) {
    if (sinMovimiento() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var b = e.target.closest && e.target.closest(BOTONES);
    if (!b || b.disabled) return;
    var cs = getComputedStyle(b);
    if (cs.overflow !== 'hidden' && cs.overflowX !== 'hidden') return; // sin recorte el brillo se saldría
    if (cs.position === 'static') return;
    var r = b.getBoundingClientRect(), s = document.createElement('span');
    s.className = 'pl-toque'; s.setAttribute('aria-hidden', 'true');
    s.style.setProperty('--pl-x', (e.clientX - r.left) + 'px');
    s.style.setProperty('--pl-y', (e.clientY - r.top) + 'px');
    s.style.setProperty('--pl-s', Math.ceil(Math.hypot(r.width, r.height) / 5));
    b.appendChild(s);
    setTimeout(function () { s.remove(); }, 750);
  }, { passive: true });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigilar); else vigilar();
  window.addEventListener('lode-entrando', function () {
    var v = document.querySelector('[role="tabpanel"]:not([hidden])'); if (v) setTimeout(function () { entrarVista(v); }, 180);
  });
})();

/* v222 · Mientras se desliza (la página o cualquier lista con scroll) se pone html.desplazando, que pausa las
   animaciones decorativas (ver <style id="estilo-fluidez"> en index.html). Se quita 180 ms después de soltar. */
(function () {
  var raiz = document.documentElement, t = 0;
  document.addEventListener('scroll', function () {
    if (t) clearTimeout(t); else raiz.classList.add('desplazando');
    t = setTimeout(function () { t = 0; raiz.classList.remove('desplazando'); }, 180);
  }, { capture: true, passive: true });
})();

/* v273 · Vigía: lo que no está a la vista no gasta. Los videos en bucle se pausan al salir de la pantalla o al cambiar de pestaña y siguen al
   volver, y los adornos animados se detienen (clase «lejos»). Avisa con «lode-vista» cuando algo cambia. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  var raf = 0, avisar = function () { raf = 0; window.dispatchEvent(new Event('lode-vista')); };
  var io = new IntersectionObserver(function (en) {
    en.forEach(function (e) {
      var n = e.target, ve = e.isIntersecting;
      n._lejos = !ve;
      if (n.tagName !== 'VIDEO') { n.classList.toggle('lejos', !ve); return; }
      if (!ve) { if (!n.paused) { n._vuelve = true; n.pause(); } }
      else if (n._vuelve) { n._vuelve = false; var q = n.play(); if (q && q.catch) q.catch(function () {}); }
    });
    if (!raf) raf = requestAnimationFrame(avisar);
  }, { rootMargin: '80px 0px' });
  // los videos no se buscan: avisan ellos mismos al empezar (también los que se crean después)
  document.addEventListener('play', function (e) { var v = e.target; if (v.tagName === 'VIDEO' && v.loop && v.muted && !v._vigia) { v._vigia = true; io.observe(v); } }, true);
  function empezar() {
    document.querySelectorAll('video[loop]').forEach(function (v) { if (!v._vigia) { v._vigia = true; io.observe(v); } });
    document.querySelectorAll('.inicio-hero, .metal-fila, .lx-perfil, .lx-hero2, .pf-tarjeta').forEach(function (n) { io.observe(n); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', empezar); else empezar();
})();
