/* LODE · Mapa corporal 3D (v266-267). Visor propio y ligero (WebGL 1, sin librerías): dibuja el mismo cuerpo 3D dos veces
   —de frente y de espalda— con luz de estudio, enciende cada grupo muscular con el color del usuario y deja que esa luz
   salga al aire (halo). Lo que no se trabajó se queda en gris: la luz de un músculo no pasa a los de al lado (v267). Solo lo usan el mapa de Gráficas y el del perfil público.
   Los cuerpos (assets/3d/mapa_*.bin) se hornean con 3d/mapa/ (ver LEEME.md). */
(() => {
  'use strict';
  const PARTIDA = {}; // cuerpos ya descargados, por dirección
  const N_ZONAS = 32;

  /* ---------- lectura del archivo: cabecera JSON + malla comprimida a bytes + 3 imágenes ---------- */
  async function leer(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('mapa3d ' + r.status);
    const buf = await r.arrayBuffer(), dv = new DataView(buf), u8 = new Uint8Array(buf);
    if (dv.getUint32(0, true) !== 0x4d33444c) throw new Error('mapa3d: archivo no válido');
    const largo = dv.getUint32(4, true), C = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + largo)));
    let p = 8 + largo;
    const trozo = (n) => { const t = u8.subarray(p, p + n); p += n; return t; };
    // enteros de 7 bits con continuación, en diferencias con signo (zigzag)
    const lector = (t) => { let i = 0; return () => { let v = 0, s = 0, b; do { b = t[i++]; v |= (b & 127) << s; s += 7; } while (b & 128); return v; }; };
    const zz = (v) => (v >>> 1) ^ -(v & 1);
    const { nv, nt } = C;
    const pos = new Float32Array(nv * 3), uv = new Uint16Array(nv * 2), idx = new Uint16Array(nt * 3);
    let l = lector(trozo(C.lp));
    for (let k = 0; k < 3; k++) for (let i = 0, a = 0; i < nv; i++) { a += zz(l()); pos[i * 3 + k] = C.min[k] + a * C.esc; }
    l = lector(trozo(C.lu));
    for (let k = 0; k < 2; k++) for (let i = 0, a = 0; i < nv; i++) { a += zz(l()); uv[i * 2 + k] = Math.min(65535, Math.round(a * 65535 / 4095)); }
    l = lector(trozo(C.li));
    for (let i = 0, alto = 0; i < idx.length; i++) { const d = l(); idx[i] = alto - d; if (d === 0) alto++; }
    const brazo = trozo(nv).slice(), zonaV = trozo(nv).slice();
    const img = (n, tipo) => new Promise((ok, ko) => {
      const u = URL.createObjectURL(new Blob([trozo(n)], { type: tipo })), i = new Image();
      i.onload = () => { const fin = () => { URL.revokeObjectURL(u); ok(i); }; if (i.decode) i.decode().then(fin, fin); else fin(); }; /* v273: la imagen se abre en segundo plano, no al subirla a la gráfica */ i.onerror = () => { URL.revokeObjectURL(u); ko(new Error('mapa3d: imagen')); }; i.src = u;
    });
    const [tN, tD, tZ] = await Promise.all([img(C.t[0], 'image/webp'), img(C.t[1], 'image/webp'), img(C.t[2], 'image/png')]);
    // normales por vértice (solo para saber qué vértices son vecinos de verdad)
    const nor = new Float32Array(nv * 3), area = new Float32Array(nv);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, s = Math.hypot(x, y, z) / 6;
      for (const q of [a, b, c]) { nor[q] += x; nor[q + 1] += y; nor[q + 2] += z; area[q / 3] += s; }
    }
    for (let i = 0; i < nv; i++) { const k = i * 3, m = Math.hypot(nor[k], nor[k + 1], nor[k + 2]) || 1; nor[k] /= m; nor[k + 1] /= m; nor[k + 2] /= m; }
    // vecinos de cada vértice (a unos 2 cm, misma cara del cuerpo): con ellos el borde de lo encendido se apaga suave también donde el desplegado tiene costuras
    const RV = .024, cel = new Map(), llave = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, ini = new Uint32Array(nv + 1); let vec = new Uint16Array(nv * 20), n = 0;
    for (let i = 0; i < nv; i++) { const q = llave(Math.floor(pos[i * 3] / RV), Math.floor(pos[i * 3 + 1] / RV), Math.floor(pos[i * 3 + 2] / RV)); const t = cel.get(q); if (t) t.push(i); else cel.set(q, [i]); }
    for (let i = 0; i < nv; i++) {
      const k = i * 3, X = Math.floor(pos[k] / RV), Y = Math.floor(pos[k + 1] / RV), Z = Math.floor(pos[k + 2] / RV);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
        const t = cel.get(llave(X + a, Y + b, Z + c)); if (!t) continue;
        for (const j of t) { const m = j * 3, dx = pos[m] - pos[k], dy = pos[m + 1] - pos[k + 1], dz = pos[m + 2] - pos[k + 2]; if (dx * dx + dy * dy + dz * dz < RV * RV && nor[m] * nor[k] + nor[m + 1] * nor[k + 1] + nor[m + 2] * nor[k + 2] > .2) { if (n === vec.length) { const g = new Uint16Array(n * 2); g.set(vec); vec = g; } vec[n++] = j; } }
      }
      ini[i + 1] = n;
    }
    return { C, nv, nt, pos, uv, idx, brazo, zonaV, vec, ini, area, tN, tD, tZ };
  }
  const cargar = (url) => PARTIDA[url] || (PARTIDA[url] = leer(url).catch((e) => { delete PARTIDA[url]; throw e; }));

  /* ---------- programas ---------- */
  // Movimiento del cuerpo: respiración, brazos que acompañan y cabeza que se ladea (coordenadas del cuerpo: y de −1 a 1, z hacia delante)
  const MOV = `
attribute vec3 aP;attribute vec2 aU;attribute float aB;
uniform mat4 uM;uniform vec4 uA;uniform vec4 uK;varying vec2 vU;
vec3 mover(vec3 p){
  float r=uA.x;vec3 q=p;
  vec3 c=(p-vec3(0.,uK.x,.02))/vec3(.30,.20,.30);float g=exp(-dot(c,c))*(1.-aB);
  q+=vec3(p.x*.022,.006,p.z>0.?.016:.006)*g*r;                           // el pecho se llena
  q.y+=.0065*r*smoothstep(uK.x-.25,uK.x+.12,p.y);                        // hombros, brazos y cabeza suben un poco
  c=(p-vec3(0.,uK.x-.33,.05))/vec3(.2,.13,.25);q.z-=.007*(1.-r)*exp(-dot(c,c))*step(0.,p.z)*(1.-aB);
  float s=sign(p.x),a=(uA.y*.5+.5*uA.y*s*uA.w+.012*r)*aB*s;               // brazos
  vec2 h=q.xy-vec2(s*uK.z,uK.y);float ca=cos(a),sa=sin(a);q.xy=vec2(s*uK.z,uK.y)+vec2(ca*h.x-sa*h.y,sa*h.x+ca*h.y);
  float m=smoothstep(uK.w-.05,uK.w+.09,p.y);a=uA.z*m;h=q.xy-vec2(0.,uK.w-.02);ca=cos(a);sa=sin(a);
  q.xy=vec2(0.,uK.w-.02)+vec2(ca*h.x-sa*h.y,sa*h.x+ca*h.y);               // cabeza
  return q;
}`;
  const VS = MOV + `
attribute vec2 aL;varying float vL;varying vec3 vP;uniform float uMez;
void main(){vU=aU;vL=mix(aL.x,aL.y,uMez);vec3 q=mover(aP);vP=q;gl_Position=uM*vec4(q,1.);}`;
  const FS = `precision highp float;
varying vec2 vU;varying float vL;varying vec3 vP;
uniform sampler2D tN,tD,tW;uniform vec3 uC,uCc;uniform vec2 uG;uniform vec3 uOjo;uniform float uT,uAp,uTe;
void main(){
  vec3 n=texture2D(tN,vU).xyz*2.-1.,t=texture2D(tD,vU).rgb;vec4 w=texture2D(tW,vU);
  n=normalize(n);vec3 v=normalize(uOjo-vP);
  // todo se ilumina con las luces fijas del estudio: se pasa la normal y la mirada al espacio de la sala
  n=vec3(uG.x*n.x+uG.y*n.z,n.y,-uG.y*n.x+uG.x*n.z);v=vec3(uG.x*v.x+uG.y*v.z,v.y,-uG.y*v.x+uG.x*v.z);
  float ao=t.g,som=t.b,tela=w.b;
  float tr=t.r*2.;tr=mix(tr,tr*tr,.35);
  float alb=mix(.34*tr,.0100*(.25+.75*tr),tela);
  float nv=max(dot(n,v),0.),fr=pow(1.-nv,3.);
  vec3 L1=normalize(vec3(.34,.86,.52)),L2=normalize(vec3(-.70,.30,.70)),L3=normalize(vec3(.96,.22,-.42)),L4=normalize(vec3(-.96,.28,-.42));
  float d1=max(dot(n,L1),0.)*mix(1.,som,.9),d2=max(dot(n,L2),0.),d3=max(dot(n,L3),0.),d4=max(dot(n,L4),0.);d3*=d3;d4*=d4;
  float o2=ao*ao,baja=mix(.62,1.,smoothstep(-.85,.25,vP.y));
  float dif=(1.02*d1*mix(ao,1.,.35)+.20*d2*o2)*baja+2.3*(d3+d4)*mix(o2,1.,.2)+(.030+.03*n.y)*o2;
  vec3 h=normalize(L1+v);float nh=max(dot(n,h),0.);
  float br=.10*pow(nh,14.)*mix(1.,som,.9)*tr+.06*pow(nh,60.)*som;
  h=normalize(L3+v);br+=.70*pow(max(dot(n,h),0.),12.);h=normalize(L4+v);br+=.70*pow(max(dot(n,h),0.),12.);
  br=(br+fr*.55*(d3+d4+.05))*o2*mix(1.,.045,tela);
  vec3 c=vec3(.965,.985,1.)*(alb*dif+br*.55+tela*.020*pow(1.-nv,2.2)*ao*(.4+.6*tr))*mix(uAp,1.,.75*tela);
  c*=mix(1.,.34+.92*smoothstep(.05,.95,dif)*mix(1.,tr,.5),(1.-uAp)*1.35*(1.-tela)); // con músculos encendidos el cuerpo pasa a grafito: sombras más hondas
  // músculo trabajado: recibe su propia luz de color. El volumen sigue siendo el del cuerpo (luz, sombra y surcos), pero el gris
  // de debajo casi desaparece: así se distingue de un vistazo de los que no se trabajaron, también con colores claros
  float e=w.r,cen=w.g,lat=1.+.05*sin(uT*1.5+vP.y*3.);
  float si=smoothstep(.03,.40,e)*smoothstep(.36,.92,vL),masa=.66*smoothstep(0.,.20,cen)+.34*smoothstep(.10,.95,cen); // si: trabajado o no · masa: llega casi hasta el borde y ahí se corta en el surco
  float en=si*(.48+.60*e)*masa*lat*mix(1.,uTe,tela);
  float canto=pow(1.-nv,1.3),cima=pow(max(dot(n,vec3(.10,.72,.69)),0.),5.)*mix(1.,som,.6);
  float gel=(.022+.085*min(dif,1.4)*tr+.80*canto+.44*cima*(.30+.70*cen))*(.15+.85*ao)*(.10+.90*tr)*mix(.62,1.,w.a);
  vec3 tono=uC/max(uC.r,max(uC.g,uC.b)); // la luz del estudio, sobre ese músculo, también se vuelve de su color: así no se mezcla con el gris
  c*=mix(vec3(1.),tono*(.56+.58*smoothstep(.10,.90,dif)),.92*masa*si*(1.-tela))*(1.-.26*(1.-smoothstep(0.,.16,cen))*si*(1.-tela));
  c+=uC*en*gel+mix(uC,uCc,.25)*br*.40*en+mix(uC,uCc,.45)*cima*cen*(.4+.6*tr)*.20*en; // y un destello más claro en lo alto del músculo
  c=c/(1.+c*.30);
  gl_FragColor=vec4(sqrt(max(c,0.)),1.);
}`;
  // lo que brilla (para el halo) y el número de músculo (para tocar)
  const VS2 = MOV + 'varying float vA;void main(){vU=aU;vec3 q=mover(aP);vA=q.y;gl_Position=uM*vec4(q,1.);}';
  const FB = 'precision mediump float;varying vec2 vU;varying float vA;uniform sampler2D tW,tD;uniform float uT;void main(){vec4 w=texture2D(tW,vU);float g=texture2D(tD,vU).g;float e=w.r*(.55+.45*w.g)*(.5+.5*g)*(1.+.05*sin(uT*1.5+vA*3.));gl_FragColor=vec4(e,e,e,1.);}';
  const FI = 'precision mediump float;varying vec2 vU;uniform sampler2D tZ;void main(){gl_FragColor=vec4(texture2D(tZ,vU).r,0.,0.,1.);}';
  const VQ = 'attribute vec2 aP;varying vec2 vU;void main(){vU=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}';
  // pinta la intensidad de cada músculo sobre el desplegado del cuerpo, con bordes suaves (el mapa de zonas son números enteros)
  const FW = `precision highp float;varying vec2 vU;uniform sampler2D tZ,tP;uniform float uR;
vec4 l(vec2 p){vec3 z=texture2D(tZ,p).rgb;float k=floor(z.r*255./8.+.5),v=floor(z.g*255.+.5),o=floor(v/32.);vec4 q=texture2D(tP,vec2((k+.5)/32.,.5));return vec4(q.r,q.r*(v-o*32.)/31.,z.b,q.r*o/6.);}
vec4 b(vec2 q){vec2 p=q*uR-.5,f=fract(p),o=(floor(p)+.5)/uR;float u=1./uR;return mix(mix(l(o),l(o+vec2(u,0.)),f.x),mix(l(o+vec2(0.,u)),l(o+vec2(u,u)),f.x),f.y);}
void main(){float d=1.9/uR;vec4 c=b(vU)*.28;c+=(b(vU+vec2(d,0.))+b(vU-vec2(d,0.))+b(vU+vec2(0.,d))+b(vU-vec2(0.,d)))*.12;c+=(b(vU+vec2(d,d))+b(vU-vec2(d,d))+b(vU+vec2(-d,d))+b(vU+vec2(d,-d)))*.06;
float s=c.r>.001?1./c.r:0.;gl_FragColor=vec4(c.r,c.g*s,c.b,c.a*s);}`;
  const FD = 'precision mediump float;varying vec2 vU;uniform sampler2D tX;uniform vec2 uD;void main(){vec4 c=texture2D(tX,vU)*.2042;c+=(texture2D(tX,vU+uD*1.407)+texture2D(tX,vU-uD*1.407))*.3040;c+=(texture2D(tX,vU+uD*3.294)+texture2D(tX,vU-uD*3.294))*.0939;gl_FragColor=c;}';
  // el alfa no baja del canal más alto: si no, al mezclar con la página el color se recorta y cambia de tono (rosa → morado, amarillo → verde)
  const FH = 'precision mediump float;varying vec2 vU;uniform sampler2D tX,tY;uniform vec3 uC;uniform float uF;void main(){float a=texture2D(tX,vU).r,b=texture2D(tY,vU).r;vec2 k=smoothstep(vec2(0.),vec2(.07,.05),vU)*smoothstep(vec2(0.),vec2(.07,.05),1.-vU);vec3 c=uC*(a*.38+b*1.05)*uF*k.x*k.y;c=c/(1.+c*.35);float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c,m);}';

  const lin = (v) => Math.pow(v / 255, 2.2);
  /* color del usuario: si es muy oscuro se aclara para que la luz se vea */
  function colores(rgb) {
    let [r, g, b] = rgb.map((v) => Math.max(0, Math.min(255, v)));
    const m = Math.max(r, g, b);
    if (m < 150) { const k = 150 / Math.max(m, 1); if (m < 12) r = g = b = 150; else { r *= k; g *= k; b *= k; } }
    const c = [lin(r), lin(g), lin(b)], cl = c.map((v) => v + (1 - v) * .55);
    const y = .21 * c[0] + .72 * c[1] + .07 * c[2], f = Math.min(1.9, Math.max(1, .30 / Math.max(y, .06))); // azules y rojos profundos: un poco más de luz
    // con blanco, gris o un color muy apagado, el resto del cuerpo se oscurece para que lo encendido se distinga
    const gris = Math.max(0, 1 - (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b, 1) / .35);
    const mas = 1 + (.6 + .7 * (1 - Math.min(1, y))) * gris + .2 * (1 - gris) * Math.min(1, Math.max(0, (y - .42) / .3)); // blanco y amarillo: más luz, porque se confunden con el cuerpo
    return { piel: .28 - .10 * gris, c: c.map((v) => v * f * mas), cl, h: [r, g, b].map((v) => Math.pow(v / Math.max(r, g, b), 1.9) * Math.max(r, g, b) / 255) };
  }

  /* ---------- visor ----------
     op: { pesos: Float32Array (0–1 por músculo, índice = número de zona), color: [r,g,b] 0–255, alPerder } */
  function crear(cv, M, op) {
    const gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: !!op.captura, powerPreference: 'low-power' });
    if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('mapa3d: ' + gl.getShaderInfoLog(o)); return o; };
    const prog = (v, f) => {
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
      ['aP', 'aU', 'aB', 'aL'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('mapa3d: ' + gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    };
    let P;
    try { P = { cuerpo: prog(VS, FS), brillo: prog(VS2, FB), id: prog(VS2, FI), pesos: prog(VQ, FW), dif: prog(VQ, FD), halo: prog(VQ, FH) }; }
    catch (e) { console.warn(e.message); return null; }
    const bufer = (t, d, uso) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, uso || gl.STATIC_DRAW); return b; };
    const bP = bufer(gl.ARRAY_BUFFER, M.pos), bU = bufer(gl.ARRAY_BUFFER, M.uv), bB = bufer(gl.ARRAY_BUFFER, M.brazo), bI = bufer(gl.ELEMENT_ARRAY_BUFFER, M.idx);
    const orilla = new Uint8Array(M.nv * 2), bL = bufer(gl.ARRAY_BUFFER, orilla, gl.DYNAMIC_DRAW), bQ = bufer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    const tex = (img, f, w, h) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, gl.CLAMP_TO_EDGE);
      if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f === 'n' ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f === 'n' ? gl.NEAREST : f === 'm' ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (f === 'm' && img) gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    };
    const lienzo = (w, h, z, f) => {
      const t = tex(null, f || 'l', w, h), b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (z) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
      return { t, b, w, h };
    };
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    const tN = tex(M.tN, 'm'), tD = tex(M.tD, 'm'), tZ = tex(M.tZ, 'n'), tP = tex(null, 'n', N_ZONAS, 1), R = M.tZ.naturalWidth;
    if (an) for (const t of [tN, tD]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    const fW = lienzo(1024, 1024, false, 'm');
    let fB, fB1, fC, fC1, fI;
    let col = colores(op.color), colA = null, colB = null, mezC = 1; // al elegir otro color se pasa de uno a otro con suavidad

    /* pesos en pantalla (se acercan con suavidad a los que tocan) y borde suave de lo encendido, por vértice */
    const actual = new Float32Array(N_ZONAS), meta = new Float32Array(N_ZONAS), pal = new Uint8Array(N_ZONAS * 4);
    let hayLuz = false;
    let sel = 0, mez = 1, moviendoPesos = true, tEnc = 0, tapa = .055; // tapa: cuánta luz deja ver la ropa (algo más si se tocó un músculo)
    function bordes(canal) { // canal 0 (de dónde viene) o 1 (a dónde va) de aL
      // cuánto de lo que hay alrededor está igual de encendido: 1 dentro del músculo, la mitad en su borde (tres pasadas = borde de unos 4 cm)
      const { vec, ini, area, zonaV, nv: N } = M; let A = new Float32Array(N), B = new Float32Array(N);
      for (let v = 0; v < 3; v++) {
        for (let i = 0; i < N; i++) {
          const w = meta[zonaV[i]]; let t = 0, u = 0;
          for (let q = ini[i]; q < ini[i + 1]; q++) { const j = vec[q], a = area[j]; u += a; if (v) t += a * A[j]; else { const m = meta[zonaV[j]]; t += a * (w > 0 ? Math.min(1, m / w) : m > 0 ? 1 : 0); } }
          B[i] = t / (u || 1);
        }
        [A, B] = [B, A];
      }
      for (let i = 0; i < N; i++) orilla[i * 2 + canal] = 255 * A[i];
      gl.bindBuffer(gl.ARRAY_BUFFER, bL); gl.bufferSubData(gl.ARRAY_BUFFER, 0, orilla);
    }
    function fijar(k) {
      sel = k; hayLuz = op.pesos.some((v) => v > 0);
      for (let i = 1; i < N_ZONAS; i++) { const p = op.pesos[i] || 0; meta[i] = k ? (i === k ? 1 : p * .3) : p; }
      for (let i = 0; i < orilla.length; i += 2) orilla[i] += (orilla[i + 1] - orilla[i]) * mez;
      bordes(1); mez = 0; moviendoPesos = true;
    }
    const atributos = (soloQ) => {
      if (soloQ) { gl.bindBuffer(gl.ARRAY_BUFFER, bQ); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i); return; }
      const a = (i, b, n, t, nm) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, nm, 0, 0); };
      a(0, bP, 3, gl.FLOAT, false); a(1, bU, 2, gl.UNSIGNED_SHORT, true); a(2, bB, 1, gl.UNSIGNED_BYTE, true); a(3, bL, 2, gl.UNSIGNED_BYTE, true);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI);
    };
    const poner = (u, i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, i); };
    function pintarPesos(dt) {
      let q = 0;
      for (let i = 1; i < N_ZONAS; i++) { const d = meta[i] - actual[i]; actual[i] += d * Math.min(1, dt * 5); q = Math.max(q, Math.abs(d)); pal[i * 4] = Math.round(actual[i] * 255); }
      if (q < .004) { actual.set(meta); moviendoPesos = false; }
      gl.bindTexture(gl.TEXTURE_2D, tP); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N_ZONAS, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pal);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fW.b); gl.viewport(0, 0, fW.w, fW.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.useProgram(P.pesos.p); atributos(true); poner(P.pesos.u.tZ, 0, tZ); poner(P.pesos.u.tP, 1, tP); gl.uniform1f(P.pesos.u.uR, R);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindTexture(gl.TEXTURE_2D, fW.t); gl.generateMipmap(gl.TEXTURE_2D);
    }

    /* ---------- cámara: cada figura en su mitad del lienzo ---------- */
    const FOV = 15 * Math.PI / 180, ALTO = 2.02, DIST = ALTO / 2 / Math.tan(FOV / 2);
    function matriz(ang, asp) { // proyección · vista · giro
      const f = 1 / Math.tan(FOV / 2), c = Math.cos(ang), s = Math.sin(ang), n = DIST - 1.2, l = DIST + 1.2, A = (l + n) / (n - l), B = 2 * l * n / (n - l), X = f / asp, y0 = M.C.cy || 0;
      return new Float32Array([X * c, 0, A * -s, s, 0, f, 0, 0, X * s, 0, A * c, -c, 0, -f * y0, B - A * DIST, DIST]);
    }
    const figs = [0, 1].map((i) => ({ base: i ? Math.PI : 0, fase: i ? .3 : 0, per: 4.6, roll: 0, vr: 0, m: null, ang: 0, r: 0, bz: 0 }));
    const K = [M.C.k.pecho, M.C.k.hombroY, M.C.k.hombroX, M.C.k.cuello];
    function uniformes(p, f) { gl.uniformMatrix4fv(p.u.uM, false, f.m); gl.uniform4f(p.u.uA, f.r, f.bz, f.roll, f.asim || 0); gl.uniform4f(p.u.uK, K[0], K[1], K[2], K[3]); }
    function figuras(p, w, h, cada) {
      figs.forEach((f, i) => { gl.viewport(i ? w - Math.floor(w / 2) : 0, 0, Math.floor(w / 2), h); uniformes(p, f); if (cada) cada(f); gl.drawElements(gl.TRIANGLES, M.idx.length, gl.UNSIGNED_SHORT, 0); });
    }
    function medidas() {
      const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1) * (op.escala || 1); let w = Math.round((r.width || 360) * d), h = Math.round((r.height || 382) * d);
      const tope = Math.sqrt(2.2e6 / (w * h)); if (tope < 1) { w = Math.round(w * tope); h = Math.round(h * tope); }
      if (cv.width === w && cv.height === h && fB) return;
      cv.width = w; cv.height = h;
      for (const f of [fB, fB1, fC, fC1, fI]) if (f) { gl.deleteFramebuffer(f.b); gl.deleteTexture(f.t); }
      const bw = 256, bh = Math.round(256 * h / w);
      fB = lienzo(bw, bh, true); fB1 = lienzo(bw, bh); fC = lienzo(bw >> 1, bh >> 1); fC1 = lienzo(bw >> 1, bh >> 1); fI = lienzo(Math.max(64, w >> 1), Math.max(64, h >> 1), true, 'n');
    }
    const difuminar = (de, a, b, r) => { // de → a (horizontal) → b (vertical)
      gl.useProgram(P.dif.p); atributos(true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.b); gl.viewport(0, 0, a.w, a.h); poner(P.dif.u.tX, 0, de.t); gl.uniform2f(P.dif.u.uD, r / a.w, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.b); gl.viewport(0, 0, b.w, b.h); poner(P.dif.u.tX, 0, a.t); gl.uniform2f(P.dif.u.uD, 0, r / b.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    /* ---------- vida: respira, los brazos acompañan y la cabeza se ladea cada 5 segundos ---------- */
    const quieto = !!op.quieto || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const azar = (a, b) => a + Math.random() * (b - a);
    const respiro = (u) => u < .4 ? .5 - .5 * Math.cos(u / .4 * Math.PI) : u < .47 ? 1 : Math.pow(.5 + .5 * Math.cos((u - .47) / .53 * Math.PI), 1.25);
    let giro = 0, vGiro = 0, tocado = -9, arrastra = false, lado = 1, prox = 2.5, fin = -1, ladeo = 0;
    // la primera vez que se ve, los cuerpos giran un poco a cada lado: así se nota que son 3D y que se pueden mover
    const saludo = (t) => { const s = (t - .9) / 3.8; return op.saludo && tocado < 0 && s > 0 && s < 1 ? .62 * Math.sin(2 * Math.PI * s) * Math.pow(Math.sin(Math.PI * s), .8) : 0; };
    function mover(t, dt) {
      if (!quieto && t >= prox) { ladeo = lado * azar(.07, .10); lado = -lado; fin = t + azar(1.6, 2.1); prox = t + 5; }
      if (t >= fin) ladeo = 0;
      if (!arrastra) {
        giro += vGiro * dt; vGiro *= Math.exp(-3.2 * dt);
        if (t - tocado > 2.6) { // vuelve solo a la posición de frente / espalda por el camino más corto
          const m = Math.round(giro / (2 * Math.PI)) * 2 * Math.PI; giro += (m - giro) * (1 - Math.exp(-2.6 * dt));
        }
      }
      figs.forEach((f, i) => {
        const obj = i ? -ladeo : ladeo; f.vr += ((obj - f.roll) * 11 - f.vr * 6.2) * dt; f.roll += f.vr * dt;
        if (!quieto) { f.fase += dt / f.per; if (f.fase >= 1) { f.fase -= 1; f.per = azar(4.2, 4.9); } }
        f.r = quieto ? 0 : respiro(f.fase); f.bz = quieto ? 0 : .010 * Math.sin(t * .62 + i); f.asim = quieto ? 0 : Math.sin(t * .37 + i * 2);
        f.ang = f.base + giro + (quieto ? 0 : .075 * Math.sin(t * .42) * Math.min(1, t / 2) + saludo(t)); f.m = matriz(f.ang, cv.width / 2 / cv.height);
      });
    }

    let raf = 0, vivo = true, visible = true, t0 = 0, prev = 0, tAnim = 0, reposo = 0;
    function cuadro(dt) {
      if (moviendoPesos) pintarPesos(dt);
      if (mezC < 1) {
        mezC = Math.min(1, mezC + dt * 4); const k = mezC * mezC * (3 - 2 * mezC), m = (a, b) => a.map((v, i) => v + (b[i] - v) * k);
        col = { piel: colA.piel + (colB.piel - colA.piel) * k, c: m(colA.c, colB.c), cl: m(colA.cl, colB.cl), h: m(colA.h, colB.h) };
      }
      mez = Math.min(1, mez + dt * 3); tEnc = Math.min(1, tEnc + dt / 1.1);
      const ap = 1 - (1 - col.piel) * (hayLuz ? tEnc : 0), T = quieto ? 0 : tAnim;
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
      // 1) lo que brilla, en pequeño, y su halo
      gl.bindFramebuffer(gl.FRAMEBUFFER, fB.b); gl.viewport(0, 0, fB.w, fB.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(P.brillo.p); atributos(); poner(P.brillo.u.tW, 0, fW.t); poner(P.brillo.u.tD, 1, tD); gl.uniform1f(P.brillo.u.uT, T); figuras(P.brillo, fB.w, fB.h);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      difuminar(fB, fB1, fB, 1.3); difuminar(fB, fC1, fC, 1.4); difuminar(fC, fC1, fC, 2.6); difuminar(fC, fC1, fC, 4.2);
      // 2) los cuerpos
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      const p = P.cuerpo; gl.useProgram(p.p); atributos(); poner(p.u.tN, 0, tN); poner(p.u.tD, 1, tD); poner(p.u.tW, 2, fW.t);
      gl.uniform3fv(p.u.uC, col.c); gl.uniform3fv(p.u.uCc, col.cl); gl.uniform1f(p.u.uT, T); gl.uniform1f(p.u.uAp, ap); gl.uniform1f(p.u.uTe, (tapa += ((sel ? .12 : .055) - tapa) * Math.min(1, dt * 5))); gl.uniform1f(p.u.uMez, mez);
      figuras(p, cv.width, cv.height, (f) => { const c = Math.cos(f.ang), s = Math.sin(f.ang); gl.uniform2f(p.u.uG, c, s); gl.uniform3f(p.u.uOjo, -s * DIST, M.C.cy || 0, c * DIST); });
      if (op.sinHalo) return;
      // 3) el halo encima (suma luz)
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.viewport(0, 0, cv.width, cv.height);
      gl.useProgram(P.halo.p); atributos(true); poner(P.halo.u.tX, 0, fB.t); poner(P.halo.u.tY, 1, fC.t); gl.uniform3fv(P.halo.u.uC, col.h);
      gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE); gl.uniform1f(P.halo.u.uF, tEnc); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);          // en el aire, alrededor del cuerpo
      gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE, gl.ZERO, gl.ONE); gl.uniform1f(P.halo.u.uF, tEnc * .015); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); // sobre el cuerpo, apenas un velo
      gl.disable(gl.BLEND);
    }
    function dibujar(ahora) {
      raf = 0; if (!vivo) return;
      if (!cv.isConnected) { parar(); return; }
      // en reposo basta con 30 imágenes por segundo (menos batería); al girar o encender, todas
      const activo = arrastra || Math.abs(vGiro) > .05 || moviendoPesos || mez < 1 || mezC < 1 || tEnc < 1 || Math.abs(giro % (2 * Math.PI)) > .01;
      const desliza = !arrastra && mez >= 1 && document.documentElement.classList.contains('desplazando'); // v273: mientras se desliza la página, el mapa espera
      if (!desliza && (activo || ahora - prev > 28)) {
        const dt = Math.min(.05, (ahora - prev) / 1000); prev = ahora; tAnim += dt; medidas(); mover(tAnim, dt); cuadro(dt);
        if (quieto && !activo && ++reposo > 2) return; // sin animaciones: se queda quieto hasta que se toque
      }
      seguir();
    }
    const seguir = () => { if (!raf && vivo && visible && !document.hidden) raf = requestAnimationFrame(dibujar); };
    const arrancar = () => { reposo = 0; if (!raf) { prev = performance.now() - 30; seguir(); } };

    /* ---------- dedo y ratón: girar en horizontal; el desplazamiento vertical de la página sigue funcionando ---------- */
    let toque = null, movio = false;
    cv.style.touchAction = 'pan-y';
    const abajo = (e) => { if (e.button) return; toque = { id: e.pointerId, x: e.clientX, y: e.clientY, g: giro, ux: e.clientX, ut: e.timeStamp }; movio = false; };
    const mueve = (e) => {
      if (!toque || e.pointerId !== toque.id) return;
      const dx = e.clientX - toque.x;
      if (!arrastra && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - toque.y)) { arrastra = true; movio = true; toque.x = e.clientX; toque.g = giro; vGiro = 0; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* nada */ } }
      if (arrastra) {
        const ancho = cv.clientWidth || 360; giro = toque.g + (e.clientX - toque.x) / ancho * 5.2;
        const dtt = Math.max(8, e.timeStamp - toque.ut) / 1000; vGiro = vGiro * .6 + ((e.clientX - toque.ux) / ancho * 5.2 / dtt) * .4; toque.ux = e.clientX; toque.ut = e.timeStamp; tocado = tAnim; arrancar();
      }
    };
    const arriba = (e) => { if (!toque || e.pointerId !== toque.id) return; toque = null; if (arrastra) { arrastra = false; vGiro = Math.max(-7, Math.min(7, e.type === 'pointercancel' ? 0 : vGiro)); tocado = tAnim; arrancar(); } };
    cv.addEventListener('pointerdown', abajo); cv.addEventListener('pointermove', mueve); cv.addEventListener('pointerup', arriba); cv.addEventListener('pointercancel', arriba);
    // mientras se gira, el gesto es del mapa (no cambia de pestaña ni cierra la hoja)
    const cortar = (e) => { if (arrastra) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); } };
    cv.addEventListener('touchmove', cortar, { passive: false }); cv.addEventListener('touchend', (e) => { if (movio) e.stopPropagation(); });

    function numeros(x, y, w, h) { // qué músculo se ve en cada punto de ese trozo del lienzo pequeño
      gl.bindFramebuffer(gl.FRAMEBUFFER, fI.b); gl.viewport(0, 0, fI.w, fI.h); gl.clearColor(0, 0, 0, 0); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(P.id.p); atributos(); poner(P.id.u.tZ, 0, tZ); figuras(P.id, fI.w, fI.h);
      const px = new Uint8Array(w * h * 4); gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return px;
    }
    function zonaEn(x, y) { // número de músculo bajo el dedo (0 = ninguno)
      const r = cv.getBoundingClientRect(), u = (x - r.left) / r.width, v = (y - r.top) / r.height;
      if (!vivo || !fI || !figs[0].m || u < 0 || v < 0 || u >= 1 || v >= 1) return 0;
      return Math.round(numeros(Math.floor(u * fI.w), Math.floor((1 - v) * fI.h), 1, 1)[0] / 8);
    }

    const io = 'IntersectionObserver' in window ? new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; arrancar(); }) : null;
    if (io) io.observe(cv);
    const alVer = () => arrancar(); document.addEventListener('visibilitychange', alVer); window.addEventListener('resize', alVer);
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!vivo) return; parar(true); if (op.alPerder) op.alPerder(); });
    function parar(perdido) {
      if (!vivo) return; vivo = false; if (raf) cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', alVer); window.removeEventListener('resize', alVer); if (io) io.disconnect();
      if (!perdido) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    }
    medidas(); fijar(0);
    mover(0, 0); arrancar();
    return { setSel: (k) => { fijar(k); arrancar(); }, setColor: (c) => { colA = col; colB = colores(c); mezC = 0; arrancar(); }, zonaEn, parar, girar: (a) => { giro = a; tocado = tAnim; arrancar(); }, fuePaseo: () => movio, _: { gl, figs, ids: () => ({ w: fI.w, h: fI.h, px: numeros(0, 0, fI.w, fI.h) }), foto: (t) => { tAnim = t; mover(t, 0); mez = 1; tEnc = 1; actual.set(meta); moviendoPesos = true; cuadro(0); } } };
  }
  window.LodeMapa3D = { cargar, crear };
})();
