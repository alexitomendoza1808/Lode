import * as THREE from 'three';

const N = 22; // 21 músculos + «ninguno»
import MUSCULOS from '../avatar/musculos.config.json';
// dirección de la fibra de cada músculo (lado izquierdo, +X; en el derecho se refleja), en ejes del cuerpo: x lateral, y arriba, z adelante
const FIBRA_DIR = (() => {
  const d = Array.from({ length: N }, () => new THREE.Vector3(0, 1, 0));
  const extra = { pecho_sup: [1, 0.3, 0], pecho_med: [1, 0, 0], pecho_inf: [1, -0.3, 0], abs_sup: [0, 1, 0], abs_inf: [0, 1, 0] };
  const vistos = new Set();
  for (const r of MUSCULOS.reglas) {
    const i = MUSCULOS.ids.indexOf(r.m);
    if (i > 0 && r.fibra && !vistos.has(i)) { d[i].fromArray(r.fibra).normalize(); vistos.add(i); }
  }
  for (const k in extra) { const i = MUSCULOS.ids.indexOf(k); if (i > 0) d[i].fromArray(extra[k]).normalize(); }
  return d;
})();

// Piel satinada gris-blanca: un solo material y una sola pasada.
// Por músculo: intensidad y color (uniforms), emisivo rojo-naranja con núcleo rosado, estrías y borde fresnel brillante.
// El rim frío (azulado) y el sheen se calculan aquí mismo, sin luces extra.
export function materialPiel() {
  const m = new THREE.MeshStandardMaterial({ color: 0xb4b8bf, roughness: 0.5, metalness: 0, envMapIntensity: 0.55 });
  const u = {
    uInt: { value: new Float32Array(N) },
    uCol: { value: Array.from({ length: N }, () => new THREE.Color(1, 0.3, 0.12)) },
    uPulso: { value: 0 },
    uRim: { value: new THREE.Color(0x86aeff) },
    uRimFuerza: { value: 0.6 }
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float musculo;\nattribute vec2 uvm;\nflat varying float vMus;\nvarying vec2 vUvm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMus = musculo;\nvUvm = uvm;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
flat varying float vMus;
varying vec2 vUvm;
uniform float uInt[${N}];
uniform vec3 uCol[${N}];
uniform float uPulso;
uniform vec3 uRim;
uniform float uRimFuerza;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 Vv = normalize(vViewPosition);
  float ndv = clamp(dot(normal, Vv), 0., 1.);
  float fr = pow(1. - ndv, 3.);
  float arriba = clamp(normal.y * .5 + .55, 0., 1.);
  totalEmissiveRadiance += uRim * fr * uRimFuerza * (.25 + .75 * arriba);
  int i = int(vMus + .5);
  if (i > 0) {
    float k = uInt[i];
    if (k > .001) {
      vec3 c = uCol[i];
      float rim = pow(1. - ndv, 2.);
      float f = .5 + .5 * sin(vUvm.x * 6.2831 * 18. + sin(vUvm.y * 8.) * 1.6);
      f = smoothstep(.62, 1., f) * smoothstep(.02, .3, vUvm.y) * smoothstep(.98, .7, vUvm.y);
      float pul = .55 + .45 * uPulso;
      vec3 nucleo = mix(c, vec3(1., .5, .78), .5);
      vec3 e = c * .95 + nucleo * f * 1.1 + vec3(1., .72, .92) * rim * 2.4;
      totalEmissiveRadiance += e * k * pul * 2.2;
      diffuseColor.rgb = mix(diffuseColor.rgb, c * .3, k * .75);
    }
  }
}`);
  };
  m.customProgramCacheKey = () => 'lode-piel-v1';
  m.userData.u = u;
  return m;
}

export function materialShort() {
  const m = new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.82, metalness: 0, envMapIntensity: 0.3 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float ndv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.); totalEmissiveRadiance += vec3(.45, .6, 1.) * pow(1. - ndv, 4.) * .18; }`);
  };
  m.customProgramCacheKey = () => 'lode-short-v1';
  return m;
}

