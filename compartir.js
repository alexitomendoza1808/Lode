/* LODE · Tarjetas para compartir (31 dic 2026). Se carga solo al tocar «Compartir» (abrirCompartir en index.html) y vive en su propio shadow root.
   - entreno(api, sesion): UNA lámina negra y sobria con la «huella» del entreno (una barra por serie).
   - mes(api): el repaso del mes, hasta 5 láminas a todo color con el avatar 3D, los discos que movió, sus días, sus músculos y su mejor avance.
   Las imágenes se dibujan en el teléfono (1080 × 1920) y nunca salen de ahí solas: la persona elige compartir o guardar.
   No llevan peso corporal, comidas, usuario ni código. Lo importante va entre y = 250 y y = 1600: arriba y abajo las historias ponen sus botones. */
(function () {
  'use strict';
  const W = 1080, H = 1920, M = 90, UNB = "'Unbounded Lode',sans-serif", MON = "'Montserrat Lode',-apple-system,system-ui,sans-serif";
  const n0 = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 }), n1 = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });
  const May = (t) => t.charAt(0).toUpperCase() + t.slice(1), pl = (n, a, b) => (n === 1 ? a : b);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), css = (c, a) => 'rgba(' + c.map(Math.round).join(',') + ',' + (a == null ? 1 : a) + ')', mez = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const lum = (c) => c.reduce((s, v, i) => { v /= 255; return s + [.2126, .7152, .0722][i] * (v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); }, 0);
  const tinta = (c) => (lum(c) > .32 ? [8, 9, 12] : [255, 255, 255]);
  const NEGRO = [8, 9, 12], BLANCO = [255, 255, 255];
  const imagen = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

  /* ---------- lápiz ---------- */
  function lienzo(fondo) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = css(fondo); x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; return x; }
  function letra(x, peso, tam, fam, col) { x.font = peso + ' ' + tam + 'px ' + fam; if (col) x.fillStyle = col; if ('letterSpacing' in x) x.letterSpacing = (fam === UNB ? -.035 : -.01) * tam + 'px'; }
  function parrafo(x, t, ancho) { const l = []; let a = ''; t.split(' ').forEach((p) => { const b = a ? a + ' ' + p : p; if (a && x.measureText(b).width > ancho) { l.push(a); a = p; } else a = b; }); if (a) l.push(a); return l; }
  function cabe(x, t, peso, fam, max, min, ancho, lineas) { // el tamaño más grande con el que el texto entra; si ni así, puntos suspensivos
    for (let s = max; s >= min; s -= 2) { letra(x, peso, s, fam); const l = parrafo(x, t, ancho); if (l.length <= lineas && l.every((q) => x.measureText(q).width <= ancho)) return { s, l }; }
    letra(x, peso, min, fam); const l = parrafo(x, t, ancho), r = l.slice(0, lineas); r.forEach((q, i) => { if ((i === lineas - 1 && l.length > lineas) || x.measureText(q).width > ancho) { while (q && x.measureText(q + '…').width > ancho) q = q.slice(0, -1); r[i] = q.trim() + '…'; } }); return { s: min, l: r };
  }
  function bloque(x, t, y, o) { // escribe hacia abajo desde y (borde de arriba); devuelve dónde termina
    const c = cabe(x, t, o.peso, o.fam, o.max, o.min || o.max, o.ancho || W - 2 * M, o.lineas || 1), al = o.alto || 1.02; letra(x, o.peso, c.s, o.fam, o.col); x.textAlign = o.al || 'left';
    c.l.forEach((q, i) => x.fillText(q, o.x == null ? M : o.x, y + c.s * (.8 + i * al))); x.textAlign = 'left'; return y + c.s * (.8 + (c.l.length - 1) * al + .24);
  }
  function caja(x, a, b, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function logo(x, im, y, col, al) { // el logo es una silueta: se tiñe del color de la letra
    if (!im) { letra(x, 800, 54, UNB, css(col)); x.fillText('Lode', M, y + 50); return; }
    const w = 176, h = w * im.naturalHeight / im.naturalWidth, c = document.createElement('canvas'); c.width = w; c.height = Math.ceil(h); const q = c.getContext('2d'); q.drawImage(im, 0, 0, w, h); q.globalCompositeOperation = 'source-in'; q.fillStyle = css(col); q.fillRect(0, 0, w, h + 1); x.drawImage(c, al === 'der' ? W - M - w : M, y);
  }

  /* ---------- datos ---------- */
  const ef = (api, r) => api.seriesDe(r).filter((s) => s.tipo !== 'w');
  const enLibras = (api, rs) => { const n = rs.filter((r) => r.u === 'lb' || api.unidad(r.nombre) === 'lb').length; return n > rs.length / 2; };
  const pesoTxt = (api, r, kg) => { const u = r.u === 'lb' || api.unidad(r.nombre) === 'lb' ? 'lb' : 'kg'; return n1.format(api.aUnidad(kg, u)) + ' ' + u; };
  const LB = .45359237;
  function volumen(api, rs) { return rs.reduce((s, r) => s + ef(api, r).reduce((a, q) => a + q.reps * q.peso, 0), 0); }
  function repes(api, rs) { return rs.reduce((s, r) => s + ef(api, r).reduce((a, q) => a + q.reps, 0), 0); }
  const durar = (ms) => { const m = Math.max(1, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? h + ' h ' + (m % 60 ? m % 60 + ' min' : '') : m + ' min'; };

  /* ==================== UN ENTRENO ==================== */
  function dibujarEntreno(api, s, im) {
    const x = lienzo(NEGRO), A = api.colores().a, rs = s.registros.slice().sort((a, b) => a.fecha - b.fecha), gris = 'rgba(255,255,255,.6)';
    let y = bloque(x, May(new Date(s.inicio).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })), 262, { peso: 500, max: 36, fam: MON, col: gris }) + 14;
    y = bloque(x, s.nombre || 'Entreno', y, { peso: 600, max: 104, min: 60, lineas: 2, fam: MON, col: '#fff', alto: 1.08 });
    // la huella: una barra por serie, agrupadas por ejercicio. Alto = trabajo de esa serie frente a la mejor de ese ejercicio en este entreno
    const ej = new Map(); rs.forEach((r) => { const k = api.clave(r.nombre); if (!ej.has(k)) ej.set(k, { nombre: r.nombre, s: [] }); api.seriesDe(r).forEach((q, j) => ej.get(k).s.push({ r, reps: q.reps, peso: q.peso, w: q.tipo === 'w', rec: ((api.records[r.id] || [])[j] || []).length > 0 })); });
    const grupos = [...ej.values()], total = grupos.reduce((n, g) => n + g.s.length, 0), y0 = Math.max(y + 60, 600), y1 = y0 + 380, hueco = grupos.length > 1 ? Math.min(44, 300 / grupos.length) : 0, sep = Math.min(total > 30 ? 5 : 9, 300 / total);
    const an = Math.max(1.5, Math.min(64, (W - 2 * M - hueco * (grupos.length - 1) - sep * (total - grupos.length)) / total)); let px = M;
    grupos.forEach((g) => {
      const t = (q) => (q.peso > 0 ? q.peso * q.reps : q.reps), mx = Math.max(...g.s.map(t), 1);
      g.s.forEach((q) => { const h = Math.max(an, (y1 - y0) * (.16 + .84 * Math.pow(t(q) / mx, 1.6))); caja(x, px, y1 - h, an, h, an / 2); if (q.w) { x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 3; x.stroke(); } else { x.fillStyle = q.rec ? css(A) : 'rgba(255,255,255,.9)'; x.fill(); } px += an + sep; }); px += hueco - sep;
    });
    const recs = grupos.reduce((n, g) => n + g.s.filter((q) => q.rec).length, 0); y = y1 + 26;
    if (recs) { x.fillStyle = css(A); x.beginPath(); x.arc(M + 11, y + 22, 11, 0, 7); x.fill(); bloque(x, recs === 1 ? 'Un récord nuevo' : recs + ' récords nuevos', y + 6, { x: M + 36, peso: 500, max: 32, fam: MON, col: '#fff' }); } else bloque(x, 'Cada barra es una serie', y + 6, { peso: 500, max: 32, fam: MON, col: gris });
    // tres cifras
    const vol = volumen(api, rs), lb = enLibras(api, rs), nS = rs.reduce((n, r) => n + ef(api, r).length, 0), cif = [];
    if (s.fin > s.inicio + 60000 && s.fin - s.inicio < 6 * 36e5) cif.push([durar(s.fin - s.inicio), 'Duración']);
    cif.push([n0.format(nS), pl(nS, 'Serie', 'Series')], vol > 0 ? [n0.format(lb ? vol / LB : vol) + (lb ? ' lb' : ' kg'), 'Peso movido'] : [n0.format(repes(api, rs)), 'Repeticiones']);
    y += 100; const col = (W - 2 * M) / cif.length;
    cif.forEach(([v, t], i) => { const a = M + col * i; bloque(x, v, y, { x: a, ancho: col - 24, peso: 600, max: 62, min: 34, fam: MON, col: '#fff' }); bloque(x, t, y + 74, { x: a, peso: 500, max: 30, fam: MON, col: gris }); });
    y += 150; x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(M, y, W - 2 * M, 2); y += 26;
    // la mejor serie de cada ejercicio, los que quepan; los récords primero si no caben todos
    const lim = Math.max(1, Math.min(6, Math.floor((1560 - y) / 62))), filas = grupos.map((g) => { const b = g.s.filter((q) => !q.w).reduce((m, q) => (!m || q.rec > m.rec || (q.rec === m.rec && api.e1rm(q.peso, q.reps) > api.e1rm(m.peso, m.reps)) ? q : m), null); return b && { g, b }; }).filter(Boolean);
    let ver = filas; if (filas.length > lim) { const e = new Set(filas.slice().sort((a, b) => b.b.rec - a.b.rec).slice(0, lim - 1)); ver = filas.filter((f) => e.has(f)); }
    ver.forEach(({ g, b }) => { const v = b.peso > 0 ? pesoTxt(api, b.r, b.peso) + ' × ' + b.reps : b.reps + ' reps'; letra(x, 600, 34, MON); const aw = x.measureText(v).width; bloque(x, g.nombre, y, { peso: 500, max: 34, min: 34, ancho: W - 2 * M - aw - 60, fam: MON, col: 'rgba(255,255,255,.82)' }); bloque(x, v, y, { x: W - M, al: 'right', peso: 600, max: 34, fam: MON, col: '#fff' }); if (b.rec) { x.fillStyle = css(A); x.beginPath(); x.arc(W - M - aw - 24, y + 17, 8, 0, 7); x.fill(); } y += 62; });
    if (ver.length < filas.length) { const k = filas.length - ver.length; bloque(x, 'y ' + k + pl(k, ' ejercicio más', ' ejercicios más'), y, { peso: 500, max: 32, fam: MON, col: gris }); }
    logo(x, im.logo, 1602, BLANCO);
    const mus = api.grupos(rs).slice(0, 3); if (mus.length) bloque(x, mus.join(', '), 1614, { x: W - M, al: 'right', ancho: 640, peso: 500, max: 32, min: 24, fam: MON, col: gris });
    return [x.canvas];
  }

  /* ==================== UN ENTRENO, SIN FONDO (v289) ====================
     Pedido de Alejandro: más profesional y sin fondo, como la de Strava, para ponerla encima de una foto. El mapa corporal (frente y
     espalda) con los músculos de ese entreno encendidos va al centro, y debajo sus datos. PNG transparente de 1080 × 1920.
     Letras blancas con una sombra suave: se leen sobre cualquier foto. */
  function musculosEntreno(api, rs) { // series por músculo: principal 1, secundario 0,5
    const m = {}; rs.forEach((r) => { const q = api.musculosDe(r), n = ef(api, r).length || api.seriesDe(r).length; if (!q) return; m[q.p] = (m[q.p] || 0) + n; (q.s || []).forEach((k) => { m[k] = (m[k] || 0) + n * .5; }); });
    const d = { mus: {} }; Object.keys(m).forEach((k) => { d.mus[k] = { size: m[k] }; }); return d;
  }
  function sombra(x, on) { x.shadowColor = on ? 'rgba(0,0,0,.55)' : 'transparent'; x.shadowBlur = on ? 18 : 0; x.shadowOffsetY = on ? 2 : 0; }
  async function dibujarEntrenoSinFondo(api, s, im) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.clearRect(0, 0, W, H); x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
    const A = api.colores().a, rs = s.registros.slice().sort((a, b) => a.fecha - b.fecha), suave = 'rgba(255,255,255,.78)';
    sombra(x, true);
    logo(x, im.logo, 196, BLANCO);
    bloque(x, May(new Date(s.inicio).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })), 204, { x: W - M, al: 'right', ancho: 640, peso: 500, max: 32, fam: MON, col: suave });
    let y = bloque(x, s.nombre || 'Entreno', 292, { peso: 700, max: 96, min: 56, lineas: 2, fam: MON, col: '#fff', alto: 1.06 });
    // el mapa corporal, protagonista
    sombra(x, false);
    const mapa = await cuerpo(api, musculosEntreno(api, rs), A), top = Math.max(y + 6, 462), alto = 840;
    if (mapa) { const w = Math.min(W, alto * mapa.width / mapa.height), h = w * mapa.height / mapa.width; x.drawImage(mapa, (W - w) / 2, top + (alto - h) / 2, w, h); }
    y = top + alto + 24;
    // los músculos del día, en píldoras de cristal
    sombra(x, true);
    const gr = api.grupos(rs).slice(0, 4);
    if (gr.length) {
      letra(x, 600, 34, MON); const pad = 30, hh = 66, gap = 14, an = gr.map((t) => x.measureText(t).width + pad * 2), tot = an.reduce((a, b) => a + b, 0) + gap * (gr.length - 1); let px = Math.max(M, (W - tot) / 2);
      gr.forEach((t, i) => { sombra(x, false); caja(x, px, y, an[i], hh, hh / 2); x.fillStyle = i ? 'rgba(255,255,255,.16)' : css(A, .9); x.fill(); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 2; x.stroke(); sombra(x, !!i); letra(x, 600, 34, MON, i ? '#fff' : css(tinta(A))); x.fillText(t, px + pad, y + 45); px += an[i] + gap; });
      y += hh + 56;
    }
    // las cifras
    const vol = volumen(api, rs), lb = enLibras(api, rs), nS = rs.reduce((n, r) => n + ef(api, r).length, 0), cif = [];
    if (s.fin > s.inicio + 60000 && s.fin - s.inicio < 6 * 36e5) cif.push([durar(s.fin - s.inicio), 'Tiempo']);
    cif.push([n0.format(nS), pl(nS, 'Serie', 'Series')], vol > 0 ? [n0.format(lb ? vol / LB : vol) + (lb ? ' lb' : ' kg'), 'Peso movido'] : [n0.format(repes(api, rs)), 'Repeticiones']);
    const recs = rs.reduce((n, r) => n + (api.records[r.id] || []).filter((f) => f && f.length).length, 0); if (recs) cif.push([String(recs), pl(recs, 'Récord', 'Récords')]);
    const col = (W - 2 * M) / cif.length;
    cif.forEach(([v, t], i) => { const a = M + col * (i + .5); bloque(x, v, y, { x: a, al: 'center', ancho: col - 16, peso: 700, max: 66, min: 34, fam: MON, col: '#fff' }); bloque(x, t.toUpperCase(), y + 82, { x: a, al: 'center', ancho: col - 16, peso: 600, max: 24, fam: MON, col: suave }); if (i) { sombra(x, false); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(M + col * i - 1, y + 8, 2, 100); sombra(x, true); } });
    sombra(x, false);
    return [c];
  }
  function entrenoSinFondo(api, s, im) { return dibujarEntrenoSinFondo(api, s, im); }
  /* v289 · la imagen para publicar dentro del resumen del entreno (sin ventana encima): vista previa, Compartir y Guardar */
  let urlIncrustada = ''; // v289: la imagen del resumen anterior se suelta al dibujar la siguiente
  function incrustar(api, s, cont) {
    if (!s || !s.registros.length || !cont) return;
    if (urlIncrustada) { URL.revokeObjectURL(urlIncrustada); urlIncrustada = ''; }
    cont.textContent = ''; cont.classList.add('ci');
    const v = h('div.ci-vista', { role: 'status' }, h('div.ci-gira'), h('span', null, 'Preparando tu imagen…')), bC = h('button.ci-pri', { disabled: true }, 'Compartir'), bG = h('button.ci-sec', { disabled: true }, 'Guardar sin fondo'), msg = h('p.ci-msg', { role: 'status' });
    cont.append(v, h('div.ci-botones', null, bC, bG), msg);
    const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), d = new Date(s.inicio);
    const puede = (f) => { try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [f] })); } catch (e) { return false; } };
    let arch = null, url = '';
    const baja = () => { const a = document.createElement('a'); a.href = url; a.download = arch.name; document.body.append(a); a.click(); a.remove(); };
    const comparte = async () => { msg.textContent = ''; if (!puede(arch)) { baja(); msg.textContent = 'Imagen guardada. Ya la puedes subir.'; return; } try { await navigator.share({ files: [arch] }); } catch (e) { if (e && e.name === 'AbortError') return; msg.textContent = IOS ? 'No se pudo abrir el menú. Mantén pulsada la imagen y elige «Guardar en Fotos».' : 'No se pudo abrir el menú de compartir. Guarda la imagen y súbela desde tus fotos.'; } };
    bC.addEventListener('click', comparte);
    bG.addEventListener('click', () => { if (IOS && puede(arch)) { comparte(); msg.textContent = 'Elige «Guardar imagen» en el menú: queda sin fondo en tus fotos.'; return; } baja(); msg.textContent = 'Imagen guardada sin fondo.'; });
    const vuelta = turno; let suelta = () => {}; turno = new Promise((ok) => { suelta = ok; }); // el mapa 3D no se monta junto con otro dibujo
    (async () => {
      try {
        if (document.fonts) await Promise.all([document.fonts.load("600 40px 'Montserrat Lode'", 'Áñ1'), document.fonts.load("700 40px 'Montserrat Lode'", 'Áñ1'), document.fonts.load("500 40px 'Montserrat Lode'", 'Áñ1')]).catch(() => {});
        await Promise.race([vuelta, espera(20000)]);
        const im = { logo: await imagen('logo-letras-o.webp') }, [c] = await dibujarEntrenoSinFondo(api, s, im);
        const b = await new Promise((ok) => c.toBlob(ok, 'image/png')); c.width = c.height = 1; if (!b) throw new Error('imagen');
        arch = new File([b], 'lode-entreno-' + api.dia(d.getTime()) + '.png', { type: 'image/png' }); url = urlIncrustada = URL.createObjectURL(arch);
        if (!cont.isConnected) { URL.revokeObjectURL(url); return; }
        v.textContent = ''; v.removeAttribute('role'); v.append(h('img', { src: url, alt: 'Tu entreno de hoy, listo para publicar' })); [bC, bG].forEach((x) => { x.disabled = false; });
      } catch (e) { console.warn('imagen', e); v.textContent = ''; v.append(h('span', null, 'No se pudo crear la imagen. Vuelve a intentarlo desde Perfil → Registro de entrenos.')); }
      finally { suelta(); }
    })();
  }

  /* ==================== EL MES ==================== */
  const NMES = (k) => May(new Date(Math.floor(k / 12), k % 12, 1).toLocaleDateString('es-MX', { month: 'long' })), llaveMes = (t) => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); };
  function datosMes(api, k) {
    const rs = api.registros.filter((r) => llaveMes(r.fecha) === k), dias = new Set(rs.map((r) => new Date(r.fecha).getDate())), ses = new Set(rs.map(api.sesionDe));
    const vol = volumen(api, rs), series = rs.reduce((n, r) => n + ef(api, r).length, 0), ini = new Date(Math.floor(k / 12), k % 12, 1).getTime();
    // mejor avance: la fuerza estimada de este mes contra lo mejor de antes; hace falta haberlo hecho antes
    const m = new Map(); api.registros.forEach((r) => { if (llaveMes(r.fecha) > k) return; const c = api.clave(r.nombre); ef(api, r).forEach((q) => { if (!(q.peso > 0) || q.reps > 12) return; const v = api.e1rm(q.peso, q.reps), e = m.get(c) || {}, l = r.fecha < ini ? 'a' : 'b'; if (!e[l] || v > e[l].v) e[l] = { v, r, peso: q.peso, reps: q.reps }; m.set(c, e); }); });
    const av = [...m.values()].filter((e) => e.a && e.b && e.b.v > e.a.v * 1.005).sort((p, q) => q.b.v / q.a.v - p.b.v / p.a.v)[0] || null, top = rs.reduce((z, r) => ef(api, r).reduce((w, q) => (q.peso > 0 && (!w || q.peso > w.b.peso || (q.peso === w.b.peso && q.reps > w.b.reps)) ? { b: { r, peso: q.peso, reps: q.reps } } : w), z), null);
    const mus = {}; rs.forEach((r) => { const q = api.musculosDe(r); if (q) (mus[q.p] = mus[q.p] || new Set()).add(new Date(r.fecha).getDate()); });
    // el ejercicio con más trabajo es el que hace el avatar en la portada
    const por = new Map(); rs.forEach((r) => { const c = api.clave(r.nombre), e = por.get(c) || { r, n: 0 }; e.n += ef(api, r).reduce((a, q) => a + q.reps * Math.max(q.peso, 5), 0); if (r.peso >= e.r.peso) e.r = r; por.set(c, e); });
    return { k, rs, dias, ses: ses.size, vol, series, av, top, mus, fav: [...por.values()].sort((a, b) => b.n - a.n)[0], lb: enLibras(api, rs), curso: k === llaveMes(Date.now()) };
  }
  const tope = (p, ms) => Promise.race([p, espera(ms).then(() => { throw new Error('tardó demasiado'); })]); // una descarga colgada no debe dejar la tarjeta esperando
  async function avatar(api, d, sigue) { // el avatar 3D de la persona haciendo su ejercicio del mes, con su peso. null si el teléfono no puede
    if (!d.fav || (navigator.deviceMemory && navigator.deviceMemory <= 2)) return null;
    let mo = null; const c = document.createElement('div'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:fixed;left:-700px;top:0;width:540px;height:960px;overflow:hidden;pointer-events:none;contain:strict'; document.body.append(c);
    try {
      const m = await tope(api.modulo3d(), 20000); if (!sigue()) return null; let listo; const p = new Promise((ok) => { listo = ok; });
      mo = m.crearMotor(c, { estudio: api.estudio(), calidadFija: true, avatar: api.archivoAvatar(), alAvatar: (b) => listo(b), alPerder: () => listo(false) }); if (!mo) return null;
      mo.pausar(true); const fin = Date.now() + 20000; let va = null; p.then((b) => { va = b; }); while (va === null && sigue() && Date.now() < fin) await espera(60); if (!va || !sigue()) return null; // si cambia de mes o cierra, se suelta el motor ya
      const r = d.fav.r; let a = api.escena(r); for (let i = 0; !a && i < 20; i++) { await espera(50); a = api.escena(r); } // la lista de animaciones llega un instante después del motor
      if (!a || !mo.ejercicio(a.ejercicio)) return null;
      mo.estilo({ discos: a.discos, etiqueta: false }); mo.carga(a.carga); if (mo.margenes) mo.margenes(240, 265, 0); await espera(160);
      for (let i = 0; i < 12; i++) mo.avanzar(.12); mo.fase(.62); mo.avanzar(0);
      const l = mo._dbg.renderer.domElement, f = document.createElement('canvas'); f.width = W; f.height = H; f.getContext('2d').drawImage(l, 0, 0, W, H); return f; // en la misma tarea que el dibujo: la imagen sigue ahí
    } catch (e) { console.warn("avatar", e); return null; } finally { if (mo) try { mo.destruir(); } catch (e) { /* nada */ } c.remove(); }
  }
  async function cuerpo(api, d, color) { // el mapa corporal (frente y espalda) con lo que trabajó encendido
    const pesos = new Float32Array(32), mx = Math.max(1, ...Object.values(d.mus).map((s) => s.size)); api.ordenMusculos.forEach((k, i) => { const n = d.mus[k] ? d.mus[k].size : 0; pesos[i + 1] = n ? .42 + .58 * n / mx : 0; });
    const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;left:-1200px;top:0;width:1000px;height:1060px;pointer-events:none'; document.body.append(c); let v = null;
    try { const V = await tope(api.visorMapa(), 12000), B = await tope(V.cargar(api.archivoMapa()), 12000); v = V.crear(c, B, { pesos, color, quieto: true, captura: true }); if (!v) throw new Error('sin webgl'); v._.foto(0); v._.foto(0); const f = document.createElement('canvas'); f.width = c.width; f.height = c.height; f.getContext('2d').drawImage(c, 0, 0); return f; }
    catch (e) {
      if (api.mapa2d) try { const d2 = document.createElement('canvas'); await tope(api.mapa2d(d2, pesos, color), 10000); if (d2.width > 1) return d2; } catch (e2) { /* sigue con la imagen */ } // v289: sin WebGL, el 2D con lo trabajado encendido
      return await tope(imagen('mapa-' + api.sexo() + '.webp'), 8000).catch(() => null);
    } finally { if (v) try { v.parar(); } catch (e) { /* nada */ } c.remove(); }
  }
  function discoAcostado(x, cx, y, rx, g, base, luz) { // un disco visto un poco desde arriba, para apilar
    const ry = rx * .2; x.fillStyle = css(mez(base, NEGRO, .42)); x.beginPath(); x.ellipse(cx, y + g, rx, ry, 0, 0, Math.PI); x.lineTo(cx - rx, y); x.ellipse(cx, y, rx, ry, 0, Math.PI, 0, true); x.closePath(); x.fill();
    const gr = x.createLinearGradient(cx - rx, 0, cx + rx, 0); gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(.3, 'rgba(255,255,255,.2)'); gr.addColorStop(.62, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.36)'); x.fillStyle = gr; x.fill();
    const el = (k, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(cx, y, rx * k, ry * k, 0, 0, 7); x.fill(); }; el(1, css(mez(base, luz, .12))); el(.8, css(mez(base, NEGRO, .2))); el(.34, css(mez(base, luz, .24))); el(.13, css(NEGRO));
  }
  async function dibujarMes(api, k, im, sigue = () => true) {
    const d = datosMes(api, k), { a: A, b: B } = api.colores(), nombre = NMES(k), sal = [], foto = await avatar(api, d, sigue); if (!sigue()) return sal; const mapa = await cuerpo(api, d, A); // uno tras otro: dos motores 3D a la vez pesan demasiado
    /* 1 · portada */
    { const x = lienzo(mez(A, NEGRO, .1)), ti = tinta(A);
      if (foto) { x.drawImage(foto, 0, 0); x.globalCompositeOperation = 'color'; x.fillStyle = css(A, .3); x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
      else if (mapa) { const w = 1040, h = w * mapa.height / mapa.width; x.fillStyle = css(NEGRO); x.fillRect(0, 0, W, H); x.drawImage(mapa, (W - w) / 2, 620, w, h); }
      let g = x.createLinearGradient(0, 0, 0, 860); g.addColorStop(0, css(A)); g.addColorStop(.56, css(A)); g.addColorStop(1, css(A, 0)); x.fillStyle = g; x.fillRect(0, 0, W, 860);
      g = x.createLinearGradient(0, 1250, 0, H); g.addColorStop(0, css(NEGRO, 0)); g.addColorStop(.5, css(NEGRO, .86)); g.addColorStop(1, css(NEGRO)); x.fillStyle = g; x.fillRect(0, 1250, W, H - 1250);
      let y = bloque(x, nombre, 256, { peso: 800, max: 190, min: 84, fam: UNB, col: css(ti) }); bloque(x, d.curso ? 'Así va mi mes en el gym' : 'Así fue mi mes en el gym', y + 4, { peso: 600, max: 44, fam: MON, col: css(ti) });
      const t = n0.format(d.dias.size) + pl(d.dias.size, ' día', ' días'), u = n0.format(d.series) + pl(d.series, ' serie', ' series'); y = bloque(x, t, 1420, { peso: 800, max: 88, fam: UNB, col: '#fff' }); bloque(x, u, y - 8, { peso: 800, max: 88, min: 50, fam: UNB, col: '#fff' }); logo(x, im.logo, 1650, BLANCO); sal.push(x.canvas); }
    /* 2 · lo que movió, en discos apilados */
    if (d.series) { const x = lienzo(A), ti = tinta(A), peso = d.vol > 0, val = d.lb ? d.vol / LB : d.vol, ton = !d.lb && d.vol >= 1000, reps = repes(api, d.rs);
      let y = bloque(x, d.curso ? 'Llevo' : 'Moví', 262, { peso: 800, max: 76, fam: UNB, col: css(ti) }) + 6; y = bloque(x, !peso ? n0.format(reps) : ton ? n1.format(d.vol / 1000) : n0.format(val), y, { peso: 800, max: 300, min: 120, fam: UNB, col: css(ti) }); y = bloque(x, !peso ? 'repeticiones' : ton ? (d.vol < 1050 ? 'tonelada' : 'toneladas') : d.lb ? 'libras' : 'kilos', y, { peso: 800, max: 100, min: 60, fam: UNB, col: css(ti) });
      const v = peso ? val : reps, pasos = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000], cada = pasos.find((p) => v / p <= 14) || 100000, n = Math.max(1, Math.round(v / cada)), suelo = 1560, alto = Math.min(66, (suelo - y - 150) / n);
      x.fillStyle = css(NEGRO, .28); x.beginPath(); x.ellipse(W / 2, suelo + 26, 400, 70, 0, 0, 7); x.fill();
      const claro = lum(A) > .32, tonos = claro ? [NEGRO, [40, 43, 52]] : [mez(A, NEGRO, .72), [236, 239, 245]]; for (let i = 0; i < n; i++) discoAcostado(x, W / 2 + Math.sin(i * 2.3) * 5, suelo - (i + 1) * alto, 350, alto - 2, tonos[i % 2], BLANCO);
      bloque(x, 'Cada disco: ' + (!peso ? n0.format(cada) + ' repeticiones' : cada >= 1000 && !d.lb ? (cada === 1000 ? 'mil kilos' : n0.format(cada / 1000) + ' toneladas') : n0.format(cada) + (d.lb ? ' libras' : ' kilos')), 1662, { peso: 600, max: 36, fam: MON, col: css(ti) }); logo(x, im.logo, 1656, ti, 'der'); sal.push(x.canvas); }
    /* 3 · los días */
    { const x = lienzo(NEGRO), an = Math.floor(k / 12), me = k % 12, nd = new Date(an, me + 1, 0).getDate(), of = (new Date(an, me, 1).getDay() + 6) % 7, hoy = d.curso ? new Date().getDate() : 99;
      let y = bloque(x, n0.format(d.dias.size), 236, { peso: 800, max: 300, fam: UNB, col: css(A) }); y = bloque(x, d.dias.size === 1 ? 'día de entreno' : 'días de entreno', y - 16, { peso: 800, max: 78, min: 50, fam: UNB, col: '#fff' }) + 60;
      const p = (W - 2 * M) / 7, r = p * .43; ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach((q, i) => bloque(x, q, y, { x: M + p * (i + .5), al: 'center', peso: 600, max: 30, fam: MON, col: 'rgba(255,255,255,.5)' })); y += 66;
      for (let i = 1; i <= nd; i++) { const c = (i - 1 + of) % 7, f = Math.floor((i - 1 + of) / 7), cx = M + p * (c + .5), cy = y + p * (f + .5);
        if (d.dias.has(i)) { const q = x.createRadialGradient(cx - r * .4, cy - r * .5, r * .1, cx, cy, r * 1.2); q.addColorStop(0, css(mez(A, BLANCO, .3))); q.addColorStop(.6, css(A)); q.addColorStop(1, css(mez(A, NEGRO, .45))); x.fillStyle = q; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = css(NEGRO, .35); x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, r * .8, 0, 7); x.stroke(); x.fillStyle = css(NEGRO); x.beginPath(); x.arc(cx, cy, r * .17, 0, 7); x.fill(); }
        else { x.fillStyle = i > hoy ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.26)'; x.beginPath(); x.arc(cx, cy, i > hoy ? 6 : 9, 0, 7); x.fill(); } }
      const sem = {}; d.dias.forEach((i) => { const f = Math.floor((i - 1 + of) / 7); sem[f] = (sem[f] || 0) + 1; }); const mej = Math.max(...Object.values(sem)); if (mej > 1) bloque(x, 'Mi mejor semana: ' + mej + ' días', 1662, { peso: 600, max: 36, fam: MON, col: '#fff' }); logo(x, im.logo, 1656, BLANCO, mej > 1 ? 'der' : ''); sal.push(x.canvas); }
    /* 4 · los músculos */
    { const top = api.ordenMusculos.filter((q) => d.mus[q]).sort((p, q) => d.mus[q].size - d.mus[p].size), g = []; top.forEach((q) => { const n = api.nombreGrupo(q); if (!g.includes(n)) g.push(n); });
      if (g.length) { const x = lienzo(NEGRO); let gr = x.createRadialGradient(W / 2, 1000, 80, W / 2, 1000, 900); gr.addColorStop(0, css(mez(B, NEGRO, .62))); gr.addColorStop(1, css(NEGRO)); x.fillStyle = gr; x.fillRect(0, 0, W, H);
        let y = bloque(x, 'Lo que más trabajé', 262, { peso: 800, max: 84, min: 50, lineas: 2, fam: UNB, col: '#fff', alto: 1.1 }); if (mapa) { const w = 1040, h = w * mapa.height / mapa.width; x.globalCompositeOperation = mapa.tagName === 'CANVAS' ? 'source-over' : 'lighten'; x.drawImage(mapa, (W - w) / 2, y - 16, w, h); x.globalCompositeOperation = 'source-over'; }
        gr = x.createLinearGradient(0, 1240, 0, 1500); gr.addColorStop(0, css(NEGRO, 0)); gr.addColorStop(1, css(NEGRO)); x.fillStyle = gr; x.fillRect(0, 1240, W, H - 1240);
        y = 1590 - Math.min(3, g.length) * 84 + 30; g.slice(0, 3).forEach((n, i) => { bloque(x, n, y, { peso: 800, max: 66, min: 40, fam: UNB, col: i ? '#fff' : css(A) }); y += 84; }); logo(x, im.logo, 1656, BLANCO); sal.push(x.canvas); } }
    /* 5 · el mejor avance, o la serie más pesada */
    if (d.av || d.top) { const x = lienzo(B), ti = tinta(B), e = (d.av || d.top).b, pct = d.av ? Math.max(1, Math.round((d.av.b.v / d.av.a.v - 1) * 100)) : 0;
      const cx = W / 2, cy = 1130, R = 420, disc = (r, c) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }, base = lum(B) > .32 ? NEGRO : mez(B, NEGRO, .74); disc(R, css(base)); disc(R * .9, css(mez(base, BLANCO, .07))); disc(R * .87, css(base)); x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, R - 2, 0, 7); x.stroke();
      let y = bloque(x, d.av ? 'Mi mejor avance' : 'Mi serie más pesada', 262, { peso: 600, max: 44, fam: MON, col: css(ti) }) + 14; bloque(x, e.r.nombre, y, { peso: 800, max: 92, min: 52, lineas: 3, fam: UNB, col: css(ti), alto: 1.1 });
      const u = pesoTxt(api, e.r, e.peso).split(' '); bloque(x, u[0], cy - 160, { x: cx, al: 'center', ancho: 620, peso: 800, max: 230, min: 100, fam: UNB, col: '#fff' }); bloque(x, u[1] + ' × ' + e.reps, cy + 66, { x: cx, al: 'center', ancho: 600, peso: 800, max: 70, fam: UNB, col: 'rgba(255,255,255,.72)' });
      if (pct) bloque(x, pct + ' % más fuerte que antes', 1576, { peso: 800, max: 46, min: 34, fam: UNB, col: css(ti) }); logo(x, im.logo, 1662, ti); bloque(x, 'lode-fit.github.io', 1674, { x: W - M, al: 'right', peso: 600, max: 34, fam: MON, col: css(ti) }); sal.push(x.canvas); }
    return sal;
  }

  /* ==================== VISTA PREVIA ==================== */
  function h(sel, at, ...hijos) { const [t, ...c] = sel.split('.'), e = document.createElement(t); if (c.length) e.className = c.join(' '); if (t === 'button') e.type = 'button'; Object.entries(at || {}).forEach(([k, v]) => { if (v == null || v === false) return; if (k === 'on') Object.entries(v).forEach(([q, f]) => e.addEventListener(q, f)); else e.setAttribute(k, v === true ? '' : v); }); hijos.flat().forEach((x) => { if (x) e.append(x); }); return e; }
  const ICO = (d) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); e.append(p); return e; };
  const CSS = `:host{all:initial}*{box-sizing:border-box}[hidden]{display:none!important}.r{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;background:#000;color:#fff;font:400 1rem/1.45 'Montserrat Lode',-apple-system,system-ui,sans-serif}
.c{flex:none;display:flex;align-items:center;justify-content:space-between;padding:calc(env(safe-area-inset-top) + 6px) 10px 6px}.c button{width:44px;height:44px;border:0;border-radius:50%;background:none;color:#fff;display:grid;place-items:center;cursor:pointer}.c button:disabled{opacity:.25}.c h1{flex:1;margin:0;font-size:1.02rem;font-weight:600;text-align:center}svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.v{flex:1;min-height:0;display:flex;gap:14px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;padding:6px 0;scrollbar-width:none}.v::-webkit-scrollbar{display:none}.v::before,.v::after{content:'';flex:1 0 max(20px,calc(50vw - (100dvh - 236px) * .28125))}.v img{flex:none;height:100%;width:auto;max-width:86vw;object-fit:contain;scroll-snap-align:center;border-radius:14px;-webkit-touch-callout:default}.v img.png{background:radial-gradient(80% 60% at 50% 35%,#3a4a6a,#141821 70%)}
.e{margin:auto;padding:30px;text-align:center;color:#b6bac4}.g{width:34px;height:34px;margin:0 auto 16px;border-radius:50%;border:3px solid rgba(255,255,255,.2);border-top-color:#fff;animation:g 1s linear infinite}@keyframes g{to{transform:rotate(1turn)}}
.p{flex:none;display:flex;justify-content:center;gap:7px;height:24px;align-items:center}.p i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.3)}.p i.s{background:#fff}
.b{flex:none;width:100%;max-width:480px;margin:0 auto;padding:4px 20px calc(env(safe-area-inset-bottom) + 14px)}.b button{width:100%;min-height:50px;border:0;border-radius:14px;background:#fff;color:#08090c;font:600 1rem 'Montserrat Lode',system-ui,sans-serif;cursor:pointer}.b .d{display:flex;gap:8px;margin-top:8px}.b .d button{background:rgba(255,255,255,.12);color:#fff;min-height:46px;font-size:.92rem}.b button:disabled{opacity:.4}.b p{margin:6px 0 0;min-height:1.3em;font-size:.82rem;color:#b6bac4;text-align:center}:focus-visible{outline:2px solid #fff;outline-offset:2px}@media (prefers-reduced-motion:reduce){.g{animation-duration:3s}}`;
  let abierta = null, turno = Promise.resolve(); // un solo dibujo a la vez, aunque se cambie rápido de mes o se cierre y abra: cada uno monta su motor 3D
  function abrir(op) { // op: { titulo, pintar(clave) → [lienzos], clave, otra(clave, ±1) → clave | null, nombre(clave), archivo(clave) }
    if (abierta) abierta(); const host = document.createElement('div'); host.id = 'lodeCompartir'; const sh = host.attachShadow({ mode: 'open' }), foco = document.activeElement, antes = document.documentElement.style.overflow;
    const tit = h('h1'), izq = h('button', { 'aria-label': 'Mes anterior' }, ICO('M14 6l-6 6 6 6')), der = h('button', { 'aria-label': 'Mes siguiente' }, ICO('M10 6l6 6-6 6')), x = h('button', { 'aria-label': 'Cerrar' }, ICO('M6 6l12 12M18 6L6 18')), v = h('div.v', { tabindex: '0', 'aria-label': 'Vista previa' }), pts = h('div.p', { 'aria-hidden': 'true' });
    const bC = h('button', { disabled: true }, 'Compartir'), bU = h('button', { disabled: true }, 'Solo esta'), bG = h('button', { disabled: true }, 'Guardar imagen'), bO = op.omitir && h('button', null, 'Omitir'), msg = h('p', { role: 'status' });
    sh.append(h('style', null, CSS), h('div.r', { role: 'dialog', 'aria-modal': 'true', 'aria-label': op.titulo }, h('div.c', null, x, op.otra && izq, tit, op.otra && der, h('span', { style: 'width:44px' })), v, pts, h('div.b', null, bC, h('div.d', null, bU, bG, bO), msg)));
    document.body.append(host); document.documentElement.style.overflow = 'hidden'; let arch = [], urls = [], i = 0, vez = 0, clave = op.clave;
    const limpia = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; arch = []; };
    const cerrar = () => { if (abierta !== cerrar) return; abierta = null; vez++; limpia(); document.removeEventListener('keydown', tecla, true); document.documentElement.style.overflow = antes; host.remove(); if (foco && foco.focus && document.contains(foco)) foco.focus(); }; abierta = cerrar;
    const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } if (e.key === 'Tab') { const l = [...sh.querySelectorAll('button')].filter((n) => !n.disabled && n.getClientRects().length), k = l.indexOf(sh.activeElement); if (e.shiftKey ? k <= 0 : k === l.length - 1) { e.preventDefault(); if (l.length) l[e.shiftKey ? l.length - 1 : 0].focus(); } } }; document.addEventListener('keydown', tecla, true); x.addEventListener('click', cerrar); if (bO) bO.addEventListener('click', cerrar);
    const puede = (l) => { try { return !!(navigator.canShare && navigator.share && l.length && navigator.canShare({ files: l })); } catch (e) { return false; } };
    const punto = () => { const c = v.scrollLeft + v.clientWidth / 2, l = [...v.querySelectorAll('img')]; if (!l.length) return; i = l.reduce((m, n, k) => (Math.abs(n.offsetLeft + n.offsetWidth / 2 - c) < Math.abs(l[m].offsetLeft + l[m].offsetWidth / 2 - c) ? k : m), 0); [...pts.children].forEach((p, k) => p.classList.toggle('s', k === i)); }; v.addEventListener('scroll', punto, { passive: true });
    const baja = (l) => l.forEach((f, k) => setTimeout(() => { const a = document.createElement('a'); a.href = urls[arch.indexOf(f)]; a.download = f.name; sh.append(a); a.click(); a.remove(); }, k * 350));
    const comparte = async (l) => { msg.textContent = ''; if (!puede(l)) { baja(l); msg.textContent = l.length > 1 ? 'Imágenes guardadas. Ya las puedes subir.' : 'Imagen guardada. Ya la puedes subir.'; return; } try { await navigator.share({ files: l }); } catch (e) { if (e && e.name === 'AbortError') return; msg.textContent = IOS ? 'No se pudo abrir el menú. Mantén pulsada la imagen y elige «Guardar en Fotos».' : 'No se pudo abrir el menú de compartir. Guarda la imagen y súbela desde tus fotos.'; } }; // «Cancelar» no es un fallo
    bC.addEventListener('click', () => comparte(arch.slice())); bU.addEventListener('click', () => comparte([arch[i]])); const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    bG.addEventListener('click', () => { if (IOS && puede([arch[i]])) { comparte([arch[i]]); msg.textContent = 'Elige «Guardar imagen» en el menú.'; return; } baja([arch[i]]); msg.textContent = 'Imagen guardada.'; }); // en la app instalada del iPhone, una descarga no llega a Fotos
    async function pon() {
      const yo = ++vez, conCola = !!op.otra || !!op.png, antes3d = turno; let suelta = () => {}; if (conCola) turno = new Promise((ok) => { suelta = ok; }); // v289: la del entreno también monta el mapa 3D: espera su turno
      limpia(); i = 0; tit.textContent = op.nombre(clave); [bC, bU, bG].forEach((b) => { b.disabled = true; }); pts.textContent = ''; msg.textContent = ''; v.textContent = ''; v.append(h('div.e', { role: 'status' }, h('div.g'), op.espera)); if (op.otra) { izq.disabled = op.otra(clave, -1) == null; der.disabled = op.otra(clave, 1) == null; }
      try {
        await Promise.all([document.fonts.load("800 80px 'Unbounded Lode'", 'Áñ1'), document.fonts.load("600 40px 'Montserrat Lode'", 'Áñ1'), document.fonts.load("500 40px 'Montserrat Lode'", 'Áñ1')]).catch(() => {});
        if (conCola) await Promise.race([antes3d, espera(30000)]); if (yo !== vez) return;
        const im = { logo: await imagen('logo-letras-o.webp') }, l = await op.pintar(clave, im, () => yo === vez); if (yo !== vez) return;
        const bl = []; for (const c of l) { bl.push(await new Promise((ok) => (op.png ? c.toBlob(ok, 'image/png') : c.toBlob(ok, 'image/jpeg', .93)))); c.width = c.height = 1; } if (yo !== vez) return; if (bl.some((b) => !b)) throw new Error('imagen');
        arch = bl.map((b, k) => new File([b], op.archivo(clave) + (bl.length > 1 ? '-' + (k + 1) : '') + (op.png ? '.png' : '.jpg'), { type: op.png ? 'image/png' : 'image/jpeg' })); urls = arch.map((f) => URL.createObjectURL(f)); v.textContent = ''; urls.forEach((u, k) => v.append(h('img' + (op.png ? '.png' : ''), { src: u, alt: op.nombre(clave) + (urls.length > 1 ? ', lámina ' + (k + 1) + ' de ' + urls.length : '') })));
        const varias = arch.length > 1; if (varias) urls.forEach((u, k) => pts.append(h('i' + (k ? '' : '.s')))); bU.hidden = !varias; const todas = puede(arch); bC.textContent = varias && todas ? 'Compartir las ' + arch.length : 'Compartir'; if (varias && !todas && puede([arch[0]])) { bC.hidden = true; } else bC.hidden = false; [bC, bU, bG].forEach((b) => { b.disabled = false; }); v.scrollLeft = 0;
      } catch (e) { if (yo !== vez) return; v.textContent = ''; v.append(h('div.e', { role: 'alert' }, 'No se pudo crear la imagen. Cierra e inténtalo de nuevo.')); } finally { suelta(); }
    }
    if (op.otra) { izq.addEventListener('click', () => { const k = op.otra(clave, -1); if (k != null) { clave = k; pon(); } }); der.addEventListener('click', () => { const k = op.otra(clave, 1); if (k != null) { clave = k; pon(); } }); }
    pon(); x.focus({ preventScroll: true });
  }

  function entreno(api, s, alFinal) { // alFinal: sale sola al terminar el entreno; se puede omitir
    if (!s || !s.registros.length) return; const d = new Date(s.inicio); abrir({ titulo: 'Compartir entreno', espera: 'Dibujando tu entreno…', clave: 0, omitir: !!alFinal, nombre: () => (alFinal ? 'Tu entreno de hoy' : 'Tu entreno'), archivo: () => 'lode-entreno-' + api.dia(d.getTime()), png: true, pintar: async (k, im) => dibujarEntrenoSinFondo(api, s, im) }); } // v289: sin fondo
  function mes(api, k) {
    const l = [...new Set(api.registros.map((r) => llaveMes(r.fecha)))].sort((a, b) => a - b); if (!l.length) return; if (!l.includes(k)) k = l[l.length - 1];
    abrir({ titulo: 'Repaso del mes', espera: 'Preparando tu mes con tu avatar…', clave: k, nombre: (q) => NMES(q) + ' de ' + Math.floor(q / 12), archivo: (q) => 'lode-' + NMES(q).toLowerCase() + '-' + Math.floor(q / 12), otra: (q, p) => { const i = l.indexOf(q) + p; return i >= 0 && i < l.length ? l[i] : null; }, pintar: (q, im, sigue) => dibujarMes(api, q, im, sigue) });
  }
  window.LODE_COMPARTIR = { entreno, mes, incrustar, _: { dibujarEntreno, dibujarEntrenoSinFondo, dibujarMes, datosMes } };
})();
