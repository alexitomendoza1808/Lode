/* ==========================================================================
   LODE · Fondo animado reutilizable: cilindro de cuerdas de luz
   - Un solo <canvas> fijo detrás de toda la app (todas las pestañas).
   - El cilindro mide lo mismo que la página: arriba el anillo superior,
     abajo el anillo-portal con destellos; se ajusta si la página cambia.
   - Cuerdas con vibración en reposo y física de onda (malla de resortes)
     al tocar o arrastrar; varios toques a la vez.
   - Parámetros en fondo-config.js.
   ========================================================================== */
(function () {
  'use strict';
  var C = window.LODE_FONDO_CONFIG || {};
  if (C.activo === false) return;

  var lienzo = document.getElementById('fondoCilindro');
  if (!lienzo) {
    lienzo = document.createElement('canvas');
    lienzo.id = 'fondoCilindro';
    lienzo.className = 'fondo-cilindro';
    lienzo.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(lienzo, document.body.firstChild);
  }
  var ctx = lienzo.getContext('2d');
  document.documentElement.style.backgroundColor = C.colorFondo || '#03040b';
  var quieto = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  var G = Math.max(0, C.glow == null ? 1 : C.glow);

  /* ---------------- Medidas ---------------- */
  var W = 0, H = 0, dpr = 1, cx = 0, R = 0, ry = 0, lienzoX = 0, lienzoW = 0;
  var altoDoc = 0, yTop = 0, yBot = 0;   // posiciones del cilindro en coordenadas de página
  var FILA = 40;                         // separación (px de página) de los nodos de la malla de física
  var N = Math.max(24, Math.round(C.numCuerdas || 200));
  var cuerdas = [];                      // por ángulo alrededor del cilindro
  var filas = 0, u = null, v = null;     // desplazamiento y velocidad de cada nodo
  var hayOnda = false, calma = 0;
  var gradCuerpo = null, gradBordeIzq = null, gradBordeDer = null, spriteBase = null, spriteTapa = null;

  for (var i = 0; i < N; i++) {
    var th = (i + 0.5) / N * Math.PI * 2;
    cuerdas.push({
      th: th, c: Math.cos(th), s: Math.sin(th),
      fase: Math.random() * Math.PI * 2,
      fParp: 0.4 + Math.random() * 1.4,
      fOnda: 0.7 + Math.random() * 0.6,
      brillo: 0.6 + Math.random() * 0.8
    });
  }

  function medirDoc() {
    var d = document.documentElement;
    var alto = Math.max(d.scrollHeight, document.body ? document.body.scrollHeight : 0, H);
    var anc = C.anclaInferior ? document.querySelector(C.anclaInferior) : null;
    var firma = alto + ':' + (anc ? Math.round(anc.getBoundingClientRect().top + (window.scrollY || 0)) : 0);
    if (firma === medirDoc.firma) return;
    medirDoc.firma = firma;
    altoDoc = alto;
    yTop = C.anillos === false ? 0 : (C.margenArriba || 0) + ry;
    var fin = altoDoc, ancla = C.anclaInferior ? document.querySelector(C.anclaInferior) : null;
    if (ancla && ancla.offsetParent !== null) {   // termina justo encima de ese elemento (p. ej. el pie de página)
      var rr = ancla.getBoundingClientRect();
      if (rr.height > 0 || rr.top) fin = rr.top + rr.height * (C.anclaFraccion == null ? 1 : C.anclaFraccion) + (window.scrollY || 0);
    }
    yBot = Math.max(yTop + H * 0.5, fin - (C.margenAbajo || 0));   // centro del anillo inferior
    var nf = Math.ceil(altoDoc / FILA) + 2;
    if (nf !== filas) {
      var u2 = new Float32Array(nf * N), v2 = new Float32Array(nf * N);
      if (u) { u2.set(u.subarray(0, Math.min(u.length, u2.length))); v2.set(v.subarray(0, Math.min(v.length, v2.length))); }
      u = u2; v = v2; filas = nf; filaViva = new Uint8Array(nf);
    }
    if (quieto.matches) pedirDibujo();
  }

  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, C.dprMax || 2);
    W = window.innerWidth; H = window.innerHeight;
    cx = W / 2;
    R = Math.min(W * (C.ancho || 0.72), C.anchoMax || 520) / 2;
    // el lienzo solo cubre el cilindro y su halo (no toda la pantalla): menos píxeles que pintar y componer
    var anchoL = Math.min(W, Math.ceil(2 * R + 2 * 110)), offX = Math.floor((W - anchoL) / 2);
    lienzo.width = Math.round(anchoL * dpr); lienzo.height = Math.round(H * dpr);
    lienzo.style.width = anchoL + 'px'; lienzo.style.height = H + 'px'; lienzo.style.left = offX + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, -offX * dpr, 0);
    lienzoX = offX; lienzoW = anchoL;
    ry = C.anillos === false ? 0 : R * (C.perspectiva || 0.13);   // sin anillos: cuerdas rectas de extremo a extremo
    medirDoc.firma = '';
    medirDoc();


    var cc = C.colorCuerpo || [92, 104, 214], b = C.brilloCuerpo == null ? 0.2 : C.brilloCuerpo;
    gradCuerpo = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
    gradCuerpo.addColorStop(0, rgba(cc, b * 1.6));
    gradCuerpo.addColorStop(0.12, rgba(cc, b * 0.95));
    gradCuerpo.addColorStop(0.5, rgba(cc, b * 0.55));
    gradCuerpo.addColorStop(0.88, rgba(cc, b * 0.95));
    gradCuerpo.addColorStop(1, rgba(cc, b * 1.6));
    var cg = C.colorGlow || [138, 120, 255], ancho = 46;
    gradBordeIzq = ctx.createLinearGradient(cx - R - ancho, 0, cx - R, 0);
    gradBordeIzq.addColorStop(0, rgba(cg, 0)); gradBordeIzq.addColorStop(1, rgba(cg, 0.16 * G));
    gradBordeDer = ctx.createLinearGradient(cx + R, 0, cx + R + ancho, 0);
    gradBordeDer.addColorStop(0, rgba(cg, 0.16 * G)); gradBordeDer.addColorStop(1, rgba(cg, 0));
    spriteBase = crearBase();
    spriteTapa = crearTapa();
    prepararTira();
    pedirDibujo();
  }

  /* Anillo superior pre-dibujado (aro blanco-lavanda con glow suave) */
  function crearTapa() {
    var m = 24, w = Math.ceil(2 * R + 2 * m), h = Math.ceil(2 * ry + 2 * m);
    var c = document.createElement('canvas');
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var g = c.getContext('2d');
    g.scale(dpr, dpr); g.globalCompositeOperation = 'lighter';
    var cg = C.colorGlow || [138, 120, 255], ca = C.colorAnillo || [236, 230, 255];
    [[16, rgba(cg, 0.06 * G)], [8, rgba(cg, 0.14 * G)], [3.4, rgba(ca, 0.55)], [1.3, 'rgba(255,255,255,0.95)']].forEach(function (p) {
      g.lineWidth = p[0]; g.strokeStyle = p[1];
      g.beginPath(); g.ellipse(w / 2, h / 2, R, ry, 0, 0, Math.PI * 2); g.stroke();
    });
    return { c: c, w: w, h: h };
  }

  /* Anillo inferior pre-dibujado: rayos radiales + aro brillante + glow */
  function crearBase() {
    var m = 90, w = Math.ceil(2 * R + 2 * m), h = Math.ceil(2 * ry + 2 * m + 40);
    var c = document.createElement('canvas');
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var g = c.getContext('2d');
    g.scale(dpr, dpr);
    g.globalCompositeOperation = 'lighter';
    var ox = w / 2, oy = h / 2, gi = G * (C.glowAnilloInferior || 1.25);
    var cg = C.colorGlow || [138, 120, 255], ca = C.colorAnillo || [236, 230, 255], cd = C.colorDestello || [255, 242, 228];
    // charco de luz dentro del aro
    g.save(); g.translate(ox, oy); g.scale(1, ry / R);
    var rg = g.createRadialGradient(0, 0, 0, 0, 0, R * 1.15);
    rg.addColorStop(0, rgba(cg, 0.22 * gi)); rg.addColorStop(0.7, rgba(cg, 0.08 * gi)); rg.addColorStop(1, rgba(cg, 0));
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, R * 1.15, 0, Math.PI * 2); g.fill();
    // rayos finos desde el centro hacia afuera
    var nr = C.numRayos || 260;
    for (var k = 0; k < nr; k++) {
      var a = Math.random() * Math.PI * 2, l = R * (0.35 + Math.random() * 0.95);
      var gr = g.createLinearGradient(0, 0, Math.cos(a) * l, Math.sin(a) * l);
      var al = (0.05 + Math.random() * 0.18) * gi;
      gr.addColorStop(0, rgba(ca, al)); gr.addColorStop(0.8, rgba(ca, al * 0.6)); gr.addColorStop(1, rgba(ca, 0));
      g.strokeStyle = gr; g.lineWidth = 0.6 + Math.random() * 0.9;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.stroke();
    }
    var cs = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.12);
    cs.addColorStop(0, rgba(cd, 0.9 * Math.min(1, gi))); cs.addColorStop(1, rgba(cd, 0));
    g.fillStyle = cs; g.beginPath(); g.arc(0, 0, R * 0.12, 0, Math.PI * 2); g.fill();
    g.restore();
    // aro: varias pasadas de más ancho a más fino para el glow
    var capas = [[26, rgba(cg, 0.05 * gi)], [14, rgba(cg, 0.12 * gi)], [7, rgba(cg, 0.28 * gi)], [3.2, rgba(ca, 0.8)], [1.4, rgba(cd, 1)]];
    capas.forEach(function (p) {
      g.lineWidth = p[0]; g.strokeStyle = p[1];
      g.beginPath(); g.ellipse(ox, oy, R, ry, 0, 0, Math.PI * 2); g.stroke();
    });
    return { c: c, w: w, h: h };
  }


  /* ---------------- Tira pre-dibujada ----------------
     Las cuerdas son verticales: una fila de 1 px con todas ellas (más el cuerpo y el halo)
     se estira para pintar el cilindro. K filas = K fases de la vibración en reposo;
     la fila K es el cuerpo sin cuerdas (para las franjas donde hay onda). */
  var K = 12, FRANJA = 16, tira = document.createElement('canvas'), tctx = tira.getContext('2d');
  var tiraX0 = 0, tiraW = 0, tGradCuerpo = null, tGradIzq = null, tGradDer = null;
  var alfas = new Float32Array(N), filaViva = new Uint8Array(1);
  function prepararTira() {
    tiraX0 = Math.floor(cx - R - 48); tiraW = Math.ceil(2 * R + 96);
    tira.width = Math.round(tiraW * dpr); tira.height = K + 1;
    tctx.setTransform(dpr, 0, 0, 1, -tiraX0 * dpr, 0);
    var cc = C.colorCuerpo || [92, 104, 214], b = C.brilloCuerpo == null ? 0.2 : C.brilloCuerpo, cg = C.colorGlow || [138, 120, 255];
    tGradCuerpo = tctx.createLinearGradient(cx - R, 0, cx + R, 0);
    tGradCuerpo.addColorStop(0, rgba(cc, b * 1.6)); tGradCuerpo.addColorStop(0.12, rgba(cc, b * 0.95));
    tGradCuerpo.addColorStop(0.5, rgba(cc, b * 0.55)); tGradCuerpo.addColorStop(0.88, rgba(cc, b * 0.95)); tGradCuerpo.addColorStop(1, rgba(cc, b * 1.6));
    tGradIzq = tctx.createLinearGradient(cx - R - 46, 0, cx - R, 0);
    tGradIzq.addColorStop(0, rgba(cg, 0)); tGradIzq.addColorStop(1, rgba(cg, 0.16 * G));
    tGradDer = tctx.createLinearGradient(cx + R, 0, cx + R + 46, 0);
    tGradDer.addColorStop(0, rgba(cg, 0.16 * G)); tGradDer.addColorStop(1, rgba(cg, 0));
  }
  function pintarTira(A) {
    var ca = C.colorAnillo || [236, 230, 255], cgl = C.colorGlow || [138, 120, 255], cc = C.colorCuerdas || [178, 186, 255];
    var gw = C.grosorCuerda || 0.8;
    tctx.globalCompositeOperation = 'source-over'; tctx.globalAlpha = 1;
    tctx.clearRect(tiraX0, 0, tiraW, K + 1);
    for (var k = 0; k <= K; k++) {
      tctx.globalCompositeOperation = 'source-over'; tctx.globalAlpha = 1;
      tctx.fillStyle = tGradCuerpo; tctx.fillRect(cx - R, k, 2 * R, 1);
      tctx.fillStyle = tGradIzq; tctx.fillRect(cx - R - 46, k, 46, 1);
      tctx.fillStyle = tGradDer; tctx.fillRect(cx + R, k, 46, 1);
      tctx.globalCompositeOperation = 'lighter';
      // siluetas brillantes de los bordes
      tctx.fillStyle = rgba(cgl, 0.1 * G); tctx.fillRect(cx - R - 3, k, 6, 1); tctx.fillRect(cx + R - 3, k, 6, 1);
      tctx.fillStyle = rgba(ca, 0.5); tctx.fillRect(cx - R - 0.7, k, 1.4, 1); tctx.fillRect(cx + R - 0.7, k, 1.4, 1);
      if (k === K) continue;
      tctx.fillStyle = rgba(cc, 1);
      var fa = k / K * Math.PI * 2;
      for (var i = 0; i < N; i++) {
        var q = cuerdas[i];
        tctx.globalAlpha = alfas[i];
        tctx.fillRect(cx + R * q.c + A * Math.sin(q.fase * 3 + fa * q.fOnda) - gw / 2, k, gw, 1);
      }
    }
    tctx.globalAlpha = 1;
  }
  // Una cuerda entre y=s0 y y=s1 (pantalla), con vibración en reposo y desplazamiento de la onda
  function trazar(i, s0, s1, A, t, pf, conOnda) {
    s0 = Math.max(s0, -10); s1 = Math.min(s1, H + 10);
    if (s1 <= s0) return;
    var q = cuerdas[i], bx = cx + R * q.c, paso = 16, nlA = -1;
    // en vez de un trazo por cuerda, se agrupan por nivel de brillo (pocas llamadas de dibujo)
    var nb = Math.min(NIV - 1, Math.round(alfas[i] / alfaMax * (NIV - 1)));
    var cam = grupos[nb] || (grupos[nb] = new Path2D());
    var xa = 0, ya2 = 0, dA = 0, vel = (C.velocidadReposo || 0.55) * t / 1000;
    for (var y = s0, fin2 = false; !fin2; y += paso) {
      if (y >= s1) { y = s1; fin2 = true; }
      var x = bx, d = 0;
      if (A) x += A * Math.sin((y + scrollY - pf) * 0.028 * q.fOnda + vel * 2.4 * q.fOnda + q.fase);
      if (conOnda) {
        var f = (y + scrollY) / FILA, r = f | 0, tt = f - r;
        if (r >= 0 && r < filas - 1) { d = u[r * N + i] * (1 - tt) + u[(r + 1) * N + i] * tt; x += d; }
      }
      if (y === s0) cam.moveTo(x, y); else {
        cam.lineTo(x, y);
        // los tramos que vibran se iluminan: la onda se lee como luz que recorre las cuerdas
        // tramos continuos (un subtrazo por racha del mismo nivel, no uno por segmento): mucho menos trabajo por cuadro
        var ad = Math.abs(d) > Math.abs(dA) ? Math.abs(d) : Math.abs(dA);
        if (ad > 1.2) {
          var nl = Math.min(NIV - 1, Math.floor(ad / 4));
          var cl = luces[nl] || (luces[nl] = new Path2D());
          if (nl !== nlA) cl.moveTo(xa, ya2);
          cl.lineTo(x, y); nlA = nl;
        } else nlA = -1;
      }
      xa = x; ya2 = y; dA = d;
    }
  }
  var NIV = 8, grupos = [], luces = [], alfaMax = 1;
  function trazarGrupos() {
    for (var k = 0; k < NIV; k++) {
      if (grupos[k]) { ctx.globalAlpha = alfaMax * k / (NIV - 1) + 0.01; ctx.stroke(grupos[k]); }
    }
    // los tramos que vibran (al tocar y mientras se anima la onda) se encienden en rojo LODE sobre el azul:
    // halo rojo difuso + núcleo rojo-coral; con más energía el núcleo se vuelve más cálido, nunca blanco
    var hayLuz = false; for (k = 0; k < NIV; k++) if (luces[k]) { hayLuz = true; break; }
    if (hayLuz) {
      var cr = C.colorToque || [255, 46, 36], cn = C.colorToqueNucleo || [255, 112, 84], gro = C.grosorCuerda || 0.8;
      var est = ctx.strokeStyle, op = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(cr, 1); ctx.lineWidth = gro * 3.2;
      for (k = 0; k < NIV; k++) if (luces[k]) { ctx.globalAlpha = Math.min(0.26, 0.04 + k * 0.032); ctx.stroke(luces[k]); }
      ctx.globalCompositeOperation = 'source-over'; ctx.lineWidth = gro * 1.25;
      for (k = 0; k < NIV; k++) if (luces[k]) {
        var f = k / (NIV - 1);
        ctx.strokeStyle = rgba([Math.round(cr[0] + (cn[0] - cr[0]) * f), Math.round(cr[1] + (cn[1] - cr[1]) * f), Math.round(cr[2] + (cn[2] - cr[2]) * f)], 1);
        ctx.globalAlpha = Math.min(0.95, 0.28 + k * 0.1); ctx.stroke(luces[k]);
      }
      ctx.strokeStyle = est; ctx.lineWidth = gro; ctx.globalCompositeOperation = op;
    }
    grupos = []; luces = [];
  }

  /* ---------------- Física: malla de resortes (cuerdas × filas) ---------------- */
  var scrollY = 0;
  function empujar(px, py, fuerza, dx) {
    if (!u || quieto.matches || !(C.fuerzaOnda > 0)) return;
    var docY = py + scrollY, rad = C.radioToque || 70, f = fuerza * C.fuerzaOnda;
    var r0 = Math.max(1, Math.floor((docY - rad * 1.6) / FILA)), r1 = Math.min(filas - 2, Math.ceil((docY + rad * 1.6) / FILA));
    for (var i = 0; i < N; i++) {
      var q = cuerdas[i], x = cx + R * q.c, ddx = x - px;
      if (Math.abs(ddx) > rad * 2) continue;
      var wx = Math.exp(-(ddx * ddx) / (rad * rad)) * (q.s > 0 ? 1 : 0.6);
      var dir = (ddx >= 0 ? 1 : -1) + (dx || 0) * 0.08;
      for (var r = r0; r <= r1; r++) {
        var dy = r * FILA - docY, wy = Math.exp(-(dy * dy) / (rad * rad * 1.4));
        v[r * N + i] += f * wx * wy * dir;
        filaViva[r] = 1;
      }
    }
    if (r0 < rLo) rLo = r0; if (r1 > rHi) rHi = r1;
    hayOnda = true; calma = 0;
  }
  var rLo = 1e9, rHi = -1;
  function pasoFisica() {
    var c = Math.min(0.24, C.velocidadOnda || 0.22), am = C.amortiguacion || 0.962, k0 = 0.012;
    // solo las filas con movimiento y un margen que crece con la onda (nunca se congela: el rango se expande cada paso)
    var r0 = Math.max(1, (rLo | 0) - 2), r1 = Math.min(filas - 2, (rHi | 0) + 2), nLo = filas, nHi = -1;
    var maxV = 0, maxU = 0, r, i, b, l;
    for (r = r0; r <= r1; r++) {
      b = r * N;
      for (i = 0; i < N; i++) {
        var uc = u[b + i];
        l = u[b + (i === 0 ? N - 1 : i - 1)] + u[b + (i === N - 1 ? 0 : i + 1)] - 2 * uc;
        l += (u[b - N + i] + u[b + N + i] - 2 * uc) * 0.9;
        var nv = (v[b + i] + c * l - k0 * uc) * am;
        v[b + i] = nv;
        if (nv > maxV) maxV = nv; else if (-nv > maxV) maxV = -nv;
      }
    }
    for (r = r0; r <= r1; r++) {
      b = r * N;
      var mf = 0;
      for (i = 0; i < N; i++) { var nu = u[b + i] + v[b + i]; nu = nu > 40 ? 40 : nu < -40 ? -40 : nu; u[b + i] = nu; if (nu > mf) mf = nu; else if (-nu > mf) mf = -nu; }
      filaViva[r] = mf > 0.25 ? 1 : 0; if (mf > maxU) maxU = mf;
      if (mf > 0.005 || filaViva[r]) { if (r < nLo) nLo = r; nHi = r; }
    }
    rLo = nLo <= nHi ? nLo : filas; rHi = nHi;
    if (maxV < 0.01 && maxU < 0.08) {
      if (++calma > 20) { hayOnda = false; u.fill(0); v.fill(0); filaViva.fill(0); rLo = filas; rHi = -1; }
    } else calma = 0;
  }

  /* ---------------- Toques: varios a la vez, pasivos ---------------- */
  var toques = new Map();
  function inicio(id, x, y) { toques.set(id, { x: x, y: y }); empujar(x, y, 26, 0); arrancar(); }
  function mover(id, x, y) {
    var t = toques.get(id); if (!t) return;
    var dx = x - t.x, dy = y - t.y, vel = Math.min(40, Math.sqrt(dx * dx + dy * dy));
    if (vel > 0.5) empujar(x, y, 0.5 * vel, dx);
    t.x = x; t.y = y;
  }
  function fin(id) { toques.delete(id); }
  var op = { passive: true };
  window.addEventListener('touchstart', function (e) { for (var k = 0; k < e.changedTouches.length; k++) { var t = e.changedTouches[k]; inicio('t' + t.identifier, t.clientX, t.clientY); } }, op);
  window.addEventListener('touchmove', function (e) { for (var k = 0; k < e.changedTouches.length; k++) { var t = e.changedTouches[k]; mover('t' + t.identifier, t.clientX, t.clientY); } }, op);
  window.addEventListener('touchend', function (e) { for (var k = 0; k < e.changedTouches.length; k++) fin('t' + e.changedTouches[k].identifier); if (!e.touches.length) toques.clear(); }, op);
  window.addEventListener('touchcancel', function (e) { for (var k = 0; k < e.changedTouches.length; k++) fin('t' + e.changedTouches[k].identifier); }, op);
  window.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') inicio('m', e.clientX, e.clientY); }, op);
  window.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') mover('m', e.clientX, e.clientY); }, op);
  window.addEventListener('pointerup', function (e) { if (e.pointerType === 'mouse') fin('m'); }, op);

  /* ---------------- Dibujo ---------------- */
  function dibujar(t) {
    scrollY = window.scrollY || window.pageYOffset || 0;
    var quietoYa = quieto.matches;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(lienzoX, 0, lienzoW, H);   // lienzo transparente: el color de fondo lo pone <html>

    var top = yTop - scrollY, bot = yBot - scrollY;
    var y0 = Math.max(top - ry, -20), y1 = Math.min(bot + ry, H + 20);
    if (y1 <= y0 || top - ry > H + 40 || bot + ry < -60) return;
    ctx.globalCompositeOperation = 'lighter';

    var ca = C.colorAnillo || [236, 230, 255], cgl = C.colorGlow || [138, 120, 255], cg = cgl;
    var A = quietoYa ? 0 : (C.ondaReposo == null ? 0.7 : C.ondaReposo);
    var parp = C.parpadeo == null ? 0.35 : C.parpadeo, base = C.brilloCuerdas || 0.16;
    var pf = scrollY * (C.parallax || 0), conOnda = hayOnda && !quietoYa;

    // brillo de cada cuerda en este fotograma (parpadeo a ritmos distintos)
    for (var i = 0; i < N; i++) {
      var q = cuerdas[i], al = base * q.brillo * (q.s > 0 ? 1 : 0.55);
      if (!quietoYa) al *= 1 - parp * 0.5 + parp * 0.5 * Math.sin(t / 1000 * q.fParp + q.fase);
      alfas[i] = al < 0 ? 0 : al > 1 ? 1 : al;
    }
    alfaMax = 0.0001; for (i = 0; i < N; i++) if (alfas[i] > alfaMax) alfaMax = alfas[i];
    pintarTira(A);

    // 1) Zona recta del cilindro: se estira la tira pre-dibujada por franjas (rápido)
    //    En reposo cada franja usa una fase distinta → vibración leve de las cuerdas.
    var yA = Math.max(top + ry, -2), yB = Math.min(bot - ry, H + 2), rangos = [];
    if (yB > yA) {
      var kt = Math.floor(t / 1000 * (C.velocidadReposo || 0.55) * 6);
      var d0 = Math.floor((yA + scrollY) / FRANJA) * FRANJA - scrollY;
      for (var yb = d0; yb < yB; yb += FRANJA) {
        var a0 = Math.max(yb, yA), a1 = Math.min(yb + FRANJA, yB);
        if (a1 <= a0) continue;
        var activa = false;
        if (conOnda) {
          var r0 = Math.max(0, Math.floor((a0 + scrollY) / FILA) - 1), r1 = Math.min(filas - 1, Math.ceil((a1 + scrollY) / FILA) + 1);
          for (var rr = r0; rr <= r1; rr++) if (filaViva[rr]) { activa = true; break; }
        }
        var k = activa ? K : (A ? ((((Math.floor((yb + scrollY - pf) / FRANJA) * 3 + kt) % K) + K) % K) : 0);
        ctx.drawImage(tira, 0, k, tira.width, 1, tiraX0, a0, tiraW, a1 - a0);
        if (activa) { if (rangos.length && Math.abs(rangos[rangos.length - 1][1] - a0) < 0.5) rangos[rangos.length - 1][1] = a1; else rangos.push([a0, a1]); }
      }
    }
    // 2) Tapas elípticas (arriba y abajo): cuerpo + cuerdas una a una, son tramos cortos
    ctx.globalCompositeOperation = 'lighter';
    [[top, top + ry], [bot - ry, bot]].forEach(function (z) {
      var z0 = Math.max(z[0], -20), z1 = Math.min(z[1], H + 20);
      if (z1 <= z0) return;
      ctx.fillStyle = gradCuerpo; ctx.fillRect(cx - R, z0, 2 * R, z1 - z0);
      ctx.fillStyle = gradBordeIzq; ctx.fillRect(cx - R - 46, z0, 46, z1 - z0);
      ctx.fillStyle = gradBordeDer; ctx.fillRect(cx + R, z0, 46, z1 - z0);
    });
    var cc = C.colorCuerdas || [178, 186, 255];
    ctx.strokeStyle = rgba(cc, 1);
    ctx.lineWidth = C.grosorCuerda || 0.8;
    for (i = 0; i < N; i++) {
      var qq = cuerdas[i], ya = top + ry * qq.s, ybb = bot + ry * qq.s;
      trazar(i, ya, Math.min(top + ry, ybb), A, t, pf, conOnda);
      trazar(i, Math.max(bot - ry, ya), ybb, A, t, pf, conOnda);
      // 3) Franjas con onda: cuerdas una a una con su desplazamiento real (física)
      for (var g = 0; g < rangos.length; g++) trazar(i, Math.max(rangos[g][0], ya), Math.min(rangos[g][1], ybb), A, t, pf, conOnda);
    }
    trazarGrupos();
    ctx.globalAlpha = 1;
    // luz que sube desde el portal inferior
    var b0 = Math.max(top, -20), b1 = Math.min(bot, H + 20);
    if (C.anillos !== false && b1 > b0 && bot < H + 420) {
      var gl = ctx.createLinearGradient(0, bot - 420, 0, bot);
      gl.addColorStop(0, rgba(cg, 0)); gl.addColorStop(1, rgba(cg, 0.16 * G));
      ctx.fillStyle = gl; ctx.fillRect(cx - R, Math.max(b0, bot - 420), 2 * R, Math.min(b1, bot) - Math.max(b0, bot - 420));
    }

    // anillo superior (pegado arriba al inicio de la página)
    if (C.anillos !== false && top + ry > -40 && top - ry < H + 40 && spriteTapa) {
      ctx.drawImage(spriteTapa.c, cx - spriteTapa.w / 2, top - spriteTapa.h / 2, spriteTapa.w, spriteTapa.h);
    }
    // anillo inferior: portal con destello (aparece al llegar al final)
    if (C.anillos !== false && bot - ry - 120 < H && bot + ry + 120 > 0 && spriteBase) {
      ctx.globalAlpha = quietoYa ? 1 : 0.88 + 0.12 * Math.sin(t / 700);
      ctx.drawImage(spriteBase.c, cx - spriteBase.w / 2, bot - spriteBase.h / 2, spriteBase.w, spriteBase.h);
      ctx.globalAlpha = 1;
    }
    // sin anillos: las puntas de las cuerdas se desvanecen suavemente (sin orillas marcadas)
    if (C.anillos === false) {
      var fl = C.difuminadoPuntas == null ? 160 : C.difuminadoPuntas;
      ctx.globalCompositeOperation = 'destination-out';
      if (fl > 0 && top + fl > 0 && top < H) {
        var gt = ctx.createLinearGradient(0, top, 0, top + fl);
        gt.addColorStop(0, 'rgba(0,0,0,1)'); gt.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gt; ctx.fillRect(lienzoX, top - 2, lienzoW, fl + 2);
      }
      if (fl > 0 && bot > 0 && bot - fl < H) {
        var gb = ctx.createLinearGradient(0, bot - fl, 0, bot);
        gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, 'rgba(0,0,0,1)');
        ctx.fillStyle = gb; ctx.fillRect(lienzoX, bot - fl, lienzoW, fl + 2);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ---------------- Bucle ---------------- */
  var raf = 0, ultimo = 0, pendiente = false, tFis = 0, acum = 0, msMedio = 0, prevT = 0, medioDt = 0, cuenta = 0, fpsReal = 60;
  function oculto() { return document.hidden || (C.ocultarEn && document.body.classList.contains(C.ocultarEn)); }
  function cuadro(t) {
    raf = 0;
    if (oculto()) return;
    // respaldo adaptativo: si el teléfono no sostiene la fluidez, baja solo a 30 fps
    if (prevT) { var dt = t - prevT; medioDt = medioDt ? medioDt * 0.95 + dt * 0.05 : dt; cuenta++; }
    prevT = t;
    if (C.fpsAdaptativo !== false && cuenta > 180) {
      if (fpsReal === 60 && medioDt > 26 && msMedio > 9) { fpsReal = 30; cuenta = 0; }
      else if (fpsReal === 30 && msMedio < 6 && medioDt < 20) { fpsReal = 60; cuenta = 0; }
    }
    var intervalo = 1000 / Math.min(C.fps || 60, fpsReal);
    if (t - ultimo < intervalo - 2) { raf = requestAnimationFrame(cuadro); return; }
    ultimo = t;
    if (hayOnda) {                       // física a paso fijo de 1/60 s, aunque el dispositivo vaya a menos fps
      acum += Math.min(100, t - (tFis || t)); tFis = t;
      var pasos = 0;
      while (acum >= 16.6 && pasos < 4) { pasoFisica(); acum -= 16.6; pasos++; }
      if (pasos === 4) acum = 0;
    } else { tFis = t; acum = 0; }
    var t0 = performance.now();
    dibujar(t);
    msMedio = msMedio * 0.9 + (performance.now() - t0) * 0.1;
    if (!quieto.matches) raf = requestAnimationFrame(cuadro);
  }
  function arrancar() { if (!raf && !oculto()) raf = requestAnimationFrame(cuadro); }
  function pedirDibujo() {               // modo estático (movimiento reducido): dibuja solo cuando hace falta
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(function (t) { pendiente = false; if (!oculto()) dibujar(t); });
  }

  document.addEventListener('visibilitychange', function () { if (!document.hidden) { ultimo = 0; prevT = 0; arrancar(); } });
  window.addEventListener('resize', medir);
  window.addEventListener('scroll', function () { if (quieto.matches) pedirDibujo(); }, op);
  if (quieto.addEventListener) quieto.addEventListener('change', function () { medir(); arrancar(); });
  if ('ResizeObserver' in window) new ResizeObserver(medirDoc).observe(document.body);
  // al cambiar de pestaña (clase del body): se oculta en Inicio y vuelve en las demás
  if (C.ocultarEn) new MutationObserver(function () {
    var o = document.body.classList.contains(C.ocultarEn);
    lienzo.style.visibility = o ? 'hidden' : '';
    if (!o) { medirDoc.firma = ''; medirDoc(); ultimo = 0; prevT = 0; arrancar(); if (quieto.matches) pedirDibujo(); }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  if (C.ocultarEn && document.body.classList.contains(C.ocultarEn)) lienzo.style.visibility = 'hidden';
  // por si la altura cambia sin que el body cambie de tamaño (p. ej. contenido fijo): revisión ligera cada segundo
  setInterval(function () { if (!document.hidden) medirDoc(); }, 1000);

  medir();
  arrancar();
  window.LODE_FONDO = {
    medir: medir,
    recalcular: function () { medirDoc.firma = ''; medirDoc(); },
    energia: function (det) { var m = 0, im = -1; if (u) for (var k = 0; k < u.length; k++) { var a = Math.abs(u[k]); if (a > m) { m = a; im = k; } } return det ? [m, Math.floor(im / N), im % N, hayOnda, calma, filas] : m; },
    ms: function () { return msMedio; },
    fps: function () { return fpsReal; },
    cilindro: function () { return { top: yTop, bot: yBot, ancho: 2 * R }; }
  };
})();