// Línea neón: cinta que se orienta a la cámara y sigue una curva por tres puntos (hombro, codo, mano).
// Toda la geometría se calcula en el vertex shader: cada frame solo cambian tres uniforms (nada se reconstruye).
export function crearLinea(color = 0x39ff88, segs = 40) {
  const n = (segs + 1) * 2;
  const t = new Float32Array(n), sd = new Float32Array(n), pos = new Float32Array(n * 3), idx = [];
  for (let i = 0; i <= segs; i++) {
    t[i * 2] = t[i * 2 + 1] = i / segs;
    sd[i * 2] = -1; sd[i * 2 + 1] = 1;
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.BufferAttribute(t, 1));
  g.setAttribute('aS', new THREE.BufferAttribute(sd, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() },
      uAncho: { value: 0.011 }, uAlfa: { value: 0 }, uTiempo: { value: 0 }, uColor: { value: new THREE.Color(color) } },
    vertexShader: `
uniform vec3 uA, uB, uC; uniform float uAncho;
attribute float aT; attribute float aS;
varying float vT; varying float vS;
vec3 bez(float t) { vec3 k = 2. * uB - .5 * (uA + uC); float it = 1. - t; return it * it * uA + 2. * it * t * k + t * t * uC; }
void main() {
  vec3 p = bez(aT);
  vec3 tg = bez(min(aT + .01, 1.)) - bez(max(aT - .01, 0.));
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vec3 tv = normalize((modelViewMatrix * vec4(tg, 0.)).xyz + 1e-5);
  vec3 lado = normalize(cross(tv, normalize(-mv.xyz)));
  mv.xyz += lado * aS * uAncho;
  vT = aT; vS = aS;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
uniform float uAlfa; uniform float uTiempo; uniform vec3 uColor;
varying float vT; varying float vS;
void main() {
  float borde = 1. - abs(vS);
  float nucleo = pow(borde, 7.);
  float extremos = smoothstep(0., .1, vT) * smoothstep(1., .88, vT);
  float flujo = .65 + .35 * sin(vT * 14. - uTiempo * 5.);
  vec3 c = uColor * (pow(borde, 1.6) * 1.6 + nucleo * 3.) * flujo * extremos * uAlfa;
  gl_FragColor = vec4(c, 1.);
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

// Sombra de contacto barata: una mancha radial suave (una textura de 64 px compartida)
let texSombra = null;
export function crearSombra(rx, rz, opacidad = 0.55) {
  if (!texSombra) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    texSombra = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, opacity: opacidad, color: 0x000000 }));
  m.rotation.x = -Math.PI / 2;
  m.scale.set(rx * 2, rz * 2, 1);
  m.renderOrder = 1;
  return m;
}
export function liberarSombra() { if (texSombra) { texSombra.dispose(); texSombra = null; } }

// v206 · Piel del avatar real (GLB): satinada, short negro mate pintado por máscara (_short) y glow por músculo (_musculo).
// La intensidad y el color de cada músculo se leen en el vertex shader y se interpolan: el borde del brillo queda suave
// aunque la máscara sea por vértice. _fibra = coordenada de las estrías. MeshStandard (no Physical): el sheen se imita
// con el fresnel, que en iPhone cuesta mucho menos.
export function materialPielAvatar(normalMap, cfg = {}, distMap = null, geo = null) {
  const u = {
    uInt: { value: new Float32Array(N) },
    uCol: { value: Array.from({ length: N }, () => new THREE.Color(1, 0.3, 0.12)) },
    uPulso: { value: 0 },
    uRim: { value: new THREE.Color(0x86aeff) },
    uRimFuerza: { value: 0.55 },
    uShort: { value: new THREE.Color(0x0b0b0d) }
  };
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cfg.color || '#d3d5d8'), roughness: cfg.rugosidad != null ? cfg.rugosidad : 0.45, metalness: 0, envMapIntensity: 0.55,
    normalMap: normalMap || null
  });
  const kN = cfg.normal != null ? cfg.normal : 1.6;
  m.normalScale.set(kN, -kN); // el mapa viene en convención OpenGL (+Y) y GLTFLoader no trae tangentes
  // avatar nuevo (prueba): «mascara» = el id del músculo va en el alfa del mapa normal (id·12) con borde nítido en el
  // surco de la escultura; «estilo: fibra» = el músculo que trabaja se ve rojo con fibras finas (referencia de Alejandro)
  const mascara = !!(cfg.mascara && normalMap), fibra = cfg.estilo === 'fibra', premium = cfg.estilo === 'premium';
  const ropa = !!cfg.ropa;
  if (ropa) { m.side = THREE.DoubleSide; u.uShort.value.set(cfg.colorTela || '#2a2c32'); } // v249: negro algo levantado: se leen pliegues y cinturilla
  u.uT = { value: 0 };
  u.uCostura = { value: cfg.costura != null ? cfg.costura : 0.16 };
  u.uFibD = { value: FIBRA_DIR };
  if (distMap) { distMap.colorSpace = THREE.NoColorSpace; distMap.needsUpdate = true; }
  u.uDist = { value: distMap };
  // contracción: centro de cada músculo en reposo (lado derecho, x > 0) para que sus bandas se junten hacia el vientre
  // del músculo al contraer y se separen al estirar; uEsc = unidades de la malla por metro
  u.uCen = { value: Array.from({ length: N }, () => new THREE.Vector3()) };
  u.uEsc = { value: 1 };
  if (geo && geo.attributes._musculo) {
    const pos = geo.attributes.position, mu = geo.attributes._musculo, n = new Float32Array(N);
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); if (x <= 0) continue; const id = Math.round(mu.getX(i)); if (id <= 0 || id >= N) continue; u.uCen.value[id].x += x; u.uCen.value[id].y += pos.getY(i); u.uCen.value[id].z += pos.getZ(i); n[id]++; }
    for (let id = 1; id < N; id++) if (n[id]) u.uCen.value[id].multiplyScalar(1 / n[id]);
    geo.computeBoundingBox(); u.uEsc.value = (geo.boundingBox.max.y - geo.boundingBox.min.y) / (cfg.altura || 1.8);
  }
  // v250: cuádriceps en reposo. Eje del muslo = recta ajustada (x, z frente a y) a los músculos del muslo; ángulo de cada
  // punto alrededor del eje normalizado al ancho real del cuádriceps (0 = borde interno, 1 = borde externo) y alto 0 → 1
  u.uMuslo = { value: new THREE.Vector4(0.1, 0, 0.48, 0.88) };
  u.uMuslo2 = { value: new THREE.Vector4(0, 0, -45, 105) };
  if (geo && geo.attributes._musculo) {
    const pos = geo.attributes.position, mu = geo.attributes._musculo, iq = MUSCULOS.ids.indexOf('cuadriceps');
    const enMuslo = new Set(['cuadriceps', 'isquios', 'aductores'].map((k) => MUSCULOS.ids.indexOf(k)));
    let n = 0, sy = 0, syy = 0, sx = 0, sxy = 0, sz = 0, szy = 0, y0 = 1e9, y1 = -1e9; const q = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); if (x <= 0) continue; const id = Math.round(mu.getX(i)); const y = pos.getY(i), z = pos.getZ(i);
      if (enMuslo.has(id)) { n++; sy += y; syy += y * y; sx += x; sxy += x * y; sz += z; szy += z * y; }
      if (id === iq) { q.push(x, y, z); if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (n > 50 && y1 > y0) {
      const den = n * syy - sy * sy, bx = (n * sxy - sx * sy) / den, bz = (n * szy - sz * sy) / den, ax = (sx - bx * sy) / n, az = (sz - bz * sy) / n;
      const th = [];
      for (let j = 0; j < q.length; j += 3) { const y = q[j + 1]; if ((y - y0) / (y1 - y0) < 0.2 || (y - y0) / (y1 - y0) > 0.8) continue; th.push(Math.atan2(q[j] - ax - bx * y, q[j + 2] - az - bz * y) * 180 / Math.PI); }
      th.sort((a, b) => a - b);
      u.uMuslo.value.set(ax, az, y0, y1); u.uMuslo2.value.set(bx, bz, th[Math.floor(th.length * 0.03)], th[Math.floor(th.length * 0.97)]);
    }
  }
  if (premium) m.onBeforeRender = () => { u.uT.value = performance.now() / 1000; };
  if (mascara || fibra || premium) m.defines = Object.assign({}, m.defines, mascara ? { MASCARA: '' } : {}, fibra ? { FIBRA_ROJA: '' } : {}, premium && distMap ? { PREMIUM: '' } : {}, ropa ? { ROPA: '' } : {}, ropa && cfg.fruncido ? { FRUNCIDO: '' } : {});
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float _musculo; attribute float _fibra; attribute float _short; attribute float _ropa; attribute float _cara; varying float vRopa;
uniform float uInt[${N}]; uniform vec3 uCol[${N}];
varying float vInt; varying vec3 vCol; varying float vFib; varying float vShort; varying vec3 vRest;
#ifdef PREMIUM
uniform sampler2D uDist; uniform float uPulso; uniform float uEsc;
#ifdef MASCARA
uniform sampler2D normalMap;
#endif
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = position;
{ int i = int(_musculo + .5); vInt = uInt[i]; vCol = uCol[i]; vFib = _fibra; vShort = _short; vRopa = _ropa + step(1.5, _cara); // v249: _cara 2 = cara original bajo la máscara lisa (no se pinta)
#ifdef PREMIUM
  // el músculo que trabaja se abulta al contraer (hasta ~7 mm en el vientre) y se aplana un poco al estirar
  float kv = vInt;
#ifdef MASCARA
  { ivec2 ts = textureSize(normalMap, 0); int id = clamp(int(texelFetch(normalMap, clamp(ivec2(vNormalMapUv * vec2(ts)), ivec2(0), ts - 1), 0).a * 23.1818 + .5) - 1, 0, ${N - 1}); kv = uInt[id]; }
#endif
  if (kv > .002) {
    float dv = textureLod(uDist, vNormalMapUv, 0.).r * 24.;
    float perfil = smoothstep(1., 20., dv);
    transformed += normal * kv * perfil * (uPulso * .011 - .002) * uEsc;
  }
#endif
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vInt; varying vec3 vCol; varying float vFib; varying float vShort; varying float vRopa;
uniform float uPulso; uniform vec3 uRim; uniform float uRimFuerza; uniform vec3 uShort;
uniform float uT; varying vec3 vRest;
#ifdef PREMIUM
uniform sampler2D uDist; uniform vec3 uFibD[${N}]; uniform vec3 uCen[${N}]; uniform float uEsc; uniform float uCostura; uniform vec4 uMuslo; uniform vec4 uMuslo2;
#endif
#ifdef MASCARA
uniform float uInt[${N}]; uniform vec3 uCol[${N}];
#endif`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
#define DBGQ false
#ifndef ROPA
  if (vRopa > .015) discard;                                     // v248: bajo la tela la piel no se pinta (nunca asoma)
#endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef ROPA
float enShort = 1.;
#else
float enShort = smoothstep(-.004, .004, vShort);
#endif
diffuseColor.rgb = mix(diffuseColor.rgb, uShort, enShort);
#ifdef ROPA
float banda = 0.;
if (vShort >= 0.) {                                               // v249: cinturilla elástica (vShort = m bajo la cintura)
  float fwS = max(fwidth(vShort), 2e-4);
  banda = 1. - smoothstep(.034 - fwS, .034 + fwS, vShort);
  float costura = 1. - smoothstep(0., 1.5 * fwS, abs(vShort - .036));
  float pespunte = 1. - smoothstep(0., 1.2 * fwS, abs(vShort - .007));
  diffuseColor.rgb *= (1. + .12 * banda) * (1. - .55 * costura) * (1. - .35 * pespunte * banda);
}
#endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, .86, enShort);
#ifdef ROPA
roughnessFactor = mix(.74, .62, banda);
#endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 Vv = normalize(vViewPosition);
  float ndv = clamp(dot(normal, Vv), 0., 1.);
  float fr = pow(1. - ndv, 3.);
  float arriba = clamp(normal.y * .5 + .55, 0., 1.);
  totalEmissiveRadiance += uRim * fr * uRimFuerza * (.25 + .75 * arriba) * (1. - .7 * enShort);
  totalEmissiveRadiance += vec3(.9, .92, .96) * pow(1. - ndv, 1.6) * .06 * (1. - enShort); // satinado
#if defined(ROPA) && defined(FRUNCIDO)
  {
    // v250 (referencia): cinturilla elástica fruncida, pliegues verticales finos (~1,3 cm) solo en la banda
    float ang = atan(vRest.x, vRest.z);
    float ola = sin(ang * 76. + 1.7 * sin(ang * 9.));
    float hh = (.5 + .5 * ola) * banda * .0016 * uEsc;
    vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
    vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
    vec3 gr = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2);
    normal = normalize(abs(det) * normal - gr);
    diffuseColor.rgb *= 1. - .3 * banda * (.5 - .5 * ola);
  }
