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

    let tapado = 0; // parte del lienzo tapada arriba (encabezado / barra de estado)
    function medir() {
      const r = lienzo.getBoundingClientRect();
      const sonda = document.createElement('div'); sonda.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
      document.body.appendChild(sonda); const seguro = sonda.offsetHeight; sonda.remove();
      let y = 0; for (let n = lienzo; n; n = n.offsetParent) y += n.offsetTop;
      tapado = Math.max(0, -y) + seguro;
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
      const paso = Math.max(3.1, ancho / 98);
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
        const ang = Math.random() * Math.PI * 2, dist = (.35 + Math.random() * .75) * Math.max(W, H);
        puntos.push({ tx, ty, x: tx, y: ty, vx: 0, vy: 0, a, sx: tx + Math.cos(ang) * dist, sy: ty + Math.sin(ang) * dist * .7,
          d: (i / cw) * .55 + Math.random() * .35, r: paso * (.3 + a * .14), u: i / cw });
      }
      if (viejos.length && entrada < 0) puntos.forEach((p) => { p.x = p.sx; p.y = p.sy; });
      centro = { x: W / 2, y: oy + alto / 2, rx: ancho * .68, ry: alto * 1.15 };
    }
    let centro = { x: 0, y: 0, rx: 100, ry: 60 };
    mascara.onload = () => { muestrear(); dibujar(performance.now()); };

    function entrar() {
      entrada = performance.now();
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

      // 1) retícula de puntos con una luz que la recorre
      const lx = W * (.5 + Math.sin(t * .23) * .38), ly = H * (.42 + Math.cos(t * .17) * .3), lr = Math.max(W, H) * .42;
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < rejilla.length; k += 2) {
        const x = rejilla[k], y = rejilla[k + 1];
        const dd = Math.hypot(x - lx, y - ly) / lr;
        const a = (.05 + Math.max(0, 1 - dd) * .2) * visible * (1 - y / H * .55);
        if (a < .012) continue;
        ctx.globalAlpha = a;
        ctx.fillRect(x - .7, y - .7, 1.4, 1.4);
      }

      // 2) órbitas punteadas alrededor del nombre
      if (te >= 0) {
        const ao = easeOut((te - .5) / 1.6);
        for (let o = 0; o < 2; o++) {
          const rx = centro.rx * (o ? 1.22 : 1), ry = centro.ry * (o ? 1.5 : 1.1), giro = (o ? -1 : 1) * t * (o ? .11 : .16) + o * 2.1;
          const tramo = Math.PI * 2 * (o ? .62 : .78) * ao, n = Math.floor((rx + ry) * tramo / 7);
          const inc = Math.sin(o ? -.32 : .22);
          for (let k = 0; k < n; k++) {
            const ang = giro + (k / n) * tramo;
            const x = centro.x + Math.cos(ang) * rx, y = centro.y + Math.sin(ang) * ry + Math.cos(ang) * rx * inc * .3;
            const c = color(ang / (Math.PI * 2) + t * .03);
            ctx.globalAlpha = (.16 + .3 * (k / n)) * ao;
            ctx.fillStyle = 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
            ctx.beginPath(); ctx.arc(x, y, .95, 0, 6.2832); ctx.fill();
          }
          // satélite brillante al final de cada órbita
          const angS = giro + tramo, xs = centro.x + Math.cos(angS) * rx, ys = centro.y + Math.sin(angS) * ry + Math.cos(angS) * rx * inc * .3;
          const cs = color(angS / (Math.PI * 2) + t * .03);
          const g = ctx.createRadialGradient(xs, ys, 0, xs, ys, 14);
          g.addColorStop(0, 'rgba(255,255,255,' + (.95 * ao) + ')');
          g.addColorStop(.25, 'rgba(' + (cs[0] | 0) + ',' + (cs[1] | 0) + ',' + (cs[2] | 0) + ',' + (.55 * ao) + ')');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(xs, ys, 14, 0, 6.2832); ctx.fill();
        }
      }

      // 3) el nombre en puntos de luz
      const resorte = 46, freno = 9.5;
      const barrido = ((t * .16) % 1.6) - .3; // franja de luz que cruza las letras
      for (let k = 0; k < puntos.length; k++) {
        const p = puntos[k];
        if (te < 0) continue;
        const e = easeOut((te - .15 - p.d) / 1.25);
        if (e < 1) { // llegando
          p.x = p.sx + (p.tx - p.sx) * e; p.y = p.sy + (p.ty - p.sy) * e + Math.sin(e * Math.PI) * -18 * (1 - p.u);
          p.vx = 0; p.vy = 0;
        } else { // en su lugar: resorte + dedos
          let fx = (p.tx - p.x) * resorte - p.vx * freno, fy = (p.ty - p.y) * resorte - p.vy * freno;
          dedos.forEach((f) => {
            const dx = p.x - f.x, dy = p.y - f.y, d2 = dx * dx + dy * dy, R = 70;
            if (d2 < R * R && d2 > .01) { const d = Math.sqrt(d2), q = (1 - d / R); fx += dx / d * q * q * 26000; fy += dy / d * q * q * 26000; }
          });
          p.vx += fx * dt; p.vy += fy * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        }
        const c = color(p.u * .55 + t * .045 + p.ty / H * .25);
        const luz = Math.max(0, 1 - Math.abs(p.u - barrido) * 6);
        const al = Math.min(1, e * 1.4) * (.55 + p.a * .3 + luz * .45);
        const m = .35 + luz * .65; // la franja de luz los blanquea
        ctx.globalAlpha = al;
        ctx.fillStyle = 'rgb(' + ((c[0] + (255 - c[0]) * m * .8) | 0) + ',' + ((c[1] + (255 - c[1]) * m * .8) | 0) + ',' + ((c[2] + (255 - c[2]) * m * .8) | 0) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + luz * .35) * (e < 1 ? 1.5 - e * .5 : 1), 0, 6.2832); ctx.fill();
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
    const alCambiar = () => { if (medir()) dibujar(performance.now()); };
    window.addEventListener('resize', alCambiar);
    t0 = performance.now();

    return {
      entrar,
      activo(si) { activo = !!si; if (activo) { if (!W) medir(); arrancar(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } },
      destruir() { vivo = false; if (raf) cancelAnimationFrame(raf); window.removeEventListener('resize', alCambiar); }
    };
  }

  window.LODE_HERO = { crear };
})();
