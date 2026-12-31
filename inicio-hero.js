/* LODE · Entrada de la pestaña Inicio, hecha con código (sin video).
   El nombre «Lode» se forma con una matriz de puntos de luz que llegan volando, con brillos magenta, azul y naranja,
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
    let W = 0, H = 0, dpr = 1, puntos = [], raf = 0, activo = false, t0 = 0, entrada = -1, ultimo = 0, vivo = true;
    const dedos = new Map();
    const mascara = new Image();
    mascara.decoding = 'async';
    mascara.src = 'logo-letras-o.webp';

    let tapado = 0, borde = 0; // parte del lienzo tapada arriba (encabezado / barra de estado)
    function medir() {
      const r = { width: lienzo.offsetWidth, height: lienzo.offsetHeight }; // sin transformaciones: así vale lo medido mientras Inicio espera encogido detrás de la bienvenida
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
      muestrear();
      return true;
    }

    let caja = { x: 0, y: 0, w: 1, h: 1 }; // solo el rectángulo de las letras (en px enteros de pantalla): antes se copiaba el lienzo entero dos veces por cuadro
    let mapa = new Map(), formado = null, fx0 = 0, fx1 = 1, fy0 = 0, fy1 = 1, activos = new Set(), FR = 60;
    const desvanece = (y) => y <= fy0 ? 1 : 1 - Math.min(1, (y - fy0) / (fy1 - fy0)) * .42; // difuminado suave de abajo hacia arriba
    function muestrear() {
      if (!mascara.complete || !mascara.naturalWidth || !W) return;
      // el nombre va centrado en el espacio libre entre lo tapado arriba y el botón de abajo
      const libre = Math.max(60, H - 108 - tapado), rel = mascara.naturalWidth / mascara.naturalHeight;
      const ancho = window.LODE_PC ? Math.min(W * .62, 860, libre * .92 * rel) : Math.min(W * .74, 380, libre * .62 * rel), alto = ancho / rel;
      const ox = (W - ancho) / 2, oy = tapado + libre * .5 - alto / 2;
      const paso = Math.max(1.1, ancho / 250); // puntos muy finos y muy juntos: casi no se nota que es una matriz
      const cw = Math.ceil(ancho / paso), ch = Math.ceil(alto / paso);
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const x2 = c.getContext('2d'); x2.drawImage(mascara, 0, 0, cw, ch);
      const d = x2.getImageData(0, 0, cw, ch).data;
      puntos = []; mapa = new Map(); activos = new Set();
      fx0 = ox; fx1 = ox + ancho; fy0 = oy + alto * .4; fy1 = oy + alto;
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const a = d[(j * cw + i) * 4 + 3] / 255;
        if (a < .24) continue; // umbral más bajo: trazo un poco más grueso
        const tx = ox + i * paso + paso / 2, ty = oy + j * paso + paso / 2;
        // cada punto sale de un lugar al azar alrededor y llega con un retraso según su posición
        const ang = azar(i, j, 1) * Math.PI * 2, dist = (.22 + azar(i, j, 2) * .45) * Math.max(W, H);
        const p = { tx, ty, x: tx, y: ty, vx: 0, vy: 0, a: Math.max(a, .55), sx: tx + Math.cos(ang) * dist, sy: ty + Math.sin(ang) * dist * .7,
          d: (i / cw) * .18 + azar(i, j, 3) * .16, r: paso * (.6 + Math.min(1, a) * .1), u: i / cw, h: 0, k: .5, f: 0, vuela: (i + j * 2) % 3 === 0 };
        p.f = desvanece(ty); p.base = .62 + p.a * .25;
        const key = Math.floor(tx / FR) + ',' + Math.floor(ty / FR);
        (mapa.get(key) || mapa.set(key, []).get(key)).push(puntos.length);
        puntos.push(p);
      }
      const m = 14, q = (v) => Math.round(v * dpr) / dpr;
      caja = { x: q(Math.max(0, ox - m)), y: q(Math.max(0, oy - m)), w: 0, h: 0 }; caja.w = q(Math.min(W, ox + ancho + m)) - caja.x; caja.h = q(Math.min(H, oy + alto + 22)) - caja.y;
      hornear();
      centro = { x: W / 2, y: oy + alto / 2, rx: ancho * .68, ry: alto * 1.15 };
      // el video de fondo se ve completo: tan grande como quepa entre lo tapado arriba y el borde de abajo
      if (lienzo.parentElement) {
        const cabe = Math.max(80, H - 16 - borde), vh = Math.min(W * 656 / 1280 * 1.35, cabe); // más grande: se recorta un poco de los lados
        lienzo.parentElement.style.setProperty('--lx-vh', vh.toFixed(1) + 'px');
        lienzo.parentElement.style.setProperty('--lx-vt', borde.toFixed(1) + 'px'); // empieza justo en el borde de arriba de la pantalla
      }
    }
    // el nombre ya formado se pinta una sola vez en una imagen: en reposo solo se copia (rápido y sin tirones)
    function hornear() {
      formado = document.createElement('canvas'); formado.width = Math.max(1, Math.round(caja.w * dpr)); formado.height = Math.max(1, Math.round(caja.h * dpr));
      const g = formado.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, -caja.x * dpr, -caja.y * dpr);
      g.fillStyle = '#f4f6fb';
      const NIV = 10, cubos = []; for (let n = 0; n <= NIV; n++) cubos.push([]);
      puntos.forEach((p) => cubos[Math.min(NIV, Math.round(p.base * NIV))].push(p));
      for (let n = 1; n <= NIV; n++) {
        const c = cubos[n]; if (!c.length) continue;
        g.globalAlpha = n / NIV; g.beginPath();
        for (let k = 0; k < c.length; k++) { const p = c[k]; g.moveTo(p.tx + p.r, p.ty); g.arc(p.tx, p.ty, p.r, 0, 6.2832); }
        g.fill();
      }
      // difuminado de abajo hacia arriba, continuo (sin escalones)
      const fd = g.createLinearGradient(0, fy0, 0, fy1);
      fd.addColorStop(0, 'rgba(0,0,0,1)'); fd.addColorStop(1, 'rgba(0,0,0,.58)');
      g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.fillStyle = fd; g.fillRect(0, 0, W, fy1 + 20);
      g.globalCompositeOperation = 'source-over';
      // velo difuso abajo: una copia pequeña ampliada (desenfocada) que se funde hacia arriba
      const q = document.createElement('canvas'); q.width = Math.max(1, formado.width >> 3); q.height = Math.max(1, formado.height >> 3);
      q.getContext('2d').drawImage(formado, 0, 0, q.width, q.height);
      const v = document.createElement('canvas'); v.width = formado.width; v.height = formado.height;
      const vg = v.getContext('2d'); vg.imageSmoothingEnabled = true; vg.drawImage(q, 0, 0, v.width, v.height);
      const m = vg.createLinearGradient(0, (fy0 - caja.y) * dpr, 0, (fy1 - caja.y + 4) * dpr);
      m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,.5)');
      vg.globalCompositeOperation = 'destination-in'; vg.fillStyle = m; vg.fillRect(0, 0, v.width, v.height);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(v, 0, 0);
    }
    let centro = { x: 0, y: 0, rx: 100, ry: 60 };
    mascara.onload = () => { muestrear(); dibujar(performance.now()); };

    function entrar() {
      entrada = performance.now() + (reducido ? 0 : 90); // casi con el gesto: cuando la bienvenida termina de subir, el nombre ya se está formando
      if (!W) medir();
      if (reducido) entrada = 1; // ya formado, sin animación (con «ahora − 10 s» salía negativo si se entraba en los primeros segundos y el nombre no se dibujaba)
      arrancar();
    }

    // copia una franja de la imagen formada en «aux», recortada con un degradado horizontal
    const aux = document.createElement('canvas'), ax = aux.getContext('2d');
    function mezclar(x0, x1, gr) {
      if (aux.width !== formado.width || aux.height !== formado.height) { aux.width = formado.width; aux.height = formado.height; }
      ax.setTransform(1, 0, 0, 1, 0, 0); ax.globalCompositeOperation = 'source-over'; ax.clearRect(0, 0, aux.width, aux.height);
      const a = Math.max(0, Math.floor((x0 - caja.x) * dpr)), b = Math.min(aux.width, Math.ceil((x1 - caja.x) * dpr)); if (b <= a) return;
      ax.drawImage(formado, a, 0, b - a, aux.height, a, 0, b - a, aux.height);
      ax.globalCompositeOperation = 'destination-in'; ax.setTransform(dpr, 0, 0, dpr, -caja.x * dpr, 0); ax.fillStyle = gr; ax.fillRect(caja.x + a / dpr, 0, (b - a) / dpr, caja.h);
    }
    const VUELO = .85, FIN = 1.3; // segundos que tarda cada punto y que dura toda la formación (antes 1,7 y 2,6)
    function dibujar(ahora) {
      if (!W && !medir()) return;
      if (!formado) return;
      const t = (ahora - t0) / 1000;
      const te = entrada < 0 ? -1 : (ahora - entrada) / 1000; // tiempo desde que se entró a la app
      const dt = Math.min(.05, ultimo ? (ahora - ultimo) / 1000 : 1 / 60); ultimo = ahora;
      ctx.clearRect(0, 0, W, H);
      if (te < 0) return;
      ctx.fillStyle = '#f4f6fb';

      if (te < FIN) {
        // 1) el nombre aparece de izquierda a derecha conforme llegan los puntos (máscara con degradado: sin franjas)
        const gr = ctx.createLinearGradient(fx0, 0, fx1, 0);
        for (let n = 0; n <= 16; n++) {
          const u = n / 16, al = suave((te - (u * .18 + .06)) / VUELO), v = Math.max(0, Math.min(1, (al - .55) / .45));
          gr.addColorStop(u, 'rgba(0,0,0,' + (v * v * (3 - 2 * v)).toFixed(3) + ')');
        }
        mezclar(fx0 - 4, fx1 + 4, gr);
        ctx.drawImage(aux, caja.x, caja.y, caja.w, caja.h);
        // 2) una parte de los puntos vuela a su lugar y se funde al llegar
        const NIV = 6, cubos = []; for (let n = 0; n <= NIV; n++) cubos.push([]);
        for (let k = 0; k < puntos.length; k++) {
          const p = puntos[k]; if (!p.vuela) continue;
          const e = suave((te - p.d) / VUELO);
          if (e >= .995) continue;
          const llega = Math.max(0, (e - .7) / .3);
          const al = Math.min(1, e * 1.6) * (1 - llega * llega) * .95 * p.f;
          if (al < .03) continue;
          p.x = p.sx + (p.tx - p.sx) * e; p.y = p.sy + (p.ty - p.sy) * e + Math.sin(e * Math.PI) * -18 * (1 - p.u);
          p.rr = p.r * (1.9 - e * .9);
          cubos[Math.min(NIV, Math.round(al * NIV))].push(p);
        }
        for (let n = 1; n <= NIV; n++) {
          const c = cubos[n]; if (!c.length) continue;
          ctx.globalAlpha = n / NIV; ctx.beginPath();
          for (let k = 0; k < c.length; k++) { const p = c[k], l = p.rr * 1.78; ctx.rect(p.x - l / 2, p.y - l / 2, l, l); } // miden 2 o 3 píxeles y van volando: cuadrados se ven igual que círculos y cuestan mucho menos
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        return;
      }

      // ---------- en reposo: la imagen ya formada + franja de luz + solo los puntos que mueve el dedo ----------
      ctx.globalAlpha = 1; ctx.drawImage(formado, caja.x, caja.y, caja.w, caja.h);
      const barrido = ((t * .16) % 3.2) - .3; // franja de luz que cruza las letras
      if (!reducido && barrido > -.2 && barrido < 1.2) {
        const cx = fx0 + barrido * (fx1 - fx0), an = (fx1 - fx0) / 6;
        const gr = ctx.createLinearGradient(cx - an, 0, cx + an, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, 'rgba(0,0,0,.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        mezclar(cx - an, cx + an, gr);
        ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(aux, caja.x, caja.y, caja.w, caja.h);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }

      // los dedos despiertan solo a los puntos cercanos
      const resorte = 46, freno = 9.5, R = 54, R2 = R * R;
      const fs = []; dedos.forEach((f) => fs.push(f));
      fs.forEach((f) => {
        const ci = Math.floor(f.x / FR), cj = Math.floor(f.y / FR);
        for (let a = ci - 1; a <= ci + 1; a++) for (let b = cj - 1; b <= cj + 1; b++) {
          const l = mapa.get(a + ',' + b); if (l) for (let k = 0; k < l.length; k++) if (!activos.has(l[k])) { const p = puntos[l[k]]; p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; activos.add(l[k]); }
        }
      });
      if (!activos.size) return;
      const enfria = Math.exp(-dt * 1.8), quietos = [], blancos = [], calientes = [];
      activos.forEach((idx) => {
        const p = puntos[idx];
        let fx = (p.tx - p.x) * resorte - p.vx * freno, fy = (p.ty - p.y) * resorte - p.vy * freno, cerca = 0;
        for (let n = 0; n < fs.length; n++) {
          const dx = p.x - fs[n].x, dy = p.y - fs[n].y, d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > .01) {
            const d = Math.sqrt(d2), q = 1 - d / R;
            fx += dx / d * q * q * 26000; fy += dy / d * q * q * 26000;
            if (q > cerca) { cerca = q; p.k = .5 + .5 * Math.sin(Math.atan2(dy, dx) + t * 2.4); } // rojo de un lado, azul del otro, girando
          }
        }
        p.vx += fx * dt; p.vy += fy * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        const desp = Math.hypot(p.x - p.tx, p.y - p.ty);
        const mov = Math.min(1, Math.max(cerca * 1.5, desp / 12));
        p.h = mov > p.h * enfria ? mov : p.h * enfria;
        if (!cerca && desp < .08 && Math.abs(p.vx) + Math.abs(p.vy) < 2 && p.h < .03) { p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; p.h = 0; quietos.push(idx); return; }
        if (p.h > .04) calientes.push(p); else blancos.push(p);
      });
      quietos.forEach((i) => activos.delete(i));
      if (!blancos.length && !calientes.length) return;
      // se borra su lugar en la imagen y se pintan donde están ahora
      ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1; ctx.beginPath();
      blancos.concat(calientes).forEach((p) => { const r = p.r * 1.35; ctx.moveTo(p.tx + r, p.ty); ctx.arc(p.tx, p.ty, r, 0, 6.2832); });
      ctx.fill(); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#f4f6fb'; ctx.beginPath();
      blancos.forEach((p) => { ctx.moveTo(p.x + p.r, p.y); ctx.arc(p.x, p.y, p.r, 0, 6.2832); });
      ctx.globalAlpha = .85; ctx.fill();
      // los que toca el dedo: azul y rojo mezclados, que se desvanecen a blanco
      for (let k = 0; k < calientes.length; k++) {
        const p = calientes[k], h = p.h, m = p.k;
        const cr = 255 * m + 40 * (1 - m), cg = 46 * m + 110 * (1 - m), cb = 70 * m + 255 * (1 - m);
        ctx.globalAlpha = Math.min(1, p.base + h * .3);
        ctx.fillStyle = 'rgb(' + ((244 + (cr - 244) * h) | 0) + ',' + ((246 + (cg - 246) * h) | 0) + ',' + ((251 + (cb - 251) * h) | 0) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + h * .35), 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    let limpio = false;
    function cuadro(ahora) {
      raf = 0;
      if (!activo || !vivo) return;
      // v273: ya formado y sin dedos encima basta con ~30 cuadros por segundo, y al deslizar se queda quieto (antes copiaba el lienzo entero 60 veces por segundo)
      var calma = entrada > 0 && ahora - entrada > FIN * 1000 + 100 && !dedos.size && !activos.size;
      // …y entre una franja de luz y la siguiente la imagen no cambia: no se vuelve a pintar
      var franja = (((ahora - t0) / 1000 * .16) % 3.2) - .3, luz = franja > -.25 && franja < 1.25;
      if (!calma || luz) limpio = false;
      if (calma && !luz) { if (!limpio) { dibujar(ahora); limpio = true; } }
      else if (!calma || (ahora - ultimo > 31 && !document.documentElement.classList.contains('desplazando'))) dibujar(ahora);
      if (!reducido || (entrada > 0 && ahora - entrada < 400)) raf = requestAnimationFrame(cuadro);
    }
    function arrancar() { if (activo && !raf && vivo) { ultimo = 0; limpio = false; raf = requestAnimationFrame(cuadro); } }

    const posicion = (e) => { const r = lienzo.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const zona = lienzo.parentElement || lienzo;
    const abajo = (e) => { dedos.set(e.pointerId, posicion(e)); };
    const mover = (e) => { if (dedos.has(e.pointerId) || e.pointerType === 'mouse') dedos.set(e.pointerId, posicion(e)); };
    const arriba = (e) => { dedos.delete(e.pointerId); };
    zona.addEventListener('pointerdown', abajo, { passive: true });
    zona.addEventListener('pointermove', mover, { passive: true });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => zona.addEventListener(n, arriba, { passive: true }));
    let tam = '';
    const alCambiar = () => { const t2 = lienzo.offsetWidth + 'x' + lienzo.offsetHeight; if (t2 === tam) return; tam = t2; limpio = false; if (medir()) dibujar(performance.now()); };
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
