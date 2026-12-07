/* LODE · Entrada de la pestaña Inicio, hecha con código (sin video).
   El nombre «Lude» se forma con una matriz de puntos de luz que llegan volando, con brillos magenta, azul y naranja,
   órbitas punteadas que giran alrededor y una retícula de puntos al fondo. Los puntos se apartan del dedo y vuelven.
   API: LODE_HERO.crear(canvas) → { entrar(), activo(bool), destruir() }  ·  LODE_MATRIZ(texto) → SVG en matriz de puntos */
(function () {
  'use strict';

  /* ---------- Números en matriz de puntos (5 × 7), como los de la referencia ---------- */
  const GLIFOS = {
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    ':': ['0', '0', '1', '0', '1', '0', '0'],
    '.': ['0', '0', '0', '0', '0', '0', '1'],
    ',': ['0', '0', '0', '0', '0', '1', '1'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '-': ['000', '000', '000', '111', '000', '000', '000'],
    ' ': ['00', '00', '00', '00', '00', '00', '00'],
    'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110']
  };
  window.LODE_MATRIZ = function (texto) {
    const t = String(texto).split('').filter((c) => GLIFOS[c]);
    let x = 0, on = '', off = '';
    t.forEach((c, i) => {
      const g = GLIFOS[c];
      for (let f = 0; f < 7; f++) for (let k = 0; k < g[f].length; k++) {
        const cx = (x + k) * 4 + 2, cy = f * 4 + 2;
        if (g[f][k] === '1') on += 'M' + (cx - 1.45) + ' ' + cy + 'a1.45 1.45 0 1 0 2.9 0a1.45 1.45 0 1 0-2.9 0';
        else if (c !== ' ' && g[0].length > 1) off += 'M' + (cx - .8) + ' ' + cy + 'a.8 .8 0 1 0 1.6 0a.8 .8 0 1 0-1.6 0';
      }
      x += g[0].length + (i < t.length - 1 ? 1 : 0);
    });
    const w = Math.max(1, x * 4);
    return '<svg viewBox="0 0 ' + w + ' 28" width="' + w + '" height="28" aria-hidden="true" focusable="false">' +
      '<path class="mz-off" d="' + off + '"/><path class="mz-on" d="' + on + '"/></svg>';
  };

  /* ---------- Entrada animada ---------- */
  const PALETA = [[255, 61, 170], [176, 82, 255], [58, 116, 255], [92, 214, 255], [255, 112, 52], [255, 61, 170]];
  function color(t) { // t de 0 a 1 recorre magenta → violeta → azul → cian → naranja → magenta
    t = ((t % 1) + 1) % 1; const p = t * (PALETA.length - 1), i = Math.floor(p), f = p - i, a = PALETA[i], b = PALETA[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  const azar = (i, j, n) => { const v = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
  const suave = (x) => { x = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - x, 5); }; // frena muy suave al final
  const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4);

  function crear(lienzo) {
    if (!lienzo || !lienzo.getContext) return null;
    const ctx = lienzo.getContext('2d');
    const reducido = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, puntos = [], rejilla = [], raf = 0, activo = false, t0 = 0, entrada = -1, ultimo = 0, vivo = true;
    const dedos = new Map();
    const mascara = new Image();
    mascara.decoding = 'async';
    mascara.src = 'logo-letras.webp';

    let tapado = 0, borde = 0; // parte del lienzo tapada arriba (encabezado / barra de estado)
    function medir() {
      const r = lienzo.getBoundingClientRect();
      const sonda = document.createElement('div'); sonda.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
      document.body.appendChild(sonda); const seguro = sonda.offsetHeight; sonda.remove();
      let y = 0; for (let n = lienzo; n; n = n.offsetParent) y += n.offsetTop;
      borde = Math.max(0, -y); // donde empieza la pantalla
      tapado = borde + seguro;
      if (!r.width || !r.height) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // retícula de fondo
      rejilla = [];
      const s = 15;
      for (let y = s / 2; y < H; y += s) for (let x = s / 2; x < W; x += s) rejilla.push(x, y);
      muestrear();
      return true;
    }

    function muestrear() {
      if (!mascara.complete || !mascara.naturalWidth || !W) return;
      // el nombre va centrado en el espacio libre entre lo tapado arriba y el botón de abajo
      const libre = Math.max(60, H - 108 - tapado), rel = mascara.naturalWidth / mascara.naturalHeight;
      const ancho = Math.min(W * .74, 380, libre * .62 * rel), alto = ancho / rel;
      const ox = (W - ancho) / 2, oy = tapado + libre * .5 - alto / 2;
      const paso = Math.max(1.1, ancho / 250); // puntos muy finos y muy juntos: casi no se nota que es una matriz
      const cw = Math.ceil(ancho / paso), ch = Math.ceil(alto / paso);
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const x2 = c.getContext('2d'); x2.drawImage(mascara, 0, 0, cw, ch);
      const d = x2.getImageData(0, 0, cw, ch).data;
      const viejos = puntos;
      puntos = [];
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const a = d[(j * cw + i) * 4 + 3] / 255;
        if (a < .42) continue;
        const tx = ox + i * paso + paso / 2, ty = oy + j * paso + paso / 2;
        // cada punto sale de un lugar al azar alrededor y llega con un retraso según su posición
        const ang = azar(i, j, 1) * Math.PI * 2, dist = (.22 + azar(i, j, 2) * .45) * Math.max(W, H);
        puntos.push({ tx, ty, x: tx, y: ty, vx: 0, vy: 0, a, sx: tx + Math.cos(ang) * dist, sy: ty + Math.sin(ang) * dist * .7,
          d: (i / cw) * .4 + azar(i, j, 3) * .3, r: paso * (.56 + a * .1), u: i / cw, h: 0, k: .5 });
      }
      if (viejos.length && entrada < 0) puntos.forEach((p) => { p.x = p.sx; p.y = p.sy; });
      centro = { x: W / 2, y: oy + alto / 2, rx: ancho * .68, ry: alto * 1.15 };
      // el video de fondo se ve completo: tan grande como quepa entre lo tapado arriba y el borde de abajo
      if (lienzo.parentElement) {
        const cabe = Math.max(80, H - 16 - borde), vh = Math.min(W * 656 / 1280 * 1.35, cabe); // más grande: se recorta un poco de los lados
        lienzo.parentElement.style.setProperty('--lx-vh', vh.toFixed(1) + 'px');
        lienzo.parentElement.style.setProperty('--lx-vt', borde.toFixed(1) + 'px'); // empieza justo en el borde de arriba de la pantalla
      }
    }
    let centro = { x: 0, y: 0, rx: 100, ry: 60 };
    mascara.onload = () => { muestrear(); dibujar(performance.now()); };

    function entrar() {
      entrada = performance.now() + (reducido ? 0 : 450); // empieza cuando la bienvenida ya casi salió: así se ve toda la formación sin tirones
      if (!W) medir();
      if (reducido) entrada -= 10000;
      arrancar();
    }

    function dibujar(ahora) {
      if (!W && !medir()) return;
      const t = (ahora - t0) / 1000;
      const te = entrada < 0 ? -1 : (ahora - entrada) / 1000; // tiempo desde que se entró a la app
      const dt = Math.min(.05, ultimo ? (ahora - ultimo) / 1000 : 1 / 60); ultimo = ahora;
      ctx.clearRect(0, 0, W, H);
      const visible = te < 0 ? 0 : easeOut(te / 1.2);

      // el nombre en puntos de luz (blancos); solo los que están cerca del dedo toman color azul y rojo
      const resorte = 46, freno = 9.5, R = 54, R2 = R * R;
      const barrido = ((t * .16) % 1.6) - .3; // franja de luz que cruza las letras
      const fs = []; dedos.forEach((f) => fs.push(f));
      const NIV = 8, cubos = []; for (let n = 0; n <= NIV; n++) cubos.push([]);
      const calientes = [];
      const enfria = Math.exp(-dt * 1.8);
      if (te >= 0) for (let k = 0; k < puntos.length; k++) {
        const p = puntos[k];
        const e = suave((te - .1 - p.d) / 1.7);
        let cerca = 0;
        if (e < 1) { // llegando
          p.x = p.sx + (p.tx - p.sx) * e; p.y = p.sy + (p.ty - p.sy) * e + Math.sin(e * Math.PI) * -18 * (1 - p.u);
          p.vx = 0; p.vy = 0;
        } else { // en su lugar: resorte + dedos
          let fx = (p.tx - p.x) * resorte - p.vx * freno, fy = (p.ty - p.y) * resorte - p.vy * freno;
          for (let n = 0; n < fs.length; n++) {
            const dx = p.x - fs[n].x, dy = p.y - fs[n].y, d2 = dx * dx + dy * dy;
            if (d2 < R2 && d2 > .01) {
              const d = Math.sqrt(d2), q = 1 - d / R;
              fx += dx / d * q * q * 26000; fy += dy / d * q * q * 26000;
              if (q > cerca) { cerca = q; p.k = .5 + .5 * Math.sin(Math.atan2(dy, dx) + t * 2.4); } // rojo de un lado, azul del otro, girando
            }
          }
          p.vx += fx * dt; p.vy += fy * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        }
        // el color depende de cuánto se movió el punto por el dedo; al volver a su lugar se apaga solo
        const mov = e < 1 ? 0 : Math.min(1, Math.max(cerca * 1.5, Math.hypot(p.x - p.tx, p.y - p.ty) / 12));
        p.h = mov > p.h * enfria ? mov : p.h * enfria;
        const luz = Math.max(0, 1 - Math.abs(p.u - barrido) * 6);
        p.al = Math.min(1, e * 1.4) * (.6 + p.a * .25 + luz * .4);
        p.rr = p.r * (1 + luz * .15) * (e < 1 ? 1.6 - e * .6 : 1);
        if (p.al < .02) continue;
        if (p.h > .04) calientes.push(p);
        else cubos[Math.min(NIV, Math.round(p.al * NIV))].push(p);
      }
      // blancos: un solo trazo por nivel de brillo (rápido aunque sean miles de puntos)
      ctx.fillStyle = '#f4f6fb';
      for (let n = 1; n <= NIV; n++) {
        const c = cubos[n]; if (!c.length) continue;
        ctx.globalAlpha = n / NIV; ctx.beginPath();
        for (let k = 0; k < c.length; k++) { const p = c[k]; ctx.moveTo(p.x + p.rr, p.y); ctx.arc(p.x, p.y, p.rr, 0, 6.2832); }
        ctx.fill();
      }
      // los que toca el dedo: azul y rojo mezclados, que se desvanecen a blanco
      for (let k = 0; k < calientes.length; k++) {
        const p = calientes[k], h = p.h, m = p.k;
        const cr = 255 * m + 40 * (1 - m), cg = 46 * m + 110 * (1 - m), cb = 70 * m + 255 * (1 - m);
        ctx.globalAlpha = Math.min(1, p.al + h * .3);
        ctx.fillStyle = 'rgb(' + ((244 + (cr - 244) * h) | 0) + ',' + ((246 + (cg - 246) * h) | 0) + ',' + ((251 + (cb - 251) * h) | 0) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.rr * (1 + h * .35), 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function cuadro(ahora) {
      raf = 0;
      if (!activo || !vivo) return;
      dibujar(ahora);
      if (!reducido || (entrada > 0 && ahora - entrada < 400)) raf = requestAnimationFrame(cuadro);
    }
    function arrancar() { if (activo && !raf && vivo) { ultimo = 0; raf = requestAnimationFrame(cuadro); } }

    const posicion = (e) => { const r = lienzo.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const zona = lienzo.parentElement || lienzo;
    const abajo = (e) => { dedos.set(e.pointerId, posicion(e)); };
    const mover = (e) => { if (dedos.has(e.pointerId) || e.pointerType === 'mouse') dedos.set(e.pointerId, posicion(e)); };
    const arriba = (e) => { dedos.delete(e.pointerId); };
    zona.addEventListener('pointerdown', abajo, { passive: true });
    zona.addEventListener('pointermove', mover, { passive: true });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => zona.addEventListener(n, arriba, { passive: true }));
    let tam = '';
    const alCambiar = () => { const r = lienzo.getBoundingClientRect(), t2 = Math.round(r.width) + 'x' + Math.round(r.height); if (t2 === tam) return; tam = t2; if (medir()) dibujar(performance.now()); };
    window.addEventListener('resize', alCambiar);
    t0 = performance.now();

    return {
      entrar,
      ajustar: alCambiar,
      activo(si) { activo = !!si; if (activo) { if (!W) medir(); arrancar(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } },
      destruir() { vivo = false; if (raf) cancelAnimationFrame(raf); window.removeEventListener('resize', alCambiar); }
    };
  }

  window.LODE_HERO = { crear };
})();
