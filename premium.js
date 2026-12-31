/* LODE · Lode Premium: la pantalla, los temas de toda la app y los fondos del perfil. Se carga solo cuando hace falta (cargarPremium en index.html).
   Vive en su propio shadow root, como entrenador.js. Los cálculos están en premium-calculo.js. Quién tiene Premium lo decide el servidor.
   Mientras PREMIUM_PARA_TODOS sea false en index.html, solo lo ve el creador. */
(function () {
  'use strict';
  const C = window.LODE_PREMIUM_CALC;
  const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const f0 = new Intl.NumberFormat('es', { maximumFractionDigits: 0 }), f1 = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });
  const PRECIO = { mes: 69, anual: 599 };

  /* ==================== TEMAS DE TODA LA APP ====================
     La app usa azul y rojo (más algún verde) escritos en cientos de reglas. En vez de duplicar las hojas, se recorren una vez y cada color
     de esas familias pasa al tono del tema, conservando su luz y su transparencia. Se guarda el valor original para volver atrás.
     No se tocan: avisos de peligro, macros, gemas, rangos, el mapa ni el perfil público (tienen sus propios colores, que siguen siendo gratis). */
  const TEMAS = [
    { id: '', n: 'Lode', a: '#2f7bff', b: '#ff2d3d' },
    { id: 'brasa', n: 'Brasa', a: '#ff6a1a', b: '#d81e2c' },
    { id: 'selva', n: 'Selva', a: '#17a860', b: '#0b8f8f' },
    { id: 'violeta', n: 'Violeta', a: '#8b5cf6', b: '#e0358f' },
    { id: 'turquesa', n: 'Turquesa', a: '#0fa5b8', b: '#3b62e8' },
    { id: 'rosa', n: 'Rosa', a: '#ec4899', b: '#8b5cf6' },
    { id: 'oro', n: 'Oro', a: '#c98a12', b: '#8c4a12' },
    { id: 'acero', n: 'Acero', a: '#8b94a6', b: '#5c6472' }
  ];
  const aRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  function aHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
    if (!d) return [0, 0, l];
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
  }
  function deHsl(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    const t = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return t.map((v) => Math.round((v + m) * 255));
  }
  const lumi = (c) => c.reduce((t, v, i) => { v /= 255; return t + [.2126, .7152, .0722][i] * (v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); }, 0);
  function mapear(r, g, b, T, letra) { // → [r, g, b] nuevo, o null si ese color no es de la marca
    const [h, s, l] = aHsl(r, g, b);
    if (s < .28 || l < .03 || l > .97) return null;
    const cual = h >= 192 && h <= 262 ? T.A : h >= 338 || h <= 14 ? T.B : (h >= 134 && h <= 172) || (h >= 66 && h <= 82 && s > .8) ? T.A : null;
    if (!cual) return null;
    const S = Math.min(1, s * cual[1]); let L = Math.min(.97, l * cual[2]), c = deHsl(cual[0], S, L);
    if (letra && l > .4) while (lumi(c) < .25 && L < .95) { L += .02; c = deHsl(cual[0], S, L); } // letras: contraste de 6 a 1 sobre negro
    return c;
  }
  const RE_COLOR = /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?=\s*[,)])|#([0-9a-f]{6})\b(?![0-9a-f])|#([0-9a-f]{3})\b(?![0-9a-f])/gi, RE_TRIO = /^\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*$/;
  function recolorear(v, T, letra) {
    const trio = RE_TRIO.exec(v);
    if (trio) { const n = mapear(+trio[1], +trio[2], +trio[3], T, letra); return n ? n.join(', ') : v; }
    return v.replace(RE_COLOR, (todo, r, g, b, h6, h3) => {
      const c = h6 ? aRgb('#' + h6) : h3 ? [...h3].map((x) => parseInt(x + x, 16)) : [+r, +g, +b], n = mapear(c[0], c[1], c[2], T, letra);
      return !n ? todo : h6 || h3 ? '#' + n.map((x) => x.toString(16).padStart(2, '0')).join('') : todo.replace(/\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}/, n.join(', '));
    });
  }
  const NO_TOCAR = /\.ng-|^#vistaNutri$|error|\.mal\b|peligro|borrar|descartar|danger|\.sobre|\.prot|\.carb|\.gras|\.f3|\.ins\b|insignia|gema|rango|neon-|\.pl[ .:\-{,]|\.pl-|\.lx-card|\.lux|mapa|adm|\.wa|pers-wa|eq-|zona|descanso|crono|\.jg|\.ac-|\.f-/i;
  const ABREV = ['background', 'border', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-color', 'outline', 'text-decoration', '-webkit-text-stroke', 'column-rule'];
  let cambiadas = [], filtro = null, temaPuesto = '';
  function recorrer(reglas, T) {
    for (const r of reglas) {
      if (r.style && !(r.selectorText && NO_TOCAR.test(r.selectorText))) {
        const st = r.style, vistas = new Set();
        for (let i = 0; i < st.length; i++) vistas.add(st[i]);
        if (/var\(/.test(st.cssText)) ABREV.forEach((p) => vistas.add(p)); // con var() dentro, los nombres largos salen vacíos y el valor solo está en el corto
        const nuevos = [];
        vistas.forEach((p) => { const v = st.getPropertyValue(p); if (!v || v.length > 6000 || !/[#(]|^\s*\d/.test(v)) return; const n = recolorear(v, T, p === 'color' || p === '--acid' || /-t$/.test(p)); if (n !== v) nuevos.push([p, v, n, st.getPropertyPriority(p)]); });
        if (nuevos.length) { const css = st.cssText; nuevos.forEach(([p, , n, pr]) => { try { st.setProperty(p, n, pr); } catch (e) { /* esa regla se queda igual */ } }); cambiadas.push([st, css]); }
      }
      if (r.cssRules && r.cssRules.length && !(r.name && NO_TOCAR.test('.' + r.name))) recorrer(r.cssRules, T);
    }
  }
  const nodosTema = [];
  function ponerTema(id, api) {
    const t = TEMAS.find((x) => x.id === (id || '')) || TEMAS[0];
    if (t.id === temaPuesto) return;
    cambiadas.forEach(([st, css]) => { st.cssText = css; }); cambiadas = [];
    nodosTema.splice(0).forEach(([n, at, v]) => n.setAttribute(at, v));
    if (filtro) { filtro.remove(); filtro = null; }
    temaPuesto = t.id; document.documentElement.dataset.temaPremium = t.id;
    if (api && api.sala3d) api.sala3d();
    if (!t.id) { if (api && api.fondo) api.fondo(null); return; }
    const A = aHsl(...aRgb(t.a)), B = aHsl(...aRgb(t.b)); // [tono, cuánto se conserva de saturación, cuánto de luz]
    const luz = (h) => (h > 30 && h < 185 ? .86 : h > 240 && h < 300 ? 1.04 : .96); // amarillos y verdes brillan más: se bajan para que el texto blanco encima se lea
    const T = { A: [A[0], Math.min(1, A[1] * 1.02), luz(A[0])], B: [B[0], Math.min(1, B[1] * 1.02), luz(B[0])] };
    for (const h of document.styleSheets) { try { recorrer(h.cssRules, T); } catch (e) { /* hoja de otro origen */ } }
    document.querySelectorAll('[stop-color],[fill],[stroke]').forEach((n) => { // degradados de los dibujos SVG
      if (n.closest('.pl,.lx-card,#vistaProgreso,.hoja,.rango-card')) return;
      ['stop-color', 'fill', 'stroke'].forEach((at) => { const v = n.getAttribute(at); if (!v || v[0] !== '#') return; const nu = recolorear(v, T); if (nu !== v) { nodosTema.push([n, at, v]); n.setAttribute(at, nu); } });
    });
    filtro = document.createElement('style'); filtro.id = 'temaPremium'; // los botones de cristal son imágenes azules o verdes: se giran con un filtro (son fijas, no cuesta en cada cuadro)
    const gris = A[1] < .25 ? ' saturate(.18)' : '', gira = (de) => 'hue-rotate(' + Math.round(A[0] - de) + 'deg)' + gris;
    filtro.textContent = '.g-luz,.g-cuerpo::before{filter:' + gira(218) + '!important}.verde .g-luz,.verde .g-cuerpo::before{filter:' + gira(150) + '!important}' +
      '#liqVideo,#pieVideo,[data-lx-hero] canvas,.inicio-pie video{filter:grayscale(1) sepia(1) ' + (gris ? 'saturate(.35)' : 'saturate(' + (A[1] > .6 ? 4.2 : 2.6) + ') hue-rotate(' + Math.round(A[0] - 40) + 'deg)') + '}'; // tienen varios colores a la vez: se pasan a uno solo
    document.head.append(filtro);
    if (api && api.fondo) api.fondo([aRgb(t.a), aRgb(t.a).map((v) => Math.min(255, v + 26)), aRgb(t.b)]);
  }

  /* ==================== EL GIMNASIO 3D DEL ENTRENO EN VIVO ====================
     El motor 3D no sabe nada de los temas: aquí se tiñen sus luces, paredes y piso desde fuera (motor._dbg.escena). Se guarda el color de fábrica
     de cada pieza para volver a él. El avatar, los músculos y los discos no se tocan. */
  const lin = (c) => c.map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }), DEFABRICA = new WeakMap(), PUESTO = new WeakMap();
  const casi = (r, g, b, t) => Math.abs(r - t[0]) < .004 && Math.abs(g - t[1]) < .004 && Math.abs(b - t[2]) < .004;
  const PIEZAS = [ // color de fábrica → qué hace con el color del tema (a: su tono a plena luz)
    [[.10, .28, 1], (a) => a.map((v) => Math.max(v, .02))], [[.035, .085, .30], (a) => a.map((v) => v * .3)], [[.75, .86, 1], (a) => a.map((v) => .62 + v * .38)],
    [[.036, .039, .052], (a) => a.map((v) => .026 + v * .034)], [[.024, .026, .035], (a) => a.map((v) => .018 + v * .02)]];
  const PLANOS = [[[.07, .16, .46], (a) => a.map((v) => v * .46)], [[.044, .047, .066], (a) => a.map((v) => .036 + v * .024)], [[.059, .066, .096], (a) => a.map((v) => .05 + v * .036)]];
  function sala(motor) { // devuelve true cuando ya no queda nada por teñir en ese motor
    const esc = motor && motor._dbg && motor._dbg.escena; if (!esc) return true;
    const t = TEMAS.find((x) => x.id === temaPuesto) || TEMAS[0]; if (PUESTO.get(motor) === t.id) return true;
    const c = lin(aRgb(t.a)), mx = Math.max(...c, .001), a = c.map((v) => v / mx), nuevo = !!t.id; let hay = false;
    esc.traverse((o) => {
      const g = o.geometry, m = o.material; if (!g || !m) return;
      if (m.uniforms && m.uniforms.uNie && m.uniforms.uDis && g.attributes.aMat && g.attributes.color) { // las piezas de la sala: el color va en cada vértice
        hay = true; const at = g.attributes.color, base = DEFABRICA.get(g) || at.array.slice(); DEFABRICA.set(g, base); const s = at.array; s.set(base);
        if (nuevo) { const pon = PIEZAS.map(([de, f]) => [de, f(a)]); for (let i = 0; i < s.length; i += 3) for (const [de, n] of pon) if (casi(base[i], base[i + 1], base[i + 2], de)) { s[i] = n[0]; s[i + 1] = n[1]; s[i + 2] = n[2]; break; } }
        at.needsUpdate = true; return;
      }
      if (!m.isMeshBasicMaterial || !m.color) return;
      const f = DEFABRICA.get(m) || [m.color.r, m.color.g, m.color.b], p = m.map && m.vertexColors ? [null, (q) => q.map((v) => .78 + v * .5)] : PLANOS.find(([de]) => casi(f[0], f[1], f[2], de)); if (!p) return;
      DEFABRICA.set(m, f); const n = nuevo ? p[1](a) : f; m.color.setRGB(n[0], n[1], n[2]);
    });
    if (hay) PUESTO.set(motor, t.id); return hay;
  }

  /* ==================== FONDOS ANIMADOS DEL PERFIL ==================== */
  const FONDOS = [
    { id: 'brasas', n: 'Brasas', css: 'radial-gradient(120% 90% at 50% 115%,#ff7a2a 0%,#a51d10 34%,#240606 68%,#050204 100%)' },
    { id: 'marea', n: 'Marea', css: 'linear-gradient(160deg,#02060f 0%,#0a2a66 45%,#2f7bff 62%,#04102a 100%)' },
    { id: 'acero', n: 'Acero', css: 'linear-gradient(115deg,#0b0c0f 0%,#4b515c 38%,#c4cad5 50%,#3b4049 62%,#0b0c0f 100%)' },
    { id: 'aurora', n: 'Aurora', css: 'linear-gradient(180deg,#03060d 0%,#0d5a4a 40%,#3dd6a0 55%,#5a3bb0 76%,#050409 100%)' }
  ];
  const FRAG = `precision mediump float;uniform vec2 r;uniform float t;uniform int f;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float b(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+vec2(3.1,1.7);a*=.5;}return v;}
void main(){vec2 u=gl_FragCoord.xy/r;vec2 p=vec2(u.x*r.x/r.y,u.y);vec3 c;
if(f==0){float q=b(vec2(p.x*2.6,p.y*2.2-t*.32)+b(p*2.+t*.08)*.9);float k=smoothstep(1.05,.0,u.y+(.5-q)*1.1);c=mix(vec3(.015,.008,.012),vec3(.62,.07,.03),k);c=mix(c,vec3(1.,.42,.1),smoothstep(.55,1.,k));
 for(int i=0;i<14;i++){float j=float(i);float s=h(vec2(j,3.));vec2 e=vec2(fract(s*7.3+sin(t*.3+j)*.03)*r.x/r.y,fract(s*3.7+t*(.05+s*.07)));float d=length(p-e);c+=vec3(1.,.5,.18)*smoothstep(.012,0.,d)*(1.-e.y)*(.6+.4*sin(t*5.+j));}}
else if(f==1){float q=b(vec2(p.x*1.4+t*.05,p.y*2.8-t*.04));float w=b(vec2(p.x*2.+q*2.4,p.y*3.4+q*2.+t*.07));c=mix(vec3(.008,.02,.055),vec3(.03,.17,.52),smoothstep(.25,.72,w));float l=1.-abs(w-.55)*13.;c+=vec3(.3,.58,1.)*pow(max(l,0.),3.)*.9;}
else if(f==2){float g=n(vec2(p.x*5.,p.y*420.))*.5+n(vec2(p.x*2.,p.y*180.))*.5;float s=p.x*.72+p.y*.5;float m=fract(t*.07)*3.4-.8;float l=exp(-pow((s-m)*3.6,2.))+.34*exp(-pow((s-m+.62)*6.,2.));c=vec3(.062,.067,.078)+vec3(.05)*g+vec3(.7,.74,.8)*l*(.55+.45*g);}
else{c=vec3(.012,.018,.035)+vec3(.02,.02,.05)*u.y;for(int i=0;i<3;i++){float j=float(i);float y=.34+j*.13+.16*(b(vec2(p.x*1.5+j*4.,t*.09+j))-.5)*2.;float d=u.y-y;float a=smoothstep(-.03,.02,d)*exp(-max(d,0.)*(5.2-j));float s=.45+.55*b(vec2(p.x*15.+j*9.,t*.22));c+=mix(vec3(.12,.85,.55),vec3(.45,.25,.95),clamp(d*2.6+j*.18,0.,1.))*a*s*.75;}}
c+=(h(gl_FragCoord.xy+t)-.5)*.022;gl_FragColor=vec4(c,1.);}`;
  function ponerFondo(caja, id) { // pinta el fondo en la caja; devuelve cómo quitarlo. Sin WebGL queda el degradado fijo
    const F = FONDOS.find((x) => x.id === id); if (!F) return () => {};
    const capa = document.createElement('div'); capa.className = 'prem-fondo'; capa.setAttribute('aria-hidden', 'true'); capa.style.cssText = 'position:absolute;inset:0;overflow:hidden;background:' + F.css; caja.append(capa);
    let raf = 0, vivo = true, obs = null, visible = true, gl = null; const quitar = () => { vivo = false; cancelAnimationFrame(raf); if (obs) obs.disconnect(); document.removeEventListener('visibilitychange', pedir); if (gl) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); gl = null; } capa.remove(); };
    const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .5s';
    let ult = 0, t0 = 0, u = null;
    function cuadro(t) {
      raf = 0; if (!vivo) return; if (!capa.isConnected) { quitar(); return; } // la pantalla se cerró
      if (!visible || document.hidden) return;
      if (t - ult >= 32) { // 30 cuadros por segundo bastan
        if (!t0) t0 = t; ult = t; const W = Math.max(2, Math.min(480, Math.round(capa.clientWidth * .75))), H = Math.max(2, Math.round(W * capa.clientHeight / Math.max(1, capa.clientWidth)));
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
        gl.uniform2f(u.r, W, H); gl.uniform1f(u.t, quieto() ? 6 : 6 + (t - t0) / 1000 % 600); gl.drawArrays(gl.TRIANGLES, 0, 3); cv.style.opacity = '1';
      }
      if (!quieto()) raf = requestAnimationFrame(cuadro);
    }
    function pedir() { if (gl && vivo && !raf) raf = requestAnimationFrame(cuadro); }
    try {
      gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
      if (gl) {
        const pr = gl.createProgram(); [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]].forEach(([k, s]) => { const sh = gl.createShader(k); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(pr, sh); });
        gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('sombreador');
        gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
        u = { r: gl.getUniformLocation(pr, 'r'), t: gl.getUniformLocation(pr, 't') }; gl.uniform1i(gl.getUniformLocation(pr, 'f'), FONDOS.indexOf(F));
        cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; cancelAnimationFrame(raf); raf = 0; cv.remove(); });
        capa.append(cv); document.addEventListener('visibilitychange', pedir);
        if ('IntersectionObserver' in window) { obs = new IntersectionObserver((es) => { if (!capa.isConnected) { quitar(); return; } visible = es[es.length - 1].isIntersecting; if (visible) pedir(); }); obs.observe(capa); }
        requestAnimationFrame(pedir);
      }
    } catch (e) { gl = null; cv.remove(); }
    return quitar;
  }

  /* ==================== PIEZAS ==================== */
  function h(sel, at, ...hijos) { // h('div.clase', { atributos }, hijos…)
    const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
    if (tag === 'button') e.type = 'button';
    Object.entries(at || {}).forEach(([k, v]) => { if (v == null || v === false) return; if (k === 'on') Object.entries(v).forEach(([ev, fn]) => e.addEventListener(ev, fn)); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v); });
    hijos.flat().forEach((x) => { if (x != null && x !== false) e.append(x); }); return e;
  }
  const mete = (n, ...l) => l.flat().forEach((x) => { if (x != null && x !== false) n.append(x); });
  function s(tag, at, ...hijos) { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(at || {}).forEach(([k, v]) => e.setAttribute(k, v)); hijos.flat().forEach((x) => x != null && e.append(x)); return e; }
  const ICO = {
    atras: 'M15 5l-7 7 7 7', cerrar: 'M6 6l12 12M18 6L6 18', ir: 'M9 6l6 6-6 6', candado: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z', izq: 'M14 6l-6 6 6 6', der: 'M10 6l6 6-6 6',
    apariencia: 'M12 3a9 9 0 1 0 0 18c1.6 0 2-1.2 1.4-2.3-.7-1.4.2-2.7 1.8-2.7H18a3 3 0 0 0 3-3.2C20.600 7 16.700 3 12 3zM7.500 11h.01M11 7.500h.01M15.500 8.500h.01', progreso: 'M4 19h16M5 15l4-5 4 3 6-8', semana: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4', rutina: 'M3 12h2M19 12h2M5 8v8M8 6v12M16 6v12M19 8v8M8 12h8', comida: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M16 21v-7c-2 0-2.500-2-2.500-5S15 3 16.500 3V21',
    coach: 'M4 5h16v11H10l-5 4v-4H4zM8 9.500h8M8 12.500h5', foto: 'M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z'
  };
  const icono = (k) => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'ico' }, s('path', { d: ICO[k], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.700, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

  const CSS = `:host{all:initial}*{box-sizing:border-box}[hidden]{display:none!important}
.raiz{outline:none;position:fixed;inset:0;z-index:100000;background:#08090c;color:#eceef3;font:400 1rem/1.5 'Montserrat Lode',-apple-system,BlinkMacSystemFont,system-ui,sans-serif;overflow:hidden;--a:#5a96ff;--af:#2f6fe8;--linea:rgba(255,255,255,.1);--suave:#a3a9b6;display:flex;flex-direction:column;-webkit-text-size-adjust:100%}
.cab{flex:none;display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 8px) 10px 8px;border-bottom:1px solid transparent;transition:border-color .2s}.bajado .cab{border-color:var(--linea)}
.cab h1{flex:1;margin:0;font-size:1.06rem;font-weight:600;letter-spacing:-.01em;text-align:center}.cab button{width:44px;height:44px;border:0;background:none;color:inherit;border-radius:50%;display:grid;place-items:center;cursor:pointer}
.ico{width:22px;height:22px;display:block}.cuerpo{flex:1;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:8px 20px calc(env(safe-area-inset-bottom) + 40px)}.dentro{max-width:620px;margin:0 auto}
button,input,textarea,select{font:inherit;color:inherit}button{cursor:pointer;-webkit-tap-highlight-color:transparent}:focus-visible{outline:2px solid var(--a);outline-offset:3px}
h2{margin:34px 0 6px;font-size:1.42rem;line-height:1.2;font-weight:600;letter-spacing:-.02em;text-wrap:balance}h2:first-child{margin-top:10px}h3{margin:26px 0 8px;font-size:1.04rem;font-weight:600}p{margin:0 0 12px;text-wrap:pretty}.nota{color:var(--suave);font-size:.88rem}.peq{font-size:.8rem;color:var(--suave)}
.bt{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;padding:12px 20px;border:0;border-radius:14px;background:#eceef3;color:#0a0b0e;font-weight:600}.bt.dos{background:rgba(255,255,255,.08);color:#eceef3}.bt:disabled{opacity:.45;cursor:default}.bt+.bt{margin-top:10px}.bt:active:not(:disabled){transform:scale(.985)}
.enl{border:0;background:none;padding:10px 0;color:var(--a);font-weight:500;text-align:left}
.discos{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:18px -6px 20px}.disco{position:relative;border:0;background:none;padding:0;border-radius:50%;aspect-ratio:1}.disco svg{width:100%;height:100%;display:block;transition:transform .5s cubic-bezier(.2,.9,.3,1.1),filter .3s}.disco[aria-checked=false] svg{transform:scale(.84);filter:brightness(.55)}
.disco .aro{fill:none;stroke:var(--a);stroke-width:2.500;opacity:0;transition:opacity .3s}.disco[aria-checked=true] .aro{opacity:1}
.elige{min-height:3em;text-align:center;margin:0 0 16px}
.lista{margin:8px 0 0;padding:0;list-style:none;border-top:1px solid var(--linea)}.lista button.fila{display:grid;grid-template-columns:30px 1fr 22px;gap:14px;align-items:center;width:100%;min-height:68px;padding:12px 0;border:0;border-bottom:1px solid var(--linea);background:none;text-align:left}.fila b{display:block;font-weight:600}.fila small{display:block;color:var(--suave);font-size:.85rem;line-height:1.4}.fila>.ico:first-child{color:var(--a);width:26px;height:26px}.fila>.ico:last-child{color:#6d7482;width:18px;height:18px}
.estado{padding:16px 0;border-block:1px solid var(--linea);margin:12px 0 4px}.estado b{font-weight:600}
.seg{display:flex;gap:4px;padding:4px;border-radius:12px;background:rgba(255,255,255,.06);margin:12px 0}.seg button{flex:1;min-height:40px;border:0;border-radius:9px;background:none;color:var(--suave);font-size:.9rem;font-weight:500;padding:4px 8px}.seg button[aria-pressed=true]{background:rgba(255,255,255,.14);color:#fff}
.temas{display:grid;grid-template-columns:repeat(4,1fr);gap:14px 8px;margin:12px 0}.temas button{border:0;background:none;padding:0;font-size:.82rem;color:var(--suave)}.temas i{display:block;width:58px;height:58px;margin:0 auto 6px;border-radius:50%;box-shadow:inset 0 1px 1px rgba(255,255,255,.35),inset 0 0 0 1px rgba(255,255,255,.08);position:relative}.temas [aria-checked=true]{color:#fff;font-weight:600}.temas [aria-checked=true] i::after{content:'';position:absolute;inset:-5px;border-radius:50%;border:2px solid #eceef3}
.fondos{display:grid;grid-template-columns:1fr 1fr;gap:12px}.fondos button{border:0;background:none;padding:0;text-align:left;font-size:.88rem;color:var(--suave)}.fondos .v{position:relative;display:block;aspect-ratio:16/9;border-radius:12px;overflow:hidden;margin-bottom:6px;background:#15171c}.fondos button:first-child{grid-column:1/-1}.fondos .v.nada{aspect-ratio:auto;height:64px;display:grid;place-items:center;color:var(--suave)}.fondos [aria-checked=true]{color:#fff;font-weight:600}.fondos [aria-checked=true] .v{box-shadow:0 0 0 2px #08090c,0 0 0 4px #eceef3}
.int{display:flex;align-items:center;gap:14px;width:100%;padding:14px 0;border:0;border-block:1px solid var(--linea);background:none;text-align:left}.int>span{flex:1}.int small{display:block;color:var(--suave);font-size:.85rem}.int i{flex:none;width:50px;height:30px;border-radius:99px;background:rgba(255,255,255,.18);position:relative;transition:background .2s}.int i::after{content:'';position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .2s}.int[aria-checked=true] i{background:var(--af)}.int[aria-checked=true] i::after{transform:translateX(20px)}
select{width:100%;min-height:48px;padding:0 40px 0 14px;border:1px solid var(--linea);border-radius:12px;background:#14161b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23a3a9b6' stroke-width='2'%3E%3Cpath d='M7 10l5 5 5-5'/%3E%3C/svg%3E") no-repeat right 12px center/20px;-webkit-appearance:none;appearance:none;font-size:16px}
.graf{position:relative;margin:14px 0 6px;touch-action:pan-y}.graf svg{display:block;width:100%;height:auto;overflow:visible}.graf text{fill:var(--suave);font:500 11px 'Montserrat Lode',-apple-system,system-ui,sans-serif;font-variant-numeric:tabular-nums}.graf text.fin{fill:#fff;font-size:13px;font-weight:600}.tip{position:absolute;transform:translate(-50%,-100%);padding:6px 10px;border-radius:8px;background:#23262e;font-size:.8rem;white-space:nowrap;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.5)}
.gran{font-size:2.300rem;line-height:1.1;font-weight:600;letter-spacing:-.03em;margin:14px 0 2px;font-variant-numeric:tabular-nums}
.mus{display:grid;gap:14px;margin:16px 0}.mus .n{display:flex;justify-content:space-between;gap:10px;font-size:.92rem;margin-bottom:6px}.mus .n span:last-child{color:var(--suave);font-variant-numeric:tabular-nums;text-align:right}.riel{position:relative;height:12px;border-radius:4px;background:rgba(255,255,255,.05)}.riel .meta{position:absolute;inset-block:0;background:rgba(255,255,255,.13);border-inline:1px solid rgba(255,255,255,.34)}.riel .b{position:absolute;left:0;top:3px;height:6px;border-radius:0 3px 3px 0;background:var(--a)}
.ley{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:.82rem;color:var(--suave)}.ley i{display:inline-block;width:16px;height:8px;margin-right:7px;border-radius:2px;background:var(--a)}.ley i.m{background:rgba(255,255,255,.13);border-inline:1px solid rgba(255,255,255,.4);height:12px;vertical-align:-1px}.ley i.p{background:none;border:1.500px solid #8a92a3}
.cmp{display:grid;gap:20px;margin:18px 0}.cmp .t{display:flex;justify-content:space-between;font-size:.95rem;margin-bottom:7px}.cmp .t b{font-weight:600}.cmp .t span{color:var(--suave)}.cmp .l{display:grid;grid-template-columns:1fr 74px;gap:10px;align-items:center;font-size:.86rem;font-variant-numeric:tabular-nums;margin-top:5px}.cmp .l span:last-child{text-align:right}.cmp .l i{display:block;height:10px;border-radius:0 4px 4px 0;background:var(--a);min-width:2px}.cmp .l.p i{background:none;border:1.500px solid #8a92a3;border-left:0}
.nav{display:flex;align-items:center;justify-content:space-between;margin:6px 0 10px}.nav b{font-weight:600}.nav button{width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.07);display:grid;place-items:center}.nav button:disabled{opacity:.3}
.txt p{font-size:1.06rem;line-height:1.6;margin-bottom:16px}
.cambio{padding:14px 0;border-bottom:1px solid var(--linea)}.cambio b{display:block;font-weight:600}.cambio .q{color:var(--a);font-weight:600}.cambio small{display:block;color:var(--suave);font-size:.88rem;line-height:1.45}
.prox{display:flex;justify-content:space-between;gap:14px;padding:10px 0;border-bottom:1px solid var(--linea);font-size:.92rem}.prox span:last-child{flex:none;color:#fff;font-weight:600;font-variant-numeric:tabular-nums}
.op{padding:16px 0;border-bottom:1px solid var(--linea)}.op h3{margin:0 0 4px}.op .m{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:.88rem;color:var(--suave);font-variant-numeric:tabular-nums;margin-bottom:4px}.op .m b{color:#fff;font-weight:600}.op p{font-size:.9rem;margin:0}
.alerta{padding:12px 14px;border-radius:12px;background:rgba(255,190,90,.1);color:#ffd9a0;font-size:.9rem;margin:12px 0}.mal{color:#ff9d9d;font-size:.9rem;min-height:1.4em;margin:8px 0}
.charla{display:grid;gap:14px;margin:12px 0}.charla .yo{justify-self:end;max-width:85%;padding:10px 14px;border-radius:16px 16px 4px 16px;background:var(--af);color:#fff;white-space:pre-line}.charla .el{max-width:94%;white-space:pre-line;font-size:1rem;line-height:1.6}.charla .pensando{color:var(--suave)}
.ideas{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.ideas button{padding:9px 14px;border:1px solid var(--linea);border-radius:99px;background:none;font-size:.88rem;min-height:40px}
.dentro.chat{display:flex;flex-direction:column;min-height:100%}.chat .pie{margin-top:auto}.pie{position:sticky;bottom:calc(-40px - env(safe-area-inset-bottom));margin:16px -20px calc(-40px - env(safe-area-inset-bottom));padding:10px 20px calc(12px + env(safe-area-inset-bottom));background:#08090c;border-top:1px solid var(--linea)}.esc{display:flex;gap:8px;align-items:flex-end}.esc textarea{flex:1;min-height:48px;max-height:130px;padding:12px 14px;border:1px solid var(--linea);border-radius:14px;background:#14161b;font-size:16px;line-height:1.4;resize:none}.esc button{flex:none;min-height:48px;padding:0 18px;border:0;border-radius:14px;background:#eceef3;color:#0a0b0e;font-weight:600}.esc button:disabled{opacity:.4}
input[type=text]{width:100%;min-height:48px;padding:0 14px;border:1px solid var(--linea);border-radius:12px;background:#14161b;font-size:16px}.plato{width:100%;max-height:300px;object-fit:cover;border-radius:14px;display:block;margin:12px 0}
.tabla{width:100%;border-collapse:collapse;font-size:.88rem;font-variant-numeric:tabular-nums}.tabla td,.tabla th{padding:8px 4px;border-bottom:1px solid var(--linea);text-align:left;font-weight:400}.tabla th{color:var(--suave)}.tabla td+td,.tabla th+th{text-align:right}details summary{padding:10px 0;color:var(--a);cursor:pointer}
.creador{margin-top:36px;padding-top:6px;border-top:1px dashed rgba(255,255,255,.2)}
@media (min-width:760px){.discos{max-width:460px;margin-inline:auto}.temas{grid-template-columns:repeat(8,1fr)}}@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;

  /* Un disco de gimnasio con el precio grabado */
  function disco(num, bajo) {
    const g = 'd' + num, muescas = [];
    for (let i = 0; i < 3; i++) { const a = i * 120 - 90 + 60, r = 58, x = 100 + r * Math.cos(a * Math.PI / 180), y = 100 + r * Math.sin(a * Math.PI / 180); muescas.push(s('rect', { x: x - 13, y: y - 5.500, width: 26, height: 11, rx: 5.500, transform: `rotate(${a + 90} ${x} ${y})`, fill: '#0a0b0e', stroke: 'rgba(255,255,255,.14)' })); }
    return s('svg', { viewBox: '0 0 200 200', 'aria-hidden': 'true' },
      s('defs', null, s('radialGradient', { id: g + 'a', cx: '.36', cy: '.26', r: '.95' }, s('stop', { offset: 0, 'stop-color': '#5b616d' }), s('stop', { offset: '.35', 'stop-color': '#2b2f37' }), s('stop', { offset: 1, 'stop-color': '#101216' })),
        s('linearGradient', { id: g + 'b', x1: 0, y1: 0, x2: 1, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#e9edf4' }), s('stop', { offset: '.5', 'stop-color': '#737a87' }), s('stop', { offset: 1, 'stop-color': '#c3c9d4' }))),
      s('circle', { cx: 100, cy: 100, r: 95, fill: `url(#${g}a)` }), s('circle', { cx: 100, cy: 100, r: 94, fill: 'none', stroke: 'rgba(255,255,255,.22)', 'stroke-width': 1 }), s('circle', { cx: 100, cy: 100, r: 82, fill: 'none', stroke: 'rgba(0,0,0,.55)', 'stroke-width': 3 }), s('circle', { cx: 100, cy: 100, r: 80, fill: 'none', stroke: 'rgba(255,255,255,.1)', 'stroke-width': 1 }),
      muescas,
      s('text', { x: 100, y: 113, 'text-anchor': 'middle', fill: `url(#${g}b)`, style: "font:800 " + (num.length > 2 ? 46 : 54) + "px 'Unbounded Lode','Montserrat Lode',sans-serif;letter-spacing:-2px" }, num),
      s('text', { x: 100, y: 134, 'text-anchor': 'middle', fill: '#c3c9d4', style: "font:500 13px 'Montserrat Lode',system-ui,sans-serif" }, bajo),
      s('circle', { class: 'aro', cx: 100, cy: 100, r: 98 }));
  }

  /* ==================== PANTALLAS ==================== */
  const SECC = [
    ['coach', 'Coach con IA', 'Pregúntale por tus pesos, tu técnica o tu semana. Conoce tus entrenos.'],
    ['foto', 'Foto de tu comida', 'Tómale foto a tu plato y te estima calorías y proteína.'],
    ['progreso', 'Gráficas a fondo', 'Tu fuerza por ejercicio, tus series contra la meta y un mes contra otro.'],
    ['semana', 'Resumen de la semana', 'Cómo te fue, en pocas líneas, y qué hacer la próxima.'],
    ['rutina', 'Rutina que se ajusta', 'Cambios pequeños cada semana, según cómo vas.'],
    ['comida', 'Qué comer hoy', 'Platos que cuadran con lo que te falta de tu meta.'],
    ['apariencia', 'Apariencia', 'Colores para toda la app, fondos para tu perfil e insignia.']
  ];
  const TITULO = Object.fromEntries(SECC.map((x) => [x[0], x[1]]));
  let abierta = null, charla = [];

  function abrir(api, donde, extra) {
    if (abierta) abierta.cerrar(true);
    const host = document.createElement('div'); host.id = 'lodePremium'; const sh = host.attachShadow({ mode: 'open' });
    sh.append(h('style', null, CSS));
    const titulo = h('h1'), atras = h('button', { 'aria-label': 'Volver' }, icono('atras')), cerrarB = h('button', { 'aria-label': 'Cerrar' }, icono('cerrar')), dentro = h('div.dentro'), cuerpo = h('div.cuerpo', null, dentro);
    const raiz = h('div.raiz', { tabindex: '-1', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Lode Premium' }, h('div.cab', null, atras, titulo, cerrarB), cuerpo);
    sh.append(raiz); document.body.append(host);
    const foco = document.activeElement, antes = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    const P = { api, dentro, cuerpo, raiz, limpiar: [], vez: 0 };
    const colorTema = () => { const t = TEMAS.find((x) => x.id === temaPuesto); if (t && t.id) { const [hh, ss] = aHsl(...aRgb(t.a)); raiz.style.setProperty('--a', 'rgb(' + deHsl(hh, ss, .66) + ')'); raiz.style.setProperty('--af', 'rgb(' + deHsl(hh, ss, .38) + ')'); } else { raiz.style.removeProperty('--a'); raiz.style.removeProperty('--af'); } }; colorTema(); P.colorTema = colorTema;
    let cual = '', directo = !!donde && donde !== 'plan';
    P.ir = (c, x) => {
      P.limpiar.splice(0).forEach((f) => f()); P.vez++; cual = c || ''; dentro.textContent = ''; cuerpo.scrollTop = 0;
      titulo.textContent = cual ? TITULO[cual] : 'Lode Premium'; atras.style.visibility = cual && !directo ? '' : 'hidden';
      if (cual && !api.tiene()) candado(P, cual); else (cual ? PANT[cual] : inicio)(P, x);
    };
    P.verPlanes = () => { directo = false; P.ir(''); };
    const cerrar = (ya) => { if (abierta !== yo) return; abierta = null; P.limpiar.splice(0).forEach((f) => f()); document.documentElement.style.overflow = antes; document.removeEventListener('keydown', tecla, true); document.removeEventListener('visibilitychange', volvio); host.remove(); if (!ya && foco && foco.focus && document.contains(foco)) foco.focus(); if (api.alCerrar) api.alCerrar(); };
    const yo = { cerrar }; abierta = yo; P.cerrar = cerrar;
    const tecla = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); if (cual && !directo) P.ir(''); else cerrar(); }
      if (e.key === 'Tab') { const l = [...sh.querySelectorAll('button,input,textarea,select,summary')].filter((n) => !n.disabled && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden'); if (!l.length) return; const a = sh.activeElement, i = l.indexOf(a); if (e.shiftKey ? i <= 0 : i === l.length - 1 || i < 0) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } }
    };
    const volvio = () => { if (!document.hidden && !cual) api.refrescar().then((cambio) => { if (cambio && abierta === yo && !cual) P.ir(''); }); }; // al volver de la página de pago
    document.addEventListener('keydown', tecla, true); document.addEventListener('visibilitychange', volvio);
    cuerpo.addEventListener('scroll', () => raiz.classList.toggle('bajado', cuerpo.scrollTop > 6), { passive: true });
    atras.addEventListener('click', () => P.ir('')); cerrarB.addEventListener('click', () => cerrar());
    P.ir(donde === 'plan' ? '' : donde || '', extra); raiz.focus({ preventScroll: true });
    return yo;
  }

  function filas(P) {
    return h('ul.lista', null, SECC.map(([k, t, d]) => h('li', null, h('button.fila', { on: { click: () => P.ir(k) } }, icono(k), h('span', null, h('b', null, t), h('small', null, d)), icono(P.api.tiene() ? 'ir' : 'candado')))));
  }
  function planes(P) {
    const api = P.api, e = api.estado(); let plan = 'anual';
    const linea = h('p.elige', { 'aria-live': 'polite' }), b = h('button.bt'), mal = h('p.mal', { role: 'alert' });
    const mk = (k, n, t) => h('button.disco', { role: 'radio', 'aria-label': n + ' pesos ' + t, 'data-k': k, on: { click: () => { plan = k; pintar(); } } }, disco(String(n), t));
    const grupo = h('div.discos', { role: 'radiogroup', 'aria-label': 'Elige tu plan' }, mk('mes', PRECIO.mes, 'al mes'), mk('anual', PRECIO.anual, 'al año'));
    const pintar = () => {
      grupo.querySelectorAll('.disco').forEach((x) => { const si = x.dataset.k === plan; x.setAttribute('aria-checked', String(si)); x.tabIndex = si ? 0 : -1; });
      linea.textContent = plan === 'anual' ? 'Te sale en menos de 50 pesos al mes: ahorras ' + f0.format(PRECIO.mes * 12 - PRECIO.anual) + ' pesos al año.' : 'Pagas mes a mes y lo dejas cuando quieras.';
      b.textContent = 'Continuar con ' + (plan === 'anual' ? '599 pesos al año' : '69 pesos al mes');
    };
    grupo.addEventListener('keydown', (ev) => { if (/^Arrow/.test(ev.key)) { ev.preventDefault(); plan = plan === 'mes' ? 'anual' : 'mes'; pintar(); grupo.querySelector('[aria-checked=true]').focus(); } });
    b.addEventListener('click', async () => { b.disabled = true; mal.textContent = ''; try { await api.pagar(plan); } catch (er) { mal.textContent = er.message; } b.disabled = false; });
    pintar();
    return [grupo, linea, b, mal, h('p.peq', null, 'Precios en pesos mexicanos. Se renueva solo cada ' + 'mes o cada año, según tu plan. Lo cancelas aquí mismo cuando quieras y conservas Premium hasta que termine lo que ya pagaste.'), e.prueba !== false && h('p.peq', null, 'Pagos en modo de prueba: todavía no se cobra dinero real.')];
  }
  function administrar(api, cl, txt) { // abre la página de Stripe
    const m = h('p.mal', { role: 'alert' }), b = h('button.' + cl, { on: { click: async () => { b.disabled = true; m.textContent = ''; try { await api.administrar(); } catch (er) { m.textContent = er.message; } b.disabled = false; } } }, txt); return [b, m];
  }
  function inicio(P, vuelta) {
    const api = P.api, d = P.dentro, e = api.estado(), si = api.tiene(), vez = P.vez;
    if (vuelta === 'listo' && !e.premium) { // el aviso del pago puede tardar unos segundos
      const p = h('p.estado', { role: 'status' }, 'Confirmando tu pago…'); mete(d, p); let n = 0;
      const otra = async () => { await api.refrescar(); if (P.vez !== vez) return; if (api.estado().premium) P.ir('', 'hecho'); else if (++n < 6) setTimeout(otra, 3000); else p.textContent = 'Tu pago todavía no aparece. No pagues otra vez: si ya te llegó el recibo, vuelve a abrir esta pantalla en unos minutos.'; }; otra();
    }
    if (vuelta === 'hecho') mete(d, h('p.estado', { role: 'status' }, 'Listo, ya tienes Lode Premium. Gracias por apoyar la app.'));
    if (vuelta === 'cancelado') mete(d, h('p.estado', { role: 'status' }, 'No se hizo ningún cobro.'));
    if (si) {
      mete(d, h('h2', null, 'Ya es tuyo'), h('p.nota', null, e.premium ? (e.cancela ? 'Cancelado. Sigues con Premium hasta el ' : 'Se renueva el ') + new Date(e.hasta).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : 'Lo estás viendo como si lo hubieras pagado.'), filas(P));
      if (e.premium) mete(d, administrar(api, 'enl', 'Cancelar o cambiar la tarjeta'));
    } else if (/^(past_due|unpaid|paused)$/.test(e.estado || '')) { // el cobro falló: no se ofrece pagar otra vez, se arregla la tarjeta
      mete(d, h('h2', null, 'Tu último pago no pasó'), h('p', null, 'Tu suscripción sigue abierta, pero Premium está en pausa. Cambia la tarjeta para recuperarlo, o cancélala si ya no la quieres.'), administrar(api, 'bt', 'Cambiar la tarjeta o cancelar'));
    } else {
      mete(d, h('h2', null, 'Entrena sabiendo exactamente qué sigue'), h('p.nota', null, 'Un coach que conoce tus pesos, rutinas que se ajustan contigo y la app con tus colores.'), planes(P), h('h2', null, 'Qué incluye'), filas(P),
        h('h3', null, 'Lo que sigue gratis'), h('p.nota', null, 'Todos los ejercicios en 3D, rutinas, entreno en vivo con coach, nutrición, gráficas, perfil público, los colores de tu perfil y los del mapa corporal.'));
    }
    if (api.creador) { // solo Alejandro: para ver las dos caras sin pagar
      const seg = h('div.seg', { role: 'group', 'aria-label': 'Ver como' }, [['1', 'Con Premium'], ['', 'Sin Premium']].map(([v, t]) => h('button', { 'aria-pressed': String((v === '1') === api.probando()), on: { click: () => { api.probar(v === '1'); ponerTema(api.tiene() ? api.pref().tema : '', api); P.colorTema(); P.ir(''); } } }, t)));
      mete(d, h('div.creador', null, h('h3', null, 'Solo tú ves esto'), h('p.nota', null, 'Cambia entre lo que ve alguien con Premium y alguien que todavía no paga.' + (e.premium ? ' Tienes una suscripción de prueba activa, así que siempre lo ves con Premium.' : '')), seg,
        h('p.peq', null, 'Pagos: ' + (e.pagos ? 'conectados en modo de prueba.' : 'sin conectar en el servidor.') + ' Coach con IA: ' + (e.ia ? 'conectado.' : 'sin conectar en el servidor.'))));
    }
  }
  function candado(P, k) {
    mete(P.dentro, h('h2', null, TITULO[k]), h('p', null, SECC.find((x) => x[0] === k)[2]), h('p.nota', null, 'Es parte de Lode Premium: 69 pesos al mes o 599 al año.'), h('button.bt', { on: { click: P.verPlanes } }, 'Ver los planes'));
  }

  const PANT = {};
  /* ---------- Apariencia ---------- */
  PANT.apariencia = (P) => {
    const { api, dentro: d } = P, pf = api.pref();
    const radios = (caja, val, pon) => { const pinta = () => caja.querySelectorAll('[role=radio]').forEach((x) => { const si = x.dataset.v === val(); x.setAttribute('aria-checked', String(si)); }); caja.addEventListener('click', (e) => { const b = e.target.closest('[role=radio]'); if (!b) return; pon(b.dataset.v); pinta(); }); pinta(); return caja; };
    mete(d, h('h2', null, 'Color de la app'), h('p.nota', null, 'Cambia los botones, las luces y los detalles de todas las pantallas.'),
      radios(h('div.temas', { role: 'radiogroup', 'aria-label': 'Color de la app' }, TEMAS.map((t) => { const i = h('i'); i.style.background = `linear-gradient(135deg,${t.a} 0 50%,${t.b} 50% 100%)`; return h('button', { role: 'radio', 'data-v': t.id }, i, t.n); })), () => api.pref().tema || '', (v) => { api.guardar({ tema: v }); ponerTema(v, api); P.colorTema(); }),
      h('h2', null, 'Fondo animado de tu perfil'), h('p.nota', null, 'Sale arriba, en lugar de tu foto o video de fondo. Si eliges «El mío», vuelve el tuyo.'));
    const fs = h('div.fondos', { role: 'radiogroup', 'aria-label': 'Fondo del perfil' }, h('button', { role: 'radio', 'data-v': '' }, h('span.v.nada', null, 'Tu foto o video'), 'El mío'), FONDOS.map((f) => { const v = h('span.v'); v.style.background = f.css; return h('button', { role: 'radio', 'data-v': f.id }, v, f.n); }));
    let quitar = () => {};
    const ver = (id) => { quitar(); const b = id && fs.querySelector('[data-v=' + id + '] .v'); quitar = b ? ponerFondo(b, id) : () => {}; }; // solo se anima el elegido
    mete(d, radios(fs, () => api.pref().fondo || '', (v) => { api.guardar({ fondo: v }); ver(v); })); ver(pf.fondo); P.limpiar.push(() => quitar());
    const sw = h('button.int', { role: 'switch', on: { click: () => { api.guardar({ sello: !api.pref().sello }); pinta(); } } }, h('span', null, 'Insignia Premium', h('small', null, 'Un disco pequeño junto a tu nombre en tu perfil público.')), h('i')), pinta = () => sw.setAttribute('aria-checked', String(!!api.pref().sello)); pinta();
    mete(d, h('h2', null, 'Insignia'), sw);
    if (!api.hayPerfil) mete(d, h('p.nota', null, 'El fondo y la insignia se ven en tu perfil público. Créalo en Perfil para usarlos.'));
  };

  /* ---------- Gráficas ---------- */
  function linea(api, e) {
    const W = 340, H = 190, x0 = 40, x1 = W - 14, y0 = 14, y1 = H - 26, U = (kg) => api.enUnidad(e.nombre, kg), uni = api.unidad(e.nombre), pts = e.puntos.slice(-40), vs = pts.map((p) => U(p.v));
    let mn = Math.min(...vs), mx = Math.max(...vs); const aire = Math.max((mx - mn) * .18, mx * .03, 1); mn = Math.max(0, mn - aire); mx += aire;
    const paso = [1, 2, 2.500, 5, 10, 20, 25, 50, 100, 200].find((p) => (mx - mn) / p <= 4) || 500, ta = pts[0].fecha, tb = pts[pts.length - 1].fecha, X = (t) => tb === ta ? (x0 + x1) / 2 : x0 + (t - ta) / (tb - ta) * (x1 - x0), Y = (v) => y1 - (v - mn) / (mx - mn) * (y1 - y0);
    const caja = h('div.graf'), svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Fuerza estimada en ' + e.nombre + ': de ' + f1.format(vs[0]) + ' a ' + f1.format(vs[vs.length - 1]) + ' ' + uni });
    for (let v = Math.ceil(mn / paso) * paso; v <= mx; v += paso) svg.append(s('line', { x1: x0, x2: x1, y1: Y(v), y2: Y(v), stroke: 'rgba(255,255,255,.08)' }), s('text', { x: x0 - 8, y: Y(v) + 4, 'text-anchor': 'end' }, f1.format(v)));
    const fecha = (t) => new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
    svg.append(s('text', { x: x0, y: H - 6 }, fecha(ta)), tb !== ta ? s('text', { x: x1, y: H - 6, 'text-anchor': 'end' }, fecha(tb)) : '');
    const xy = pts.map((p, i) => [X(p.fecha), Y(vs[i])]);
    svg.append(s('path', { d: 'M' + xy.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L'), fill: 'none', stroke: 'var(--a)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    const u = xy[xy.length - 1], guia = s('line', { y1: y0, y2: y1, stroke: 'rgba(255,255,255,.35)', visibility: 'hidden' }), bola = s('circle', { cx: u[0], cy: u[1], r: 5, fill: 'var(--a)', stroke: '#08090c', 'stroke-width': 2 }); svg.append(guia, bola);
    const tip = h('div.tip', { hidden: true }); mete(caja, svg, tip);
    const ver = (ev) => { const r = svg.getBoundingClientRect(), k = r.width / W, x = (ev.clientX - r.left) / k; let j = 0; xy.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(xy[j][0] - x)) j = i; }); const p = pts[j]; tip.hidden = false; tip.textContent = fecha(p.fecha) + ': ' + f1.format(vs[j]) + ' ' + uni + ' (' + api.kilos(e.nombre, p.peso) + ' × ' + p.reps + ')'; const m = tip.offsetWidth / 2; tip.style.left = Math.max(m, Math.min(r.width - m, xy[j][0] * k)) + 'px'; tip.style.top = Math.max(20, xy[j][1] * k - 12) + 'px'; bola.setAttribute('cx', xy[j][0]); bola.setAttribute('cy', xy[j][1]); guia.setAttribute('x1', xy[j][0]); guia.setAttribute('x2', xy[j][0]); guia.setAttribute('visibility', 'visible'); };
    const fin = () => { tip.hidden = true; guia.setAttribute('visibility', 'hidden'); bola.setAttribute('cx', u[0]); bola.setAttribute('cy', u[1]); };
    svg.addEventListener('pointermove', ver); svg.addEventListener('pointerdown', ver); svg.addEventListener('pointerleave', fin); svg.addEventListener('pointercancel', fin);
    const tabla = h('details', null, h('summary', null, 'Ver los datos en una tabla'), h('table.tabla', null, h('tr', null, h('th', null, 'Día'), h('th', null, 'Mejor serie'), h('th', null, 'Fuerza')), pts.map((p, i) => h('tr', null, h('td', null, fecha(p.fecha)), h('td', null, api.kilos(e.nombre, p.peso) + ' × ' + p.reps), h('td', null, f1.format(vs[i]) + ' ' + uni))).reverse()));
    const dif = vs[vs.length - 1] - vs[0], pct = vs[0] ? Math.round(dif / vs[0] * 100) : 0;
    return [h('p.gran', null, f1.format(vs[vs.length - 1]) + ' ' + uni), h('p.nota', null, pts.length < 2 ? 'Con tu próxima sesión empieza la gráfica.' : pct ? (pct > 0 ? 'Subiste ' : 'Bajaste ') + Math.abs(pct) + ' % desde el ' + fecha(ta) + '.' : 'Igual que el ' + fecha(ta) + '.'), pts.length > 1 && caja, pts.length > 1 && tabla];
  }
  PANT.progreso = (P) => {
    const { api, dentro: d } = P, F = C.fuerza(api, api.ahora() - 366 * 864e5);
    if (!F.length) { mete(d, h('h2', null, 'Todavía no hay datos'), h('p', null, 'Anota al menos un entreno con peso y aquí verás tu fuerza, tus series y tus meses.')); return; }
    const sel = h('select', { 'aria-label': 'Ejercicio' }, F.slice(0, 80).map((e, i) => h('option', { value: String(i) }, e.nombre))), caja = h('div'), pon = () => { caja.textContent = ''; mete(caja, ...linea(api, F[+sel.value]).filter(Boolean)); }; sel.addEventListener('change', pon); pon();
    mete(d, h('h2', null, 'Tu fuerza'), h('p.nota', null, 'Lo máximo que podrías levantar una sola vez, estimado con tus mejores series. No hace falta que lo intentes.'), sel, caja);
    const mus = h('div'), seg = h('div.seg', { role: 'group', 'aria-label': 'Periodo' }, [[0, 'Esta semana'], [4, 'Últimas 4']].map(([n, t]) => h('button', { 'data-n': String(n), on: { click: () => pm(n) } }, t)));
    const pm = (n) => {
      seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.n === n))); mus.textContent = '';
      const l = C.semanaMusculos(api, api.ahora(), n), mx = Math.max(24, ...l.map((x) => x.n)) * 1.04;
      mete(mus, h('div.mus', null, l.map((x) => { const m = h('span.meta'), b = h('span.b'); m.style.left = x.min / mx * 100 + '%'; m.style.width = (x.max - x.min) / mx * 100 + '%'; b.style.width = x.n / mx * 100 + '%';
        return h('div', null, h('div.n', null, h('span', null, x.nombre), h('span', null, f1.format(x.n) + (x.n === 1 ? ' serie' : ' series') + (x.estado === 'bien' ? ', en tu meta' : x.estado === 'falta' ? ', te faltan ' + f1.format(Math.ceil(x.min - x.n)) : ', arriba de tu meta'))), h('div.riel', null, m, b)); })));
    };
    mete(d, h('h2', null, 'Series por músculo'), h('p.nota', null, 'La franja clara es una meta semanal orientativa para tu objetivo. El músculo principal cuenta una serie; el que ayuda, media.'), seg, h('div.ley', null, h('span', null, h('i'), 'Tus series'), h('span', null, h('i.m'), 'Meta')), mus); pm(0);
    const ms = C.meses(api);
    mete(d, h('h2', null, 'Un mes contra otro'));
    if (ms.length < 2) { mete(d, h('p.nota', null, 'Cuando tengas entrenos en dos meses distintos, aquí los comparas.')); return; }
    const nom = (k) => { const t = new Date(Math.floor(k / 12), k % 12, 1).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); }, op = () => ms.map((k) => h('option', { value: String(k) }, nom(k)));
    const a = h('select', { 'aria-label': 'Mes' }, op()), b = h('select', { 'aria-label': 'Comparar con' }, op()); b.value = String(ms[1]); b.style.marginTop = '8px';
    const cc = h('div'), pc = () => {
      cc.textContent = ''; const r = C.comparar(api, +a.value, +b.value, api.ahora()), ley = h('div.ley', null, h('span', null, h('i'), nom(+a.value)), h('span', null, h('i.p'), nom(+b.value))); ley.style.marginTop = '14px';
      if (r.dias && r.dias < 28) mete(cc, h('p.nota', { style: 'margin:12px 0 0' }, 'Se comparan los primeros ' + r.dias + ' días de cada mes, porque uno todavía no termina.'));
      mete(cc, ley, h('div.cmp', null, [['dias', 'Días de entreno', ''], ['series', 'Series', ''], ['volumen', 'Peso total movido', ' kg'], ['records', 'Ejercicios con mejor marca', '']].map(([k, t, u]) => { const va = r.a[k], vb = r.b[k], mx = Math.max(va, vb, 1), ba = h('i'), bb = h('i'); ba.style.width = va / mx * 100 + '%'; bb.style.width = vb / mx * 100 + '%'; const dif = vb ? Math.round((va - vb) / vb * 100) : 0;
        return h('div', null, h('div.t', null, h('b', null, t), h('span', null, va === vb ? 'Igual' : vb ? (dif > 0 ? '+' : '−') + Math.abs(dif) + ' %' : '')), h('div.l', null, h('span', null, ba), h('span', null, f0.format(va) + u)), h('div.l.p', null, h('span', null, bb), h('span', null, f0.format(vb) + u))); })));
    }; a.addEventListener('change', pc); b.addEventListener('change', pc); pc(); mete(d, a, b, cc);
  };

  /* ---------- Resumen de la semana ---------- */
  PANT.semana = (P) => {
    const { api, dentro: d } = P, esta = api.inicioSemana(api.ahora()), min = api.registros.reduce((m, r) => Math.min(m, r.fecha), Infinity);
    if (!Number.isFinite(min)) { mete(d, h('h2', null, 'Tu primer resumen llega pronto'), h('p', null, 'Anota tus entrenos de esta semana y el lunes aquí estará escrito cómo te fue.')); return; }
    let ini = api.semanaMas(esta, -1); if (min >= esta) ini = esta;
    const caja = h('div'), pon = () => {
      caja.textContent = ''; const fin = api.semanaMas(ini, 1) - 1, f = (t, o) => new Date(t).toLocaleDateString('es-MX', o), r = C.resumen(api, ini);
      const izq = h('button', { 'aria-label': 'Semana anterior', disabled: ini <= api.inicioSemana(min), on: { click: () => { ini = api.semanaMas(ini, -1); pon(); } } }, icono('izq')), der = h('button', { 'aria-label': 'Semana siguiente', disabled: ini >= esta, on: { click: () => { ini = api.semanaMas(ini, 1); pon(); } } }, icono('der'));
      const mismo = new Date(ini).getMonth() === new Date(fin).getMonth();
      mete(caja, h('div.nav', null, izq, h('b', { 'aria-live': 'polite' }, 'Del ' + f(ini, mismo ? { day: 'numeric' } : { day: 'numeric', month: 'long' }) + ' al ' + f(fin, { day: 'numeric', month: 'long' })), der),
        ini === esta && h('p.nota', null, 'Esta semana todavía no termina.'), h('div.txt', null, r.parrafos.map((t) => h('p', null, t))));
    }; pon(); mete(d, caja);
  };

  /* ---------- Rutina que se ajusta ---------- */
  PANT.rutina = (P) => {
    const { api, dentro: d } = P;
    if (!api.rutinas.length) { mete(d, h('h2', null, 'Primero crea una rutina'), h('p', null, 'En Entreno puedes crearla o cargar la recomendada. Después aquí se ajusta contigo cada semana.')); return; }
    const sw = h('button.int', { role: 'switch', on: { click: () => { const v = !api.pref().auto; api.guardar({ auto: v, autoSem: v ? api.inicioSemana(api.ahora()) : 0 }); pinta(); } } }, h('span', null, 'Ajustar sola cada lunes', h('small', null, 'Hace estos cambios por ti y te avisa. Siempre los puedes deshacer.')), h('i')), pinta = () => sw.setAttribute('aria-checked', String(!!api.pref().auto)); pinta(); mete(d, sw);
    const atras = api.previo();
    if (atras) { const b = h('button.bt.dos', { on: { click: () => { const n = api.deshacer(); P.ir('rutina'); api.aviso(n ? 'Tus rutinas volvieron a como estaban' : 'Ya habías cambiado esas rutinas a mano: no se tocaron'); } } }, 'Deshacer el último ajuste'); mete(d, h('div', { style: 'margin-top:14px' }, b)); }
    api.rutinas.forEach((rt) => {
      const ya = api.ajustadas().has(rt.id), r = ya ? { cambios: [] } : C.ajustarRutina(api, rt, api.ahora());
      mete(d, h('h2', null, rt.nombre));
      if (r.cambios.length) mete(d, ...r.cambios.map((c) => h('div.cambio', null, h('b', null, c.nombre), h('span.q', null, c.que), h('small', null, c.motivo)))); else mete(d, h('p.nota', null, ya ? 'Ya se ajustó esta semana. El lunes vuelvo a revisarla.' : 'Sin cambios por ahora: sigue como está.'));
      mete(d, h('h3', null, 'Tus próximos pesos'), ...C.proximos(api, rt).map((x) => h('div.prox', null, h('span', null, x.nombre), h('span', null, x.txt))));
      if (r.cambios.length) mete(d, h('div', { style: 'margin-top:16px' }, h('button.bt', { disabled: api.entrenando(), on: { click: () => { api.aplicar([r.nueva]); api.aviso('Rutina actualizada'); P.ir('rutina'); } } }, api.entrenando() ? 'Termina tu entreno para aplicarlos' : 'Aplicar ' + (r.cambios.length === 1 ? 'el cambio' : 'los ' + r.cambios.length + ' cambios'))));
    });
    mete(d, h('p.peq', { style: 'margin-top:26px' }, 'Si algo te duele, no sigas el ajuste: para y consulta a un médico o fisioterapeuta.'));
  };

  /* ---------- Qué comer hoy ---------- */
  PANT.comida = (P, revisado) => {
    const { api, dentro: d } = P;
    if (!api.metas) { mete(d, h('h2', null, 'Faltan tus metas'), h('p', null, 'Completa tu perfil en Nutrición y pulsa «Calcular mis metas». Con eso te propongo platos a tu medida.'), h('button.bt', { on: { click: () => { P.cerrar(true); api.irNutricion(); } } }, 'Ir a Nutrición')); return; }
    const r = C.sugerirComida(api, new Date(api.ahora()).getHours(), (api.perfil || {}).restr, revisado === true), f = r.falta;
    if (r.lleno) mete(d, h('h2', null, 'Ya llegaste a tu meta de hoy'), h('p', null, 'No hace falta comer más para cumplir, ni compensar mañana si te pasaste. Si tienes hambre, come tranquilo.'));
    else mete(d, h('h2', null, f.p > 0 ? 'Te faltan ' + f0.format(f.p) + ' g de proteína' : 'Tu proteína de hoy ya está'), h('p.nota', null, 'Y te quedan ' + f0.format(f.kcal) + ' kcal para tu meta de hoy.' + (r.opciones.length ? ' Estos platos se acercan:' : '')));
    if (r.ev.nombres.length) mete(d, h('p.alerta', null, 'Quité los platos con ' + r.ev.nombres.join(', ') + ', como pusiste en tu perfil. Si tienes alergia, revisa siempre los ingredientes y las etiquetas.'));
    if (r.ev.dudas.length) mete(d, h('p.alerta', null, 'No estoy seguro de haber entendido «' + r.ev.dudas.join(', ') + '» de tus alergias o preferencias. ' + (r.aclarar ? 'Prefiero no proponerte nada hasta estar seguro. Escríbelo con otras palabras en tu perfil de Nutrición, por ejemplo «lácteos» o «nueces».' : 'Revisa los ingredientes de cada plato antes de elegir.')));
    if (r.aclarar) mete(d, h('button.bt', { on: { click: () => { P.cerrar(true); api.irNutricion(); } } }, 'Corregir mi perfil'), h('button.bt.dos', { on: { click: () => { d.textContent = ''; PANT.comida(P, true); } } }, 'Ver platos y revisarlos yo'));
    r.opciones.forEach((o) => mete(d, h('div.op', null, h('h3', null, o.nombre), h('div.m', null, h('span', null, h('b', null, f0.format(o.p) + ' g'), ' proteína'), h('span', null, h('b', null, f0.format(o.kcal)), ' kcal'), h('span', null, f0.format(o.c) + ' g carbos'), h('span', null, f0.format(o.g) + ' g grasas')), h('p.nota', null, o.items.map(api.textoItem).join(', ')), h('button.enl', { on: { click: () => { P.cerrar(true); api.anotar(o.items); } } }, 'Pasar a mi diario'))));
    if (!r.lleno && !r.aclarar && !r.opciones.length) mete(d, h('p', null, 'No encontré un plato que cuadre con lo que te queda. Algo ligero que ya comas normalmente es suficiente.'));
    if (r.falta.kcal >= 80) mete(d, h('p.peq', { style: 'margin-top:20px' }, 'Son estimaciones y no reemplazan a un nutriólogo.' + (+((api.perfil || {}).edad) < 18 ? ' Eres menor de edad: habla de tus metas con tu familia y un profesional de salud.' : '')));
  };

  /* ---------- Coach con IA y foto ---------- */
  function permisoIA(P, sigue) { // edad y consentimiento, antes de mandar nada
    const { api, dentro: d } = P, edad = parseInt((api.perfil || {}).edad, 10);
    if (Number.isFinite(edad) && edad < 18) { mete(d, h('h2', null, 'Es para mayores de 18'), h('p', null, 'El coach con IA no está disponible para menores de edad. El coach en vivo de tus entrenos sigue funcionando igual.')); return; }
    if (!api.estado().ia) { // sin la clave en el servidor no hay IA: se dice antes de pedir permiso o una foto
      const m = h('p.nota', { role: 'status' }), b = h('button.bt.dos', { on: { click: async () => { b.disabled = true; m.textContent = 'Comprobando…'; const vez = P.vez; await api.refrescar(); if (P.vez !== vez) return; b.disabled = false; if (api.estado().ia) { d.textContent = ''; permisoIA(P, sigue); } else m.textContent = 'Sigue sin estar conectada.'; } } }, 'Volver a comprobar');
      mete(d, h('h2', null, 'La IA todavía no está conectada'), h('p', null, 'Falta poner la clave de la IA en el servidor de Lode. Todo lo demás de Premium ya funciona, y el coach en vivo de tus entrenos también.'), b, m); return;
    }
    if (api.pref().iaOk === 2) { sigue(); return; } // 2: la versión del texto de abajo; si cambia lo que se manda, súbela
    mete(d, h('h2', null, 'Antes de usar la IA'), h('p', null, 'Para responderte se procesa con Claude, la IA de Anthropic, pasando por el servidor de Lode:'), h('p', null, 'Tu pregunta y las fotos de comida que elijas. Tus rutinas, con el nombre que les pusiste, y tus últimos pesos y repeticiones. Tu objetivo, edad, sexo, peso corporal, alergias o preferencias, y las calorías y proteína que llevas hoy.'), h('p', null, 'No se mandan tu nombre, tu usuario ni tu código, y Lode no guarda lo que preguntas ni tus fotos.'),
      h('p', null, 'La IA se puede equivocar. No es un médico ni un nutriólogo: si algo te duele, para y consulta a un profesional.'), h('button.bt', { on: { click: () => { api.guardar({ iaOk: 2 }); d.textContent = ''; sigue(); } } }, 'Tengo 18 años o más y acepto'), h('button.bt.dos', { on: { click: () => P.cerrar() } }, 'Ahora no'));
  }
  PANT.coach = (P) => permisoIA(P, () => {
    const { api, dentro: d } = P, caja = h('div.charla', { 'aria-live': 'polite' }), mal = h('p.mal', { role: 'alert' }), tx = h('textarea', { rows: '1', maxlength: '500', placeholder: 'Escribe tu pregunta', 'aria-label': 'Tu pregunta' }), b = h('button', { disabled: true }, 'Enviar');
    const F = C.fuerza(api, api.ahora() - 45 * 864e5)[0], ideas = h('div.ideas', null, [F ? '¿Cómo subo en ' + F.nombre + '?' : '¿Con cuánto peso empiezo?', '¿Qué le falta a mi rutina?', '¿Qué músculo estoy descuidando?', '¿Cuánto debo descansar entre series?', '¿Qué hago si no avanzo?'].map((t) => h('button', { on: { click: () => { tx.value = t; enviar(); } } }, t)));
    const intro = h('div', null, h('h2', null, '¿En qué te ayudo?'), h('p.nota', null, 'Veo tus rutinas, tus últimos pesos, tus metas y tus alergias.'), ideas), pon = () => { caja.textContent = ''; charla.forEach((x) => mete(caja, h('div.yo', null, x.p), h('div.el', null, x.r))); intro.hidden = charla.length > 0; };
    let ocupado = false; const vez = P.vez, alto = () => { tx.style.height = 'auto'; tx.style.height = Math.min(130, tx.scrollHeight + 2) + 'px'; b.disabled = ocupado || !tx.value.trim(); };
    async function enviar() {
      const p = tx.value.trim(); if (!p || ocupado) return; ocupado = true; mal.textContent = ''; tx.value = ''; alto(); intro.hidden = true;
      const yo = h('div.yo', null, p), el = h('div.el.pensando', null, 'Pensando…'); mete(caja, yo, el); yo.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' });
      try { const r = await api.ia({ tipo: 'coach', pregunta: p, datos: C.contexto(api, api.ahora()), charla: charla.slice(-4), mayor: true }); charla.push({ p, r: r.texto }); if (P.vez !== vez) return; el.classList.remove('pensando'); el.textContent = r.texto; }
      catch (e) { if (P.vez !== vez) return; yo.remove(); el.remove(); mal.textContent = e.message; if (!tx.value) tx.value = p; intro.hidden = charla.length > 0; }
      ocupado = false; alto();
    }
    tx.addEventListener('input', alto); tx.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); enviar(); } }); b.addEventListener('click', enviar);
    d.classList.add('chat'); P.limpiar.push(() => d.classList.remove('chat')); pon(); mete(d, intro, caja, mal, h('div.pie', null, h('div.esc', null, tx, b), h('p.peq', { style: 'margin:8px 0 0' }, 'Se puede equivocar. Con dolor o lesión, para y ve con un profesional.')));
  });
  function reducir(archivo) { // JPEG de 1024 px como mucho; al redibujarla se pierden la ubicación y los demás datos de la foto
    return new Promise((ok, no) => { const u = URL.createObjectURL(archivo), im = new Image(); im.onload = () => { const k = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); let q = .82, t = c.toDataURL('image/jpeg', q); while (t.length > 850000 && q > .4) { q -= .12; t = c.toDataURL('image/jpeg', q); } ok(t); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('No se pudo abrir esa foto. Prueba con otra.')); }; im.src = u; });
  }
  PANT.foto = (P) => permisoIA(P, () => {
    const { api, dentro: d } = P, vez = P.vez, mal = h('p.mal', { role: 'alert' }), sal = h('div', { 'aria-live': 'polite' }), arch = h('input', { type: 'file', accept: 'image/*', hidden: true }), vista = h('div'), nota = h('input', { type: 'text', maxlength: '160', placeholder: 'Opcional: sin aceite, porción grande…', 'aria-label': 'Algo que no se vea en la foto' }), b = h('button.bt', { hidden: true }, 'Estimar esta comida'), elegir = h('button.bt', { on: { click: () => arch.click() } }, 'Tomar o elegir foto');
    let foto = ''; nota.hidden = true;
    arch.addEventListener('change', async () => { const a = arch.files[0]; arch.value = ''; if (!a) return; mal.textContent = ''; sal.textContent = ''; try { foto = await reducir(a); } catch (e) { mal.textContent = e.message; return; } if (P.vez !== vez) return; vista.textContent = ''; vista.append(h('img.plato', { src: foto, alt: 'Tu comida' })); nota.hidden = b.hidden = false; elegir.classList.add('dos'); elegir.textContent = 'Cambiar la foto'; });
    b.addEventListener('click', async () => {
      b.disabled = elegir.disabled = true; b.textContent = 'Mirando tu plato…'; mal.textContent = ''; sal.textContent = '';
      try {
        const r = await api.ia({ tipo: 'foto', imagen: foto.slice(foto.indexOf(',') + 1), nota: nota.value.trim(), mayor: true }); if (P.vez !== vez) return;
        if (!r.alimentos.length) mal.textContent = r.nota || 'No vi comida en la foto. Prueba con otra.';
        else { const t = r.alimentos.reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: a.p + x.p }), { kcal: 0, p: 0 });
          mete(sal, h('p.gran', null, f0.format(t.kcal) + ' kcal'), h('p.nota', null, f0.format(t.p) + ' g de proteína, más o menos.'), h('table.tabla', null, h('tr', null, h('th', null, 'Alimento'), h('th', null, 'Gramos'), h('th', null, 'kcal'), h('th', null, 'Prot.')), r.alimentos.map((x) => h('tr', null, h('td', null, x.nombre), h('td', null, f0.format(x.gramos)), h('td', null, f0.format(x.kcal)), h('td', null, f0.format(x.p) + ' g')))), r.nota && h('p.nota', { style: 'margin-top:12px' }, r.nota),
            h('button.bt', { style: 'margin-top:12px', on: { click: () => { P.cerrar(true); api.anotar(r.alimentos.map((x) => ({ manual: true, nombre: x.nombre + (x.gramos ? ' (' + f0.format(x.gramos) + ' g)' : ''), kcal: Math.round(x.kcal), p: x.p, c: x.c, g: x.g }))); } } }, 'Revisar y guardar en mi diario')); }
      } catch (e) { if (P.vez === vez) mal.textContent = e.message; }
      b.disabled = elegir.disabled = false; b.textContent = 'Estimar esta comida';
    });
    mete(d, h('h2', null, '¿Qué vas a comer?'), h('p.nota', null, 'Que se vea todo el plato, con buena luz. Es una estimación: el aceite y las salsas casi no se notan. Si tienes alergias, no la uses para saber qué lleva un platillo.'), vista, nota, h('div', { style: 'margin-top:12px' }, b, elegir), arch, mal, sal);
  });

  /* Insignia junto al nombre, en el perfil público */
  function sello() {
    const e = h('span.prem-sello', { role: 'img', 'aria-label': 'Lode Premium', title: 'Lode Premium' }); e.style.cssText = 'display:inline-block;width:.86em;height:.86em;margin-left:.34em;vertical-align:-.06em';
    e.append(s('svg', { viewBox: '0 0 24 24', width: '100%', height: '100%', style: 'display:block' }, s('defs', null, s('linearGradient', { id: 'premSelloG', x1: 0, y1: 0, x2: 1, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#fff' }), s('stop', { offset: '.5', 'stop-color': '#8b93a2' }), s('stop', { offset: 1, 'stop-color': '#dfe3ea' }))), s('circle', { cx: 12, cy: 12, r: 11, fill: 'url(#premSelloG)' }), s('circle', { cx: 12, cy: 12, r: 7.600, fill: 'none', stroke: '#15171c', 'stroke-width': 1.200, opacity: .55 }), s('circle', { cx: 12, cy: 12, r: 3.100, fill: '#15171c' }))); return e;
  }
  /* Ajuste automático del lunes: devuelve las rutinas nuevas que cambian */
  const ajustarTodo = (api) => api.rutinas.filter((rt) => !api.ajustadas().has(rt.id)).map((rt) => C.ajustarRutina(api, rt, api.ahora())).filter((r) => r.cambios.length);

  window.LODE_PREMIUM = { abrir, ponerTema, sala, ponerFondo, sello, ajustarTodo, TEMAS, FONDOS };
})();
