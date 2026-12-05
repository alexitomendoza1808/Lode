/* LODE · Pantalla de bienvenida: doble hélice de ADN hecha de partículas (WebGL2, sin librerías).
   - Geometría: miles de partículas sobre la superficie de dos hebras y sus peldaños, con textura de cuentas.
   - GPU: el giro, la proyección, la luz, la profundidad de campo (tamaño y opacidad según la distancia)
     y la física del toque (transform feedback: cada partícula guarda su desplazamiento y velocidad).
   - Toque: las partículas cerca de cada dedo se dispersan como polvo; al soltar vuelven con un resorte.
   Los parámetros están en adn-config.js (window.LODE_ADN_CONFIG). */
(function () {
  'use strict';

  function hexRGB(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cruz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

  /* ---------- Geometría: puntos sobre la superficie de las hebras y peldaños ---------- */
  function generar(N, H, rnd) {
    const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), ext = new Float32Array(N * 4);
    const R = H.radio, k = 2 * Math.PI / H.paso, rh = H.grosorHebra, rp = H.grosorPeldano, Lb = H.largoCuenta;
    const largo = H.hasta - H.desde, vel = Math.sqrt(1 + R * R * k * k);
    const nPel = Math.floor(largo / H.paso * H.peldanosPorVuelta);
    const largoPel = 2 * R * 0.9;
    const areaHebras = 2 * (2 * Math.PI * rh) * largo * vel, areaPel = nPel * (2 * Math.PI * rp) * largoPel;
    const pHebra = areaHebras / (areaHebras + areaPel);
    // perfil de cuentas: el radio crece y decrece como una cadena de esferas
    const cuenta = (s, r0) => {
      const f = (s / Lb) % 1, x = (f < 0 ? f + 1 : f) * 2 - 1, q = Math.sqrt(Math.max(0, 1 - x * x * 0.85));
      const dq = q > 1e-4 ? -0.85 * x / q * (2 / Lb) : 0;
      return [r0 * (0.68 + 0.32 * q), r0 * 0.32 * dq];
    };
    for (let i = 0; i < N; i++) {
      let px, py, pz, nx, ny, nz, tipo;
      const phi = rnd() * Math.PI * 2, cphi = Math.cos(phi), sphi = Math.sin(phi);
      if (rnd() < pHebra) {
        tipo = 0;
        const j = rnd() < 0.5 ? 0 : 1, y = H.desde + rnd() * largo, th = y * k + j * Math.PI;
        const c = Math.cos(th), s = Math.sin(th);
        const T = norm([-R * s * k, 1, R * c * k]), N1 = [c, 0, s], N2 = norm(cruz(T, N1));
        const [r, dr] = cuenta(y * vel + j * Lb * 0.5, rh);
        const rx = cphi * N1[0] + sphi * N2[0], ry = cphi * N1[1] + sphi * N2[1], rz = cphi * N1[2] + sphi * N2[2];
        px = R * c + r * rx; py = y + r * ry; pz = R * s + r * rz;
        const n = norm([rx - dr * T[0], ry - dr * T[1], rz - dr * T[2]]); nx = n[0]; ny = n[1]; nz = n[2];
      } else {
        tipo = 1;
        const m = Math.floor(rnd() * nPel), y = H.desde + (m + 0.5) * H.paso / H.peldanosPorVuelta, th = y * k;
        const c = Math.cos(th), s = Math.sin(th);
        const D = [-c, 0, -s], E1 = [0, 1, 0], E2 = cruz(D, E1);
        const u = (rnd() * 2 - 1) * 0.9 * R;   // a lo largo del peldaño, de una hebra a la otra
        const [r0, dr] = cuenta(u + 50, rp);
        const r = r0 * (1 - 0.18 * Math.exp(-u * u * 60));   // ligera unión en el centro (los dos pares de bases)
        const rx = cphi * E1[0] + sphi * E2[0], ry = cphi * E1[1] + sphi * E2[1], rz = cphi * E1[2] + sphi * E2[2];
        px = -u * D[0] + r * rx; py = y + r * ry; pz = -u * D[2] + r * rz;
        const n = norm([rx + dr * D[0], ry, rz + dr * D[2]]); nx = n[0]; ny = n[1]; nz = n[2];
      }
      pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz;
      nor[i * 3] = nx; nor[i * 3 + 1] = ny; nor[i * 3 + 2] = nz;
      ext[i * 4] = rnd(); ext[i * 4 + 1] = tipo; ext[i * 4 + 2] = rnd(); ext[i * 4 + 3] = rnd();
    }
    return { pos, nor, ext };
  }

  /* ---------- Shaders ---------- */
  const COMUN = `#version 300 es
precision highp float;
uniform mat3 uEje; uniform vec3 uCen; uniform float uRot; uniform mat4 uProj; uniform vec2 uVP;
vec3 girar(vec3 p){ float c=cos(uRot), s=sin(uRot); return vec3(c*p.x - s*p.z, p.y, s*p.x + c*p.z); }
vec3 aCam(vec3 p){ return uEje*girar(p) + uCen; }
`;
  const VS_FISICA = COMUN + `
in vec3 aPos; in vec4 aExt; in vec4 aEst;
uniform vec3 uT[5]; uniform float uDt, uR, uF, uK, uC, uArr;
out vec4 vEst;
void main(){
  vec4 cl = uProj*vec4(aCam(aPos),1.);
  vec2 off = aEst.xy, vel = aEst.zw;
  if (cl.w < .3) { vEst = vec4(0.); return; }
  vec2 casa = vec2((cl.x/cl.w*.5+.5)*uVP.x, (.5-cl.y/cl.w*.5)*uVP.y);
  vec2 p = casa + off, ac = vec2(0.);
  float suelta = 0.;
  for (int i=0;i<5;i++){
    if (uT[i].z < .5) continue;
    suelta = max(suelta, 1. - smoothstep(uR, uR*1.3, length(casa - uT[i].xy)));
    vec2 d = p - uT[i].xy; float L = length(d);
    if (L < uR) {
      float f = 1. - L/uR, a = (aExt.x - .5)*1.5;
      vec2 dir = L > .5 ? d/L : vec2(cos(aExt.z*6.2832), sin(aExt.z*6.2832));
      dir = mat2(cos(a), sin(a), -sin(a), cos(a))*dir;
      ac += dir*uF*f*f*(.55 + .9*aExt.w);
    }
  }
  ac += -uK*(1.-suelta)*off - mix(uC, uArr, suelta)*vel;
  vel += ac*uDt; off += vel*uDt;
  if (dot(off,off) < .002 && dot(vel,vel) < .02) { off = vec2(0.); vel = vec2(0.); }
  vEst = vec4(off, vel);
}`;
  const FS_NADA = `#version 300 es
precision mediump float; out vec4 o; void main(){ o = vec4(0.); }`;

  const VS_DIBUJO = COMUN + `
in vec3 aPos; in vec3 aNor; in vec4 aExt; in vec4 aEst;
uniform float uPase, uFoc, uZf, uApert, uTam, uEsc, uDpr, uMaxPx, uKd, uBanda, uEmp;
float h3(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
float ruido(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
uniform vec3 uSombra, uBase, uBrillo, uLejano, uSuelta;
out vec3 vCol; out float vA;
void fuera(){ gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; vA = 0.; vCol = vec3(0.); }
void main(){
  vec3 pc = aCam(aPos); float z = -pc.z;
  if (z < .3) { fuera(); return; }
  vec3 n = normalize(uEje*girar(aNor));
  vec2 off = aEst.xy; float g = smoothstep(4., 45., length(off));
  float sF = uTam*uEsc*uFoc/z, coc = uApert*uFoc*max(0., abs(1./uZf - 1./z) - uBanda);
  float s, a = 1.;
  if (uPase < .5) {                                   // nítido: superficie lisa (solo la cara que mira a la cámara)
    if (coc > 6.5 || (g < .5 && dot(n, normalize(-pc)) < -.04)) { fuera(); return; }
    s = (sF + coc*.35)*1.5;
  } else {                                            // desenfoque: discos suaves, se dibuja una fracción y se compensa la opacidad
    if (coc < 4.) { fuera(); return; }
    s = min(max(sF, coc*1.15), uMaxPx);
    float r = sF/s; r *= r;
    float p = min(1., r*uKd);
    if (aExt.z > p) { fuera(); return; }
    a = r/p*.9*smoothstep(4., 9., coc);
  }
  // luz: desde arriba y un poco de frente; brillo especular en el borde superior, sombras profundas
  vec3 L = normalize(vec3(-.25, 1., .55)), V = normalize(-pc), Hh = normalize(L + V);
  float dif = max(dot(n, L), 0.), esp = pow(max(dot(n, Hh), 0.), 16.), borde = pow(1. - max(dot(n, V), 0.), 2.5);
  vec3 c = mix(uSombra*.55, uBase, smoothstep(.0, .95, dif))*(.5 + .68*dif);
  c += uBrillo*(esp*.85 + borde*dif*.3);
  c *= .86 + .2*ruido(aPos*16.) + .08*ruido(aPos*41.);   // textura fija sobre la superficie (gira con el ADN)
  float lej = smoothstep(uZf*1.2, uZf*2.5, z), cer = smoothstep(uZf*.78, uZf*.3, z);
  c = mix(c, uLejano*(.55 + .45*dif), lej*.88);
  c *= 1. - .8*cer;
  float lejos = smoothstep(uZf*2.6, uZf*4.2, z);
  c *= 1. - .85*lejos; a *= 1. - .6*lejos;
  c = mix(c, uSuelta*(.8 + .5*aExt.w), g*.5) + uBase*g*.25;   // sueltas: polvo azul que brilla
  s *= 1. - .45*g;
  vec4 cl = uProj*vec4(pc, 1.);
  cl.xy += vec2(off.x, -off.y)*2./uVP*cl.w;
  gl_Position = cl;
  if (uEmp > 0.) { vec4 c2 = uProj*vec4(pc*(1. + uEmp/z), 1.); gl_Position.z = c2.z/c2.w*cl.w; }   // pasada de profundidad: un poco hacia atrás
  gl_PointSize = max(1., s*uDpr);
  vCol = c; vA = a;
}`;
  // Superficie lisa (surface splatting): 1) profundidad de la cara de enfrente, 2) suma ponderada de las partículas
  // de esa cara con un peso gaussiano, 3) normalización. Los discos vecinos se funden: no se ven círculos.
  const FS_PROF = `#version 300 es
precision mediump float; in vec3 vCol; in float vA; out vec4 o;
void main(){ vec2 q = gl_PointCoord*2.-1.; if (dot(q,q) > .85) discard; o = vec4(0.); }`;
  const FS_ACUM = `#version 300 es
precision mediump float; in vec3 vCol; in float vA; uniform float uK; out vec4 o;
void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; float w = exp(-r*2.4)*uK; o = vec4(vCol*w, w); }`;
  const VS_PANTALLA = `#version 300 es
out vec2 vUv; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p*2. - 1., 0., 1.); }`;
  const FS_NORMAL = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uAcc; uniform float uK; out vec4 o;
void main(){ vec4 a = texture(uAcc, vUv); float al = smoothstep(.02*uK, .3*uK, a.a);
  o = vec4(a.rgb/max(a.a, 1e-5)*al, 1.); }`;
  const FS_SUAVE = `#version 300 es
precision mediump float; in vec3 vCol; in float vA; out vec4 o;
void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; float a = vA*(1.-r)*(1.-r); o = vec4(vCol*a, a); }`;

  // Polvo flotando: motas con desenfoque según su profundidad (bokeh)
  const VS_POLVO = `#version 300 es
precision highp float;
in vec4 aSem; uniform float uT, uFoc, uZf, uApert, uDpr, uTanX, uTanY, uBanda; uniform mat4 uProj; uniform vec3 uPolvo;
out vec3 vCol; out float vA;
void main(){
  float z = mix(2.2, 15., aSem.z);
  float ny = fract(aSem.y + uT*(.004 + .01*aSem.w)), nx = aSem.x + .015*sin(uT*.25 + aSem.w*6.28);
  vec3 p = vec3((nx*2.-1.)*z*uTanX*1.15, (ny*2.-1.)*z*uTanY*1.15, -z);
  float coc = uApert*uFoc*max(0., abs(1./uZf - 1./z) - uBanda), s = max(1.6, coc*.9 + 1.4);
  float tw = .55 + .45*sin(uT*(.6 + aSem.w) + aSem.x*20.);
  gl_Position = uProj*vec4(p, 1.); gl_PointSize = min(s, 60.)*uDpr;
  vCol = uPolvo; vA = (.5 + .5*aSem.w)*tw*clamp(3.2/s, .06, .75);
}`;

  function compilar(gl, vs, fs, tf) {
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a); gl.attachShader(p, b);
    if (tf) gl.transformFeedbackVaryings(p, tf, gl.SEPARATE_ATTRIBS);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.deleteShader(a); gl.deleteShader(b);
    const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i), nom = u.name.replace(/\[0\]$/, ''); U[nom] = gl.getUniformLocation(p, u.name); }
    return { p, U, A: (nom) => gl.getAttribLocation(p, nom) };
  }

  function nivelDispositivo() {
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
    const px = (screen.width || 400) * (screen.height || 800) * Math.pow(window.devicePixelRatio || 1, 2);
    if (cores >= 6 && mem >= 4 && px < 5e6) return 'alto';
    if (cores >= 4 && mem >= 2) return 'medio';
    return 'bajo';
  }

  /* ---------- Motor ---------- */
  function crear(canvas, zonaToque) {
    const CFG = window.LODE_ADN_CONFIG;
    if (!CFG) return null;
    let gl = null;
    try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
    if (!gl) return null;

    const reducido = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nivel = nivelDispositivo();
    const Nmax = CFG.particulas[nivel] || CFG.particulas.medio;
    let N = Nmax;
    let dprMax = Math.min(window.devicePixelRatio || 1, nivel === 'bajo' ? 1.5 : 2);

    let pF, pZ, pN, pQ, pS, pP;
    try {
      pF = compilar(gl, VS_FISICA, FS_NADA, ['vEst']);
      pZ = compilar(gl, VS_DIBUJO, FS_PROF);
      pN = compilar(gl, VS_DIBUJO, FS_ACUM);
      pQ = compilar(gl, VS_PANTALLA, FS_NORMAL);
      pS = compilar(gl, VS_DIBUJO, FS_SUAVE);
      pP = compilar(gl, VS_POLVO, FS_SUAVE);
    } catch (e) { console.warn('ADN:', e.message); return null; }

    // semilla fija: la hélice es siempre igual
    let sem = 1234567;
    const rnd = () => { sem = (sem * 1664525 + 1013904223) >>> 0; return sem / 4294967296; };
    const G = generar(Nmax, CFG.helice, rnd);
    const buf = (datos, uso) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, datos, uso || gl.STATIC_DRAW); return b; };
    const bPos = buf(G.pos), bNor = buf(G.nor), bExt = buf(G.ext);
    const bEst = [buf(new Float32Array(Nmax * 4), gl.DYNAMIC_COPY), buf(new Float32Array(Nmax * 4), gl.DYNAMIC_COPY)];
    const polvo = new Float32Array(CFG.polvo * 4); for (let i = 0; i < polvo.length; i++) polvo[i] = rnd();
    const bPolvo = buf(polvo);

    function vao(prog, est, conNor) {
      const v = gl.createVertexArray(); gl.bindVertexArray(v);
      const at = (nom, b, tam) => { const l = prog.A(nom); if (l < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, tam, gl.FLOAT, false, 0, 0); };
      at('aPos', bPos, 3); at('aExt', bExt, 4); at('aEst', est, 4); if (conNor) at('aNor', bNor, 3);
      gl.bindVertexArray(null); return v;
    }
    // [estado actual][programa]
    const vF = [vao(pF, bEst[0]), vao(pF, bEst[1])];
    const vN = [vao(pN, bEst[0], true), vao(pN, bEst[1], true)];
    const vZ = [vao(pZ, bEst[0], true), vao(pZ, bEst[1], true)];
    const vVacio = gl.createVertexArray();
    const vS = [vao(pS, bEst[0], true), vao(pS, bEst[1], true)];
    const vP = gl.createVertexArray(); gl.bindVertexArray(vP);
    { const l = pP.A('aSem'); gl.bindBuffer(gl.ARRAY_BUFFER, bPolvo); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0); }
    gl.bindVertexArray(null);
    const tfo = gl.createTransformFeedback();
    let cur = 0;

    // eje de la hélice → espacio de la cámara
    const E = CFG.encuadre, Y = norm(E.eje);
    let X = cruz(Y, [0, 0, 1]); if (Math.hypot(X[0], X[1], X[2]) < 1e-3) X = [1, 0, 0]; X = norm(X);
    const Z = cruz(X, Y);
    const mEje = new Float32Array([X[0], X[1], X[2], Y[0], Y[1], Y[2], Z[0], Z[1], Z[2]]);
    const zf = -E.centro[2];
    const col = {}; Object.keys(CFG.colores).forEach((k) => { col[k] = hexRGB(CFG.colores[k]); });
    const T = CFG.toque, w0 = 4 / (T.amortiguacion * T.tiempoRegreso), kRes = w0 * w0, cRes = 2 * T.amortiguacion * w0;

    let W = 1, Hc = 1, dpr = 1, proj = new Float32Array(16), foc = 1, tanY = 1, tanX = 1;
    // acumulación en coma flotante si se puede (más suave); si no, 8 bits con la suma escalada
    const flotante = !!gl.getExtension('EXT_color_buffer_float');
    const K = flotante ? 1 : 0.11;
    const rbProf = gl.createRenderbuffer(), tAcc = gl.createTexture(), tComp = gl.createTexture();
    const fbAcc = gl.createFramebuffer(), fbComp = gl.createFramebuffer();
    let fbW = 0, fbH = 0, escR = 1;
    function buferes(w, h) {
      if (w === fbW && h === fbH) return; fbW = w; fbH = h;
      gl.bindRenderbuffer(gl.RENDERBUFFER, rbProf); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      const tex = (t, fmt, tipo, intf) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, intf, w, h, 0, gl.RGBA, tipo, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
      tex(tAcc, null, flotante ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, flotante ? gl.RGBA16F : gl.RGBA8);
      tex(tComp, null, gl.UNSIGNED_BYTE, gl.RGBA8);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbAcc);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tAcc, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbProf);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbComp);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tComp, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbProf);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function medir() {
      dpr = dprMax;
      W = canvas.clientWidth || window.innerWidth; Hc = canvas.clientHeight || window.innerHeight;
      const w = Math.round(W * dpr), h = Math.round(Hc * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      escR = Math.min(1, CFG.resolucion || 0.7);
      buferes(Math.max(1, Math.round(w * escR)), Math.max(1, Math.round(h * escR)));
      const f = 1 / Math.tan(E.campoVision * Math.PI / 360), asp = W / Hc, cerca = 0.1, lejos = 100;
      proj = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (lejos + cerca) / (cerca - lejos), -1, 0, 0, 2 * lejos * cerca / (cerca - lejos), 0]);
      foc = Hc / 2 * f; tanY = 1 / f; tanX = tanY * asp;
    }
    medir();
    const alRedimensionar = () => medir();
    window.addEventListener('resize', alRedimensionar);

    function comunes(pr) {
      gl.uniformMatrix3fv(pr.U.uEje, false, mEje); gl.uniform3fv(pr.U.uCen, E.centro); gl.uniform1f(pr.U.uRot, rot);
      gl.uniformMatrix4fv(pr.U.uProj, false, proj); gl.uniform2f(pr.U.uVP, W, Hc);
    }

    /* ---------- Toque (varios dedos; no bloquea el gesto de deslizar) ---------- */
    const dedos = new Map(); let ultimoToque = -1e9;
    const tU = new Float32Array(15);
    function aCoord(e) {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / (r.width || 1) * W, (e.clientY - r.top) / (r.height || 1) * Hc];
    }
    const abajo = (e) => { if (dedos.size < T.maxDedos || dedos.has(e.pointerId)) dedos.set(e.pointerId, aCoord(e)); ultimoToque = performance.now(); };
    const mover = (e) => { if (dedos.has(e.pointerId)) { dedos.set(e.pointerId, aCoord(e)); ultimoToque = performance.now(); } };
    const arriba = (e) => { dedos.delete(e.pointerId); ultimoToque = performance.now(); };
    const zona = zonaToque || canvas;
    if (!reducido) {
      zona.addEventListener('pointerdown', abajo, { passive: true });
      zona.addEventListener('pointermove', mover, { passive: true });
      zona.addEventListener('pointerup', arriba, { passive: true });
      zona.addEventListener('pointercancel', arriba, { passive: true });
    }

    /* ---------- Bucle ---------- */
    let rot = 0, prev = 0, raf = 0, vivo = true, t0 = performance.now();
    let medidas = [], ajustes = 0, calentando = 1.2;
    function fisica(dt) {
      let i = 0;
      dedos.forEach((p) => { if (i < 5) { tU[i * 3] = p[0]; tU[i * 3 + 1] = p[1]; tU[i * 3 + 2] = 1; i++; } });
      for (; i < 5; i++) tU[i * 3 + 2] = 0;
      gl.useProgram(pF.p); comunes(pF);
      gl.uniform3fv(pF.U.uT, tU); gl.uniform1f(pF.U.uDt, dt); gl.uniform1f(pF.U.uR, T.radio); gl.uniform1f(pF.U.uF, T.fuerza);
      gl.uniform1f(pF.U.uK, kRes); gl.uniform1f(pF.U.uC, cRes); gl.uniform1f(pF.U.uArr, T.friccionSuelta);
      gl.bindVertexArray(vF[cur]);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tfo);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, bEst[1 - cur]);
      gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, N); gl.endTransformFeedback();
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.disable(gl.RASTERIZER_DISCARD);
      cur = 1 - cur;
    }
    function dibujar(pr, vaos, pase, emp) {
      gl.useProgram(pr.p); comunes(pr);
      const U = pr.U;
      gl.uniform1f(U.uPase, pase); gl.uniform1f(U.uFoc, foc); gl.uniform1f(U.uZf, zf); gl.uniform1f(U.uApert, CFG.enfoque.apertura);
      gl.uniform1f(U.uTam, CFG.enfoque.tamano); gl.uniform1f(U.uEsc, Math.sqrt(CFG.particulas.alto / N)); gl.uniform1f(U.uDpr, dpr * escR);
      gl.uniform1f(U.uMaxPx, CFG.enfoque.maxPx); gl.uniform1f(U.uKd, 4.5); gl.uniform1f(U.uEmp, emp || 0); if (U.uK) gl.uniform1f(U.uK, K); gl.uniform1f(U.uBanda, CFG.enfoque.zonaNitida);
      gl.uniform3fv(U.uSombra, col.sombra); gl.uniform3fv(U.uBase, col.base); gl.uniform3fv(U.uBrillo, col.brillo);
      gl.uniform3fv(U.uLejano, col.lejano); gl.uniform3fv(U.uSuelta, col.suelta);
      gl.bindVertexArray(vaos[cur]); gl.drawArrays(gl.POINTS, 0, N);
    }
    function cuadro(ahora) {
      if (!vivo) return;
      raf = requestAnimationFrame(cuadro);
      const dt = prev ? Math.min(1 / 30, (ahora - prev) / 1000) : 1 / 60;
      const dtReal = prev ? (ahora - prev) / 1000 : 0;
      prev = ahora;
      rot += Math.min(0.1, dtReal || 1 / 60) * (reducido ? CFG.velocidadGiroReducido : CFG.velocidadGiro);
      // ajuste automático: si no se sostienen los fps, menos partículas y menor resolución
      if (calentando > 0) calentando -= dtReal;
      else if (ajustes < 3 && dtReal > 0 && dtReal < 0.5 && !window.LODE_ADN_SIN_AJUSTE) {
        medidas.push(dtReal);
        if (medidas.length >= 90) {
          const prom = medidas.reduce((a, b) => a + b, 0) / medidas.length; medidas = [];
          if (1 / prom < CFG.fpsObjetivo) {
            ajustes++;
            N = Math.max(CFG.particulas.minimo, Math.round(N * 0.68));
            if (ajustes >= 2) { dprMax = Math.max(1, dprMax * 0.8); medir(); }
          } else ajustes = 3;
        }
      }
      if (!reducido && (dedos.size || ahora - ultimoToque < 4000)) fisica(dt);

      gl.viewport(0, 0, fbW, fbH);
      // 1) profundidad de la cara visible (un poco hacia atrás para que la cara de enfrente se mezcle entera)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbAcc);
      gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.colorMask(false, false, false, false);
      dibujar(pZ, vZ, 0, 0.13);
      // 2) suma ponderada (gaussiana) de las partículas de esa cara
      gl.colorMask(true, true, true, true); gl.depthMask(false); gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      dibujar(pN, vN, 0, 0);
      // 3) normalizar: superficie lisa con bordes suaves
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbComp);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.useProgram(pQ.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tAcc);
      gl.uniform1i(pQ.U.uAcc, 0); gl.uniform1f(pQ.U.uK, K);
      gl.bindVertexArray(vVacio); gl.drawArrays(gl.TRIANGLES, 0, 3);
      // 4) polvo y partículas desenfocadas: discos suaves, detrás de la superficie se ocultan
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pP.p);
      gl.uniform1f(pP.U.uT, (ahora - t0) / 1000); gl.uniform1f(pP.U.uFoc, foc); gl.uniform1f(pP.U.uZf, zf); gl.uniform1f(pP.U.uApert, CFG.enfoque.apertura);
      gl.uniform1f(pP.U.uDpr, dpr * escR); gl.uniform1f(pP.U.uBanda, CFG.enfoque.zonaNitida); gl.uniform1f(pP.U.uTanX, tanX); gl.uniform1f(pP.U.uTanY, tanY);
      gl.uniformMatrix4fv(pP.U.uProj, false, proj); gl.uniform3fv(pP.U.uPolvo, col.polvo);
      gl.bindVertexArray(vP); gl.drawArrays(gl.POINTS, 0, CFG.polvo);
      dibujar(pS, vS, 1);
      gl.bindVertexArray(null);
      // 5) a la pantalla
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbComp); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, fbW, fbH, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function pausar() { if (raf) cancelAnimationFrame(raf); raf = 0; prev = 0; }
    function reanudar() { if (vivo && !raf && !document.hidden) raf = requestAnimationFrame(cuadro); }
    const alVisibilidad = () => { if (document.hidden) pausar(); else reanudar(); };
    document.addEventListener('visibilitychange', alVisibilidad);
    reanudar();

    return {
      particulas: () => N,
      destruir() {
        if (!vivo) return; vivo = false; pausar();
        document.removeEventListener('visibilitychange', alVisibilidad);
        window.removeEventListener('resize', alRedimensionar);
        zona.removeEventListener('pointerdown', abajo); zona.removeEventListener('pointermove', mover);
        zona.removeEventListener('pointerup', arriba); zona.removeEventListener('pointercancel', arriba);
        [bPos, bNor, bExt, bEst[0], bEst[1], bPolvo].forEach((b) => gl.deleteBuffer(b));
        [...vF, ...vN, ...vZ, ...vS, vP, vVacio].forEach((v) => gl.deleteVertexArray(v));
        gl.deleteFramebuffer(fbAcc); gl.deleteFramebuffer(fbComp); gl.deleteTexture(tAcc); gl.deleteTexture(tComp); gl.deleteRenderbuffer(rbProf);
        gl.deleteTransformFeedback(tfo);
        [pF, pZ, pN, pQ, pS, pP].forEach((p) => gl.deleteProgram(p.p));
        const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
        canvas.width = canvas.height = 1;
      }
    };
  }

  window.LODE_ADN = { crear };
})();