#endif
#ifdef ROPA
  totalEmissiveRadiance += vec3(.5, .53, .6) * pow(1. - ndv, 2.) * .12 * arriba;          // brillo de tejido en los pliegues
#endif
  float k = vInt; vec3 c = vCol; int idF = 0;
#ifdef MASCARA
  {
    vec2 ts = vec2(textureSize(normalMap, 0));
    vec2 st = vNormalMapUv * ts - .5; vec2 f0 = fract(st); ivec2 b0 = ivec2(floor(st)); ivec2 mx = ivec2(ts) - 1;
    k = 0.; c = vec3(0.); float wMax = -1.;
    for (int j = 0; j < 4; j++) {
      ivec2 o = ivec2(j & 1, j >> 1);
      int id = clamp(int(texelFetch(normalMap, clamp(b0 + o, ivec2(0), mx), 0).a * 23.1818 + .5) - 1, 0, ${N - 1});
      float w = (o.x == 1 ? f0.x : 1. - f0.x) * (o.y == 1 ? f0.y : 1. - f0.y) * uInt[id];
      k += w; c += uCol[id] * w;
      if (w > wMax) { wMax = w; idF = id; }
    }
    c /= max(k, 1e-4);
  }
#endif
#if defined(PREMIUM) && defined(MASCARA)
  {
    // distancia (mm) al borde del músculo: textura gris sin pérdida que viene en el hueco emisivo del GLB
    float d = texture2D(uDist, vNormalMapUv).r * 24.;
    float fw = max(fwidth(d), .02);
    float vis = clamp(1.6 / fw, 0., 1.);                       // de lejos la línea se desvanece en vez de engordar
    float costura = (1. - smoothstep(.35, .35 + fw * 1.5, d)) * vis * (1. - enShort);
    diffuseColor.rgb *= 1. - uCostura * costura * (1. - k);         // costuras finas en todo el cuerpo
    float kL = k; k *= smoothstep(0., max(.5, fw * 1.2), d);                 // borde suave (y costura oscura entre dos músculos activos)
    if (kL > .002) {
      float w = max(.8, fw * 1.6);                                 // filo del contorno: al menos ~1.5 px en pantalla
      float linea = 1. - smoothstep(w * .45, w, d);
      float halo = exp(-d / max(1.8, fw * 2.5));
      float brillo = exp(-d / 6.);                                // resplandor interior desde el borde
      // coordenada de la fibra en la pose de reposo: continua dentro de cada músculo (la de vértice salta en el borde)
      vec3 fd = uFibD[idF]; fd.x *= vRest.x < 0. ? -1. : 1.;
      vec3 pp = cross(fd, vec3(0., 0., 1.)); if (dot(pp, pp) < 1e-4) pp = cross(fd, vec3(1., 0., 0.));
      float fc = dot(vRest, normalize(pp));
      float g = fc * 6.2831 * 230.; float aa = clamp(fwidth(g) / 3.1416, 0., 1.);
      float hebra = mix(smoothstep(.25, 1., .5 + .5 * sin(g)), .4, aa);
      float ola = pow(.5 + .5 * sin(fc * 6.2831 * 6. - uT * 2.2), 10.) * (1. - aa);
      float rim = pow(1. - ndv, 2.4);
      // bandas a lo largo de la fibra: se juntan hacia el centro del músculo al contraer y se separan al estirar
      vec3 pm = vRest; pm.x = abs(pm.x);
      float fl = dot(pm - uCen[idF], normalize(uFibD[idF])) / uEsc;
      float gb = fl * 6.2831 * 22. * (.8 + .5 * uPulso); float ab = clamp(fwidth(gb) / 3.1416, 0., 1.);
      float banda = mix(.5 + .5 * sin(gb), .5, ab);
      hebra *= .55 + .45 * uPulso;
      float pul = .62 + .38 * uPulso;
      vec3 cal = mix(c, vec3(1., .7, .55), .3);
      // v248 (referencias «DESPUÉS» de Alejandro): músculo encendido. Relleno rojo-naranja con fibras, más caliente y
      // brillante hacia el borde (degradado centro → orilla), filo dorado que pasa el umbral del bloom (halo) y un
      // resplandor de silueta para que se lea con la cámara lejos. El resto del cuerpo queda blanco/gris.
      float tC = smoothstep(0., 16., d);                           // 0 en la orilla → 1 en el vientre del músculo
      vec3 oro = mix(c, vec3(1., .66, .32), .55);
      vec3 tono = mix(oro, c, tC);
      float fib = .72 + .4 * hebra;                                // estrías visibles (de lejos se promedian)
      float band = .96 + .08 * banda * uPulso;                   // contracción muy sutil (más se veía como anillos)
      // separaciones entre cabezas del músculo (como el recto y los vastos): surcos oscuros a lo largo de la fibra, ~5 cm
      float gc = fc * 6.2831 * 19.; float ac = clamp(fwidth(gc) / 3.1416, 0., 1.);
      float lejos0 = smoothstep(2., 8., fw);
      float cabezas = pow(.5 + .5 * cos(gc), 4.) * (1. - ac * .5) * smoothstep(3., 9., d);                       // de lejos: más relleno para que se lea
      // v250 (referencia de Alejandro): cuádriceps con sus cabezas. En reposo, ángulo alrededor del eje del muslo (0 = delante,
      // + hacia fuera) y altura (0 rodilla → 1 cadera): recto femoral al centro, vasto externo por fuera y la «lágrima» del
      // vasto interno sobre la rodilla. Cada cabeza es una cúpula: relieve real (normal) y surcos oscuros donde se juntan.
      float cab = 1., sep = 0.; vec3 dbgC = vec3(0.);
      if (idF == ${MUSCULOS.ids.indexOf('cuadriceps')}) {
        float tq = clamp((pm.y / uEsc - uMuslo.z) / max(uMuslo.w - uMuslo.z, .05), 0., 1.);
        float yq = pm.y / uEsc; float th = degrees(atan(pm.x / uEsc - uMuslo.x - uMuslo2.x * yq, pm.z / uEsc - uMuslo.y - uMuslo2.y * yq));
        float an = (th - uMuslo2.z) / max(uMuslo2.w - uMuslo2.z, 10.);   // 0 borde interno → 1 borde externo
        float wrf = mix(.06, .11, smoothstep(.1, .7, tq));
        float crf = .2 + .03 * tq;
        float erf = pow((an - crf) / wrf, 2.) + pow((tq - .6) / .5, 2.);
        float evl = pow((an - .58) / .29, 2.) + pow((tq - .5) / .47, 2.);
        float evm = pow((an - .06) / .15, 2.) + pow((tq - .22) / (tq < .22 ? .14 : .32), 2.);
        float evs = pow((an - .03) / .09, 2.) + pow((tq - .72) / .3, 2.);   // parte alta interna (vasto interno/sartorio)
        float d1 = max(0., 1. - erf), d2 = max(0., 1. - evl), d3 = max(0., 1. - evm), d4 = max(0., 1. - evs) * .8;
        float hi = max(max(d1, d2), max(d3, d4));
        float lo = d1 + d2 + d3 + d4 - hi - min(min(d1, d2), min(d3, d4));
        // segunda más alta (aprox.): cresta donde dos cabezas se tocan
        float m2 = max(min(d1, d2), max(min(d3, max(d1, d2)), min(d4, max(max(d1, d2), d3))));
        float cr = (1. - smoothstep(0., .1, hi - m2)) * smoothstep(.02, .12, m2);
        sep = max(cr, 1. - smoothstep(.0, .22, hi)) * smoothstep(1.5, 5., d);
        cab = hi;
        // relieve: perturba la normal con la altura de las cúpulas (≈ 7 mm) y hunde los surcos
        float hgt = (.012 * hi - .004 * sep) * uEsc;
        vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
        float dhx = dFdx(hgt), dhy = dFdy(hgt);
        vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
        vec3 gr = sign(det) * (dhx * r1 + dhy * r2);
#ifndef ROPA
        normal = normalize(mix(normal, normalize(abs(det) * normal - gr), k * (1. - lejos0)));
#endif
        cabezas = 0.;
        dbgC = vec3(d1, d2, d3) + vec3(d4) * .3;
      }
#ifdef ROPA
      k = 0.; kL = 0.;                                             // v248: la tela nunca se tiñe ni brilla (DESPUÉS)
#else
      // v248 (DESPUÉS): el músculo es un color cálido que RECIBE la luz: el mapa de normales dibuja sus cabezas y surcos
      // v250 (referencias de Alejandro): cuádriceps encendido como en la imagen: rojo-naranja saturado con estrías,
      // cabezas separadas por surcos oscuros, orilla ancha amarillo-dorada que pasa el umbral del bloom (resplandor
      // por fuera) y silueta encendida (se ve desde la espalda por los lados del muslo)
      vec3 alb = vec3(.55, .065, .015);
      diffuseColor.rgb = mix(diffuseColor.rgb, alb * (.7 + .35 * fib) * (1. - .75 * cabezas) * (1. - .65 * sep) * (.55 + .55 * cab), k);
#endif
      roughnessFactor = mix(roughnessFactor, .45, k);
      metalnessFactor = 0.;
      totalEmissiveRadiance *= 1. - k;
      float lejos = smoothstep(1.2, 6., fw);
      float surco = (1. - .85 * cabezas) * (1. - .75 * sep) * (.5 + .6 * cab);
      float orilla = exp(-d / max(5., fw * 3.));                   // banda dorada ~1 cm hacia dentro del borde
      vec3 naranja = vec3(1., .15, .03), dorado = vec3(1., .42, .12);
      vec3 emi = k * naranja * (.26 + .14 * lejos) * band * fib * surco
               + k * dorado * orilla * (2.6 + 1. * lejos)
               + kL * vec3(1., .6, .3) * linea * 2.
               + k * mix(dorado, naranja, .4) * rim * (2.4 + 1.2 * lejos)
               + k * vec3(1., .8, .55) * ola * .12;
#ifndef ROPA
      totalEmissiveRadiance += pul * emi; if (idF == 18 && DBGQ) { totalEmissiveRadiance = dbgC * 2.; diffuseColor.rgb = vec3(0.); }
#endif
    }
  }
