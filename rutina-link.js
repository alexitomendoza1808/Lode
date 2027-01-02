/* LODE · Compartir una rutina con un link (v286, pedido de Alejandro, 31 dic 2026).
   La rutina entera va dentro del link, detrás del «#»: no pasa por ningún servidor, no caduca y se puede leer sin internet.
   Solo lleva nombre, días, ejercicios, series y repeticiones; nunca pesos, historial ni datos de la persona.
   Lo usan la página rutina.html (quien recibe el link la ve sin tener la app) y la app (compartir, y agregar con un link).
   Código: versión, modo (c = comprimido, p = tal cual), 4 letras de control, el texto en base64 para direcciones y una «z» al final:
   así ningún link termina en signo, que WhatsApp podría dejar fuera, y se nota si llegó cortado. */
(function () {
  'use strict';
  const MAX_EJ = 40, SITIO = 'https://lode-fit.github.io/rutina.html';
  const DIAS = [[1, 'lunes'], [2, 'martes'], [3, 'miércoles'], [4, 'jueves'], [5, 'viernes'], [6, 'sábado'], [0, 'domingo']];
  const NO_ES = 'Ese texto no trae una rutina de Lode. Copia el link completo y vuelve a pegarlo.', CORTADO = 'El link llegó incompleto. Pide que te lo manden otra vez.';

  /* ---------- texto ↔ link ---------- */
  const aB64 = (u) => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const deB64 = (t) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const control = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1679616).toString(36).padStart(4, '0'); };
  async function comprimir(u) {
    if (typeof CompressionStream === 'undefined') return null;
    try { return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch (e) { return null; }
  }
  // Descompresor propio (deflate): DecompressionStream no existe en los iPhone de antes de iOS 16.4 y ahí el link tiene que abrir igual
  function inflar(d) {
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    let p = 0, b = 0, n = 0; const o = [], mal = () => { throw new Error('deflate'); };
    const bit = () => { if (!n) { if (p >= d.length) mal(); b = d[p++]; n = 8; } const r = b & 1; b >>= 1; n--; return r; };
    const bits = (k) => { let v = 0; for (let i = 0; i < k; i++) v |= bit() << i; return v; };
    const arbol = (l) => { const c = new Array(16).fill(0), of = new Array(16).fill(0), s = []; l.forEach((x) => { c[x]++; }); c[0] = 0; for (let i = 1; i < 16; i++) of[i] = of[i - 1] + c[i - 1]; l.forEach((x, i) => { if (x) s[of[x]++] = i; }); return { c, s }; };
    const lee = (t) => { let s = 0, q = 0, l = 0; do { if (++l > 15) mal(); q = 2 * q + bit(); s += t.c[l]; q -= t.c[l]; } while (q >= 0); const r = t.s[s + q]; if (r === undefined) mal(); return r; };
    let fin;
    do {
      fin = bit(); const tipo = bits(2); let L, D;
      if (tipo === 0) { n = 0; const k = d[p] | d[p + 1] << 8; p += 4; if (p + k > d.length) mal(); for (let i = 0; i < k; i++) o.push(d[p++]); continue; }
      if (tipo === 1) { L = arbol(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); D = arbol(new Array(30).fill(5)); }
      else if (tipo === 2) {
        const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = new Array(19).fill(0); for (let i = 0; i < hc; i++) cl[ORD[i]] = bits(3);
        const T = arbol(cl), l = []; while (l.length < hl + hd) { const s = lee(T); if (s < 16) l.push(s); else { const v = s === 16 ? l[l.length - 1] : 0; if (v === undefined) mal(); for (let k = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); k; k--) l.push(v); } }
        L = arbol(l.slice(0, hl)); D = arbol(l.slice(hl, hl + hd));
      } else mal();
      for (;;) {
        const s = lee(L); if (s === 256) break;
        if (s < 256) o.push(s); else { const i = s - 257; if (i > 28) mal(); const k = LB[i] + bits(LE[i]), j = lee(D); if (j > 29) mal(); const at = o.length - (DB[j] + bits(j < 2 ? 0 : (j >> 1) - 1)); if (at < 0) mal(); for (let q = 0; q < k; q++) o.push(o[at + q]); }
        if (o.length > 60000) mal();
      }
    } while (!fin);
    return new Uint8Array(o);
  }

  // rt: { nombre, dias, ejercicios }; propios: los que creó la persona y salen en la rutina [{ n, e, p, s }]
  async function crear(rt, propios) {
    if (rt.ejercicios.length > MAX_EJ) throw new Error('Una rutina de más de ' + MAX_EJ + ' ejercicios no cabe en un link. Divídela en dos.');
    const x = [rt.nombre, rt.dias || [], rt.ejercicios.slice(0, MAX_EJ).map((e) => { const f = [e.nombre, +e.series, +e.reps, e.equipo && e.equipo !== 'auto' ? e.equipo : '', e.unir ? 1 : 0]; while (!f[f.length - 1]) f.pop(); return f; })];
    if (propios && propios.length) x.push(propios.map((q) => [q.n, q.e, q.p, q.s || []]));
    const u = new TextEncoder().encode(JSON.stringify(x)), c = await comprimir(u), usa = c && c.length < u.length, t = aB64(usa ? c : u);
    return '1' + (usa ? 'c' : 'p') + control(t) + t + 'z';
  }
  function leer(texto) { // acepta el código solo, el link o el mensaje entero de WhatsApp
    const t = String(texto || ''), m = /#(?:rutina=)?(1[cp][A-Za-z0-9_-]+)/.exec(t) || /^\s*(1[cp][A-Za-z0-9_-]{8,})\s*$/.exec(t);
    if (!m) throw new Error(/rutina\.html|#rutina=/.test(t) ? CORTADO : NO_ES);
    const k = m[1], cu = k.slice(6, -1); if (k.slice(-1) !== 'z' || control(cu) !== k.slice(2, 6)) throw new Error(CORTADO);
    let x; try { const u = deB64(cu); x = JSON.parse(new TextDecoder().decode(k[1] === 'c' ? inflar(u) : u)); } catch (e) { throw new Error(CORTADO); }
    const lim = (v, n) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n), num = (v, a, b, z) => Math.min(b, Math.max(a, parseInt(v, 10) || z));
    if (!Array.isArray(x) || !Array.isArray(x[2])) throw new Error(NO_ES);
    const ejercicios = x[2].slice(0, MAX_EJ).filter(Array.isArray).map((e) => ({ nombre: lim(e[0], 60), series: num(e[1], 1, 99, 3), reps: num(e[2], 1, 999, 10), equipo: lim(e[3], 20) || 'auto', unir: !!e[4] })).filter((e) => e.nombre);
    if (!ejercicios.length) throw new Error(NO_ES); ejercicios[ejercicios.length - 1].unir = false;
    return { codigo: k, nombre: lim(x[0], 60) || 'Rutina', dias: DIAS.map(([d]) => d).filter((d) => Array.isArray(x[1]) && x[1].includes(d)), ejercicios,
      propios: (Array.isArray(x[3]) ? x[3] : []).slice(0, MAX_EJ).filter(Array.isArray).map((q) => ({ n: lim(q[0], 60), e: lim(q[1], 20), p: lim(q[2], 20), s: (Array.isArray(q[3]) ? q[3] : []).slice(0, 5).map((v) => lim(v, 20)) })).filter((q) => q.n) };
  }
  const enlace = (codigo) => (/\.github\.io$/.test(location.hostname) ? SITIO : new URL('rutina.html', location.href.split('#')[0]).href) + '#' + codigo;

  /* ---------- cómo se ve una rutina (página y app) ---------- */
  const h = (q, txt, ...hijos) => { const [t, ...c] = q.split('.'), n = document.createElement(t || 'div'); if (c.length) n.className = c.join(' '); if (txt != null) n.textContent = txt; n.append(...hijos); return n; };
  const y = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1]);
  const resumen = (r) => { const s = r.ejercicios.reduce((n, e) => n + e.series, 0), n = r.ejercicios.length, d = DIAS.filter(([k]) => r.dias.includes(k)).map(([, t]) => t); return n + (n === 1 ? ' ejercicio, ' : ' ejercicios, ') + s + (s === 1 ? ' serie' : ' series') + (d.length ? '. Toca: ' + y(d) : ''); };
  function lista(r) {
    const ol = h('ol.rl-lista');
    r.ejercicios.forEach((e, i) => {
      const li = h('li'), junto = e.unir || (i > 0 && r.ejercicios[i - 1].unir), n = h('span.rl-n', e.nombre), v = h('span.rl-v', null, h('b', String(e.series)), ' × ', h('b', String(e.reps))); v.setAttribute('aria-label', e.series + ' series de ' + e.reps + ' repeticiones');
      if (junto) li.classList.add('ss'); if (e.unir) n.append(h('small', 'Superserie con el siguiente')); li.append(n, v); ol.append(li);
    });
    return ol;
  }
  const CSS_LISTA = `.rl-lista{list-style:none;margin:0;padding:0;counter-reset:rl}.rl-lista li{counter-increment:rl;display:grid;grid-template-columns:26px 1fr auto;gap:10px;align-items:baseline;padding:14px 0;border-top:1px solid rgba(255,255,255,.13)}
.rl-lista li::before{content:counter(rl);color:#8f93a3;font-size:.86rem;font-variant-numeric:tabular-nums}.rl-lista .ss{box-shadow:inset 2px 0 0 #4d8cff;padding-left:12px}.rl-n{line-height:1.35;overflow-wrap:anywhere}.rl-n small{display:block;margin-top:2px;font-size:.78rem;color:#9dbcff}
.rl-v{white-space:nowrap;color:#8f93a3;font-variant-numeric:tabular-nums}.rl-v b{font-weight:600;font-size:1.12rem;color:#fff}`;

  /* ---------- dentro de la app: agregar una rutina recibida ---------- */
  const CSS = `:host{all:initial}*{box-sizing:border-box}[hidden]{display:none!important}.velo{position:fixed;inset:0;z-index:9000;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.72);font:400 16px/1.5 'Montserrat Lode',-apple-system,system-ui,sans-serif;color:#e9eaf0;-webkit-text-size-adjust:100%}
.hoja{display:flex;flex-direction:column;width:min(560px,100%);max-height:calc(100% - 24px - env(safe-area-inset-top,0px));border-radius:26px 26px 0 0;background:#0d0e14;border:1px solid rgba(255,255,255,.12);border-bottom:0;outline:0}@media (min-width:700px){.velo{align-items:center}.hoja{border-radius:26px;border-bottom:1px solid rgba(255,255,255,.12)}}
.cab{display:flex;align-items:flex-start;gap:12px;padding:22px 20px 6px 22px}.cab div{flex:1;min-width:0}h2{margin:0;font-size:1.5rem;line-height:1.18;font-weight:600;letter-spacing:-.02em;color:#fff;overflow-wrap:anywhere}.sub{margin:6px 0 0;font-size:.92rem;color:#a7abba}
.x{flex:none;width:44px;height:44px;margin:-6px -4px 0 0;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;font-size:1.05rem;cursor:pointer}.cue{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:10px 22px 14px}
.pie{padding:12px 22px calc(18px + env(safe-area-inset-bottom,0px));display:grid;gap:10px;border-top:1px solid rgba(255,255,255,.1)}button.b{min-height:52px;padding:0 20px;border:0;border-radius:16px;background:#2f6bff;color:#fff;font:600 1rem 'Montserrat Lode',-apple-system,system-ui,sans-serif;cursor:pointer}button.b.dos{background:rgba(255,255,255,.1)}button:disabled{opacity:.45}button:focus-visible,textarea:focus-visible{outline:2px solid #9dbcff;outline-offset:2px}
label{display:block;font-size:.92rem;margin:6px 0 8px;color:#c9ccd8}textarea{display:block;width:100%;min-height:96px;padding:13px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.2);background:#05060a;color:#fff;font:400 16px/1.4 'Montserrat Lode',-apple-system,system-ui,sans-serif;resize:none}p{margin:10px 0 0;color:#c9ccd8}.mal{color:#ffb3b8}.mal:empty{display:none}` + CSS_LISTA;
  let abierta = null;
  function hoja(titulo, sub) {
    if (abierta) abierta();
    const an = document.createElement('div'); an.id = 'lodeRutina'; const r = an.attachShadow({ mode: 'open' }), antes = document.activeElement;
    const x = h('button.x', '✕'), tit = h('h2', titulo), su = h('p.sub', sub), cue = h('div.cue'), pie = h('div.pie'), ho = h('div.hoja', null, h('div.cab', null, h('div', null, tit, su), x), cue, pie), velo = h('div.velo', null, ho);
    x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); ho.setAttribute('role', 'dialog'); ho.setAttribute('aria-modal', 'true'); ho.setAttribute('aria-label', titulo); ho.tabIndex = -1; r.append(h('style', CSS), velo); document.body.append(an);
    const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); cierra(); } else if (e.key === 'Tab') { const l = [...r.querySelectorAll('button,textarea')].filter((n) => !n.disabled && n.getClientRects().length); if (!l.length) return; const i = l.indexOf(r.activeElement); if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } } };
    const cierra = () => { if (abierta !== cierra) return; abierta = null; document.removeEventListener('keydown', tecla, true); an.remove(); if (antes && antes.focus && document.contains(antes)) antes.focus({ preventScroll: true }); };
    document.addEventListener('keydown', tecla, true); x.addEventListener('click', cierra); velo.addEventListener('click', (e) => { if (e.target === velo) cierra(); }); abierta = cierra; ho.focus({ preventScroll: true });
    return { cue, pie, cierra, ho, viva: () => abierta === cierra };
  }
  const boton = (t, fn, cl) => { const b = h('button.b' + (cl ? '.' + cl : ''), t); b.type = 'button'; b.addEventListener('click', fn); return b; };
  function ver(api, r) {
    const H = hoja(r.nombre, resumen(r)), mal = h('p.mal'); mal.setAttribute('role', 'alert'); H.cue.append(lista(r));
    if (r.propios.length) H.cue.append(h('p', r.propios.length === 1 ? 'Incluye «' + r.propios[0].n + '», un ejercicio creado por quien te la mandó. También se agrega al tuyo.' : 'Incluye ' + r.propios.length + ' ejercicios creados por quien te la mandó. También se agregan a los tuyos.'));
    if (api.yaTiene(r)) H.cue.append(h('p', 'Ya tienes esta rutina. Si la agregas otra vez, quedará repetida.'));
    const b = boton('Agregar a mis rutinas', () => { b.disabled = true; try { api.agregar(r); H.cierra(); } catch (e) { b.disabled = false; mal.textContent = e.message; } }); H.pie.append(mal, b);
  }
  // texto: lo que había copiado, si el teléfono dejó leerlo. Con una rutina dentro se agrega sin abrir nada; si no, sale el recuadro para pegarla a mano.
  function pegar(api, texto) {
    let fallo = '';
    if (texto && texto.trim()) {
      let r = null; try { r = leer(texto); } catch (e) { fallo = e.message; }
      if (r) { if (api.yaTiene(r)) ver(api, r); else try { api.agregar(r); } catch (e) { api.aviso(e.message); } return; }
    }
    const H = hoja('Pegar rutina', 'Pega aquí el link de la rutina que te compartieron.'), ta = document.createElement('textarea'), et = h('label', 'Link de la rutina'), mal = h('p.mal'); mal.setAttribute('role', 'alert');
    ta.id = 'rlLink'; et.htmlFor = 'rlLink'; ta.setAttribute('autocapitalize', 'off'); ta.setAttribute('autocomplete', 'off'); ta.spellcheck = false; H.cue.append(et, ta, mal); mal.textContent = fallo;
    const va = (callado) => { if (!H.viva()) return; let r; try { r = leer(ta.value); } catch (e) { mal.textContent = callado || !ta.value.trim() ? '' : e.message; return; } ver(api, r); };
    ta.addEventListener('input', (e) => va(e.inputType !== 'insertFromPaste')); // sin «change»: salta al quitar la hoja y abriría otra encima
    const bVer = boton('Ver la rutina', () => { if (!ta.value.trim()) mal.textContent = 'Primero pega el link.'; else va(); }, 'dos');
    if (navigator.clipboard && navigator.clipboard.readText) H.pie.append(boton('Pegar y agregar', async () => { // un solo toque: ya vio la rutina en el link
      try { ta.value = await navigator.clipboard.readText(); } catch (e) { mal.textContent = 'El teléfono no dejó leer lo copiado. Mantén pulsado el recuadro y elige Pegar.'; ta.focus(); return; }
      if (!H.viva()) return; let r; try { r = leer(ta.value); } catch (e) { mal.textContent = ta.value.trim() ? e.message : 'No hay nada copiado. Copia el link y vuelve a intentarlo.'; return; }
      if (api.yaTiene(r)) { ver(api, r); return; } try { api.agregar(r); H.cierra(); } catch (e) { mal.textContent = e.message; } })); else bVer.classList.remove('dos');
    H.pie.append(bVer);
  }
  function aMano(url, rotulo) { // sin menú de compartir ni permiso para copiar (v296: también lo usa «Invitar a un amigo»)
    const H = hoja('Copia el link', 'Mantén pulsado el texto, cópialo y pégalo en el chat.'), ta = document.createElement('textarea'); ta.readOnly = true; ta.value = url; ta.setAttribute('aria-label', rotulo || 'Link de la rutina'); H.cue.append(ta); H.pie.append(boton('Listo', H.cierra)); ta.focus(); ta.select();
  }
  async function compartir(api, rt, propios) {
    const url = enlace(await crear(rt, propios)), texto = 'Te comparto mi rutina «' + rt.nombre + '». Ábrela para verla y agregarla a tu Lode:';
    if (navigator.share && api.telefono) { try { await navigator.share({ title: rt.nombre, text: texto, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(texto + ' ' + url); api.aviso('Link copiado. Pégalo en el chat.'); } catch (e) { aMano(url); }
  }
  window.LODE_RUTINA = { crear, leer, enlace, lista, resumen, CSS_LISTA, compartir, pegar, aMano, recibir: (api, t) => { let r; try { r = leer(t); } catch (e) { api.aviso(e.message); return; } ver(api, r); }, _inflar: inflar };
})();