#elif defined(FIBRA_ROJA)
  if (k > .002) {
    float rim = pow(1. - ndv, 2.2);
    float g = vFib * 6.2831 * 150.; float aa = clamp(fwidth(g) / 3.1416, 0., 1.);
    float s = mix(.5 + .5 * sin(g), .5, aa);
    float hebra = smoothstep(.55, 1., s);
    float pul = .7 + .3 * uPulso;
    vec3 rojo = mix(vec3(.42, .02, .04), c, .35);
    diffuseColor.rgb = mix(diffuseColor.rgb, rojo * (.62 + .55 * hebra), k * .94);
    totalEmissiveRadiance += (c * (.16 + .34 * hebra) + vec3(1., .35, .3) * rim * .55) * k * pul;
  }
#else
  if (k > .002) {
    float rim = pow(1. - ndv, 2.2);
    float f = .5 + .5 * sin(vFib * 6.2831 * 55.);
    f = smoothstep(.6, 1., f);
    float pul = .58 + .42 * uPulso;
    vec3 nucleo = mix(c, vec3(1., .5, .78), .5);
    vec3 e = c * .95 + nucleo * f * 1.0 + vec3(1., .72, .92) * rim * 2.2;
    totalEmissiveRadiance += e * k * pul * 2.1;
    diffuseColor.rgb = mix(diffuseColor.rgb, c * .25, k * .8);
  }
#endif
}`);
  };
  m.customProgramCacheKey = () => 'lode-piel-avatar-v4' + (mascara ? 'm' : '') + (fibra ? 'f' : '') + (premium ? 'p' : '') + (ropa ? 'r' : '') + (ropa && cfg.fruncido ? 'z' : '');
  m.userData.u = u;
  return m;
}
