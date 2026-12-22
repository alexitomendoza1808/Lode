import * as THREE from 'three';

const N = 22; // 21 músculos + «ninguno»
import MUSCULOS from '../avatar/musculos.config.json';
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

// v252 · Medidas del muslo en reposo: eje (centro de la sección a cada altura) y alturas de rodilla y cadera. Con ellas el
// cuádriceps se abulta con forma lisa al contraer. Sale de la malla y del esqueleto: sirve para cualquier avatar.
export function medirMuslo(mat, malla, rig) {
  const u = mat.userData.u, sk = malla.skeleton, m = new THREE.Matrix4(), v = new THREE.Vector3(), e = u.uEsc.value;
  const punto = (h) => { const i = sk.bones.indexOf(h); m.multiplyMatrices(sk.boneInverses[i], malla.bindMatrix).invert(); return v.setFromMatrixPosition(m).multiplyScalar(1 / e).clone(); };
  const cad = punto(rig.H.LeftUpLeg), rod = punto(rig.H.LeftLeg), pos = malla.geometry.attributes.position;
  const K = 9, caja = Array.from({ length: K }, () => [1e9, -1e9, 1e9, -1e9]), y0 = rod.y + 0.02, dy = (cad.y - rod.y) * 0.62 / K, L = cad.y - rod.y;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / e, y = pos.getY(i) / e, z = pos.getZ(i) / e; if (x <= 0.005 || x > 0.3) continue;
    const k = Math.floor((y - y0) / dy); if (k >= 0 && k < K) { const c = caja[k]; c[0] = Math.min(c[0], x); c[1] = Math.max(c[1], x); c[2] = Math.min(c[2], z); c[3] = Math.max(c[3], z); }
  }
  let sy = 0, syy = 0, sx = 0, sxy = 0, sz = 0, szy = 0;
  caja.forEach((c, k) => { const y = y0 + dy * (k + 0.5), x = (c[0] + c[1]) / 2, z = (c[2] + c[3]) / 2; sy += y; syy += y * y; sx += x; sxy += x * y; sz += z; szy += z * y; });
  const den = K * syy - sy * sy, bx = (K * sxy - sx * sy) / den, bz = (K * szy - sz * sy) / den, ax = (sx - bx * sy) / K, az = (sz - bz * sy) / K;
  u.uMuslo.value.set(ax, az, rod.y, cad.y); u.uMuslo2.value.set(bx, bz, 0, 0);
  u.uHayCuad.value = 1;
}

// v206 · Piel del avatar real (GLB): satinada, short negro mate pintado por máscara (_short) y glow por músculo (_musculo).
// La intensidad y el color de cada músculo se leen en el vertex shader y se interpolan: el borde del brillo queda suave
// aunque la máscara sea por vértice. _fibra = coordenada de las estrías. MeshStandard (no Physical): el sheen se imita
// con el fresnel, que en iPhone cuesta mucho menos.
export function materialPielAvatar(normalMap, cfg = {}, pintura = null, geo = null) {
  const NP = N + 2; // v261: además de los 21 ids, tibial (22) y cuello (23): solo van pintados, ningún ejercicio los enciende
  const u = {
    uInt: { value: new Float32Array(NP) },
    uCol: { value: Array.from({ length: NP }, () => new THREE.Color(1, 0.3, 0.12)) },
    uPulso: { value: 0 },
    uRim: { value: new THREE.Color(0x86aeff) },
    uRimFuerza: { value: 0.3 },
    uShort: { value: new THREE.Color(0x0b0b0d) }
  };
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cfg.color || '#d3d5d8'), roughness: cfg.rugosidad != null ? cfg.rugosidad : 0.45, metalness: 0, envMapIntensity: 0.55,
    normalMap: normalMap || null
  });
  const kN = cfg.normal != null ? cfg.normal : 1.6;
  m.normalScale.set(kN, -kN); // el mapa viene en convención OpenGL (+Y) y GLTFLoader no trae tangentes
  // avatares nuevos: «mascara» = el id del músculo va en el alfa del mapa normal ((id + 1) · 10); «estilo: premium» = el músculo que
  // trabaja se ve con su pintura anatómica (v261: textura hecha por 3d/avatar/v251/mus/pintar.py, en el hueco emisivo del GLB): cada cabeza con
  // sus fibras, el vientre claro, la separación oscura y los tendones crema, como la referencia de Alejandro
  const mascara = !!(cfg.mascara && normalMap), fibra = cfg.estilo === 'fibra', premium = cfg.estilo === 'premium';
  const ropa = !!cfg.ropa;
  if (ropa) { m.side = THREE.DoubleSide; u.uShort.value.set(cfg.colorTela || '#1f2024'); } // v249: negro algo levantado: se leen pliegues y cinturilla
  if (pintura && premium && !ropa) { pintura.colorSpace = THREE.SRGBColorSpace; pintura.anisotropy = 4; pintura.needsUpdate = true; }
  u.uPin = { value: pintura };
  // uEsc = unidades de la malla por metro
  u.uEsc = { value: 1 };
  if (geo && geo.attributes._musculo) {
    geo.computeBoundingBox(); u.uEsc.value = (geo.boundingBox.max.y - geo.boundingBox.min.y) / (cfg.altura || 1.8);
  }
  // v250: cuádriceps en reposo. Eje del muslo = recta ajustada (x, z frente a y) a los músculos del muslo; ángulo de cada
  // punto alrededor del eje normalizado al ancho real del cuádriceps (0 = borde interno, 1 = borde externo) y alto 0 → 1
  u.uMuslo = { value: new THREE.Vector4(0.1, 0, 0.48, 0.88) };
  u.uMuslo2 = { value: new THREE.Vector4(0, 0, -45, 105) };
  u.uHayCuad = { value: 0 };
  if (mascara || fibra || premium || (geo && geo.attributes.luz)) m.defines = Object.assign({}, m.defines, mascara ? { MASCARA: '' } : {}, fibra ? { FIBRA_ROJA: '' } : {}, premium && mascara ? { PREMIUM: '' } : {}, geo && geo.attributes.luz ? { LUZ: '' } : {}, ropa ? { ROPA: '' } : {}, ropa && cfg.fruncido ? { FRUNCIDO: '' } : {});
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float _musculo; attribute float _fibra; attribute float _short; attribute float _ropa; attribute float _cara; varying float vRopa;
uniform float uInt[${NP}]; uniform vec3 uCol[${NP}];
varying float vInt; varying vec3 vCol; varying float vFib; varying float vShort; varying vec3 vRest;
#ifdef LUZ
attribute vec4 luz; varying vec4 vLuz;
#endif
#ifdef PREMIUM
#define QUAD ${MUSCULOS.ids.indexOf('cuadriceps')}
uniform float uPulso; uniform float uEsc; uniform vec4 uMuslo; uniform vec4 uMuslo2; uniform float uHayCuad;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = position;
#ifdef LUZ
vLuz = luz;
#endif
{ int i = int(_musculo + .5); vInt = uInt[i]; vCol = uCol[i]; vFib = _fibra; vShort = _short; vRopa = _ropa + step(1.5, _cara); // v249: _cara 2 = cara original bajo la máscara lisa (no se pinta)
#ifdef PREMIUM
  // el músculo que trabaja se abulta al contraer (hasta ~7 mm en el vientre) y se aplana un poco al estirar. v252: músculo y
  // distancia al borde (mm) por vértice (_musculo, _fibra): con la textura, las costuras UV se abrían en rendijas
  float ab = (_musculo > float(QUAD) - .5 && _musculo < float(QUAD) + .5 ? 1. - uHayCuad : 1.) * vInt * smoothstep(1., 20., _fibra);
  if (uHayCuad * uInt[QUAD] > .002) {                             // cuádriceps: forma lisa por ángulo y altura (la del mapa ondulaba)
    vec3 q = vec3(abs(position.x), position.yz) / uEsc; float tq = (q.y - uMuslo.z) / (uMuslo.w - uMuslo.z);
    float th = degrees(atan(q.x - uMuslo.x - uMuslo2.x * q.y, q.z - uMuslo.y - uMuslo2.y * q.y));
    ab += uInt[QUAD] * smoothstep(.02, .4, tq) * (1. - smoothstep(.6, 1., tq)) * smoothstep(-95., -25., th) * (1. - smoothstep(50., 120., th));
  }
#ifndef ROPA
  ab *= smoothstep(.0, .05, -_ropa);                              // v261: pegado a la tela no se abulta (la piel asomaba por encima de la cinturilla)
#endif
  if (ab > .002) transformed += normal * ab * (uPulso * .011 - .002) * uEsc;
#endif
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vInt; varying vec3 vCol; varying float vFib; varying float vShort; varying float vRopa;
uniform float uPulso; uniform vec3 uRim; uniform float uRimFuerza; uniform vec3 uShort;
varying vec3 vRest;
#ifdef LUZ
varying vec4 vLuz;
#endif
#ifdef ROPA
uniform float uEsc;
#endif
#ifdef PREMIUM
uniform sampler2D uPin;
// inversa de ACES (la misma curva del postproceso): el color pintado en la ilustración sale tal cual en pantalla
vec3 sinACES(vec3 c) {
  c = clamp(mat3(.64304, .05927, .00596, .31119, .93144, .06393, .04578, .00929, .93012) * c, 0., .97);
  vec3 a = 1. - .983729 * c, b = .0245786 - .432951 * c, d = .000090537 + .238081 * c;
  vec3 v = (sqrt(b * b + 4. * a * d) - b) / (2. * a);
  return max(mat3(1.76474, -.14703, -.03634, -.67578, 1.16025, -.16244, -.08896, -.01322, 1.19877) * v, 0.) * .6;
}
#endif
#ifdef MASCARA
uniform float uInt[${NP}];
#endif`)
      .replace('#include <normalmap_pars_fragment>', `#include <normalmap_pars_fragment>
#if defined(MASCARA) && !defined(ROPA)
// intensidad del músculo de este píxel: 4 lecturas del id con mezcla bilineal. De lejos se leen más separadas (como un mipmap): el borde
// queda suave y no parpadea aunque el avatar se vea pequeño
float encendido(vec2 uv) {
  vec2 ts = vec2(textureSize(normalMap, 0)), px = uv * ts, dx = dFdx(px), dy = dFdy(px);
  float e = exp2(clamp(floor(.5 * log2(max(dot(dx, dx), dot(dy, dy)) + 1e-6) + .3), 0., 4.));
  vec2 st = px / e - .5, f = fract(st), b = floor(st); ivec2 mx = ivec2(ts) - 1; float k = 0.;
  for (int j = 0; j < 4; j++) {
    vec2 o = vec2(float(j & 1), float(j >> 1)), w = mix(1. - f, f, o);
    int id = clamp(int(texelFetch(normalMap, clamp(ivec2((b + o + .5) * e), ivec2(0), mx), 0).a * 25.5 + .5) - 1, 0, ${NP - 1});
    k += w.x * w.y * uInt[id];
  }
  return k;
}
#endif`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
#ifndef ROPA
  if (vRopa > .015) discard;                                     // v248: bajo la tela la piel no se pinta (nunca asoma)
#endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef ROPA
float enShort = 1.;
#else
float enShort = smoothstep(-.004, .004, vShort);
#endif
#ifdef LUZ
// v261: sombra propia. En el teléfono el cuerpo se veía blanco plano: los pliegues y los huecos entre músculos se oscurecen y los vientres quedan
// claros, así la musculatura se lee por su volumen aunque no se trabaje. Solo la forma: sin dibujar las divisiones (a Alejandro le parecían venas)
// vLuz = oclusión, surco fino, surco medio y relieve respecto de la redondez de la zona (corr/luz.py, corr/relieve.py)
float hondo = clamp(vLuz.y * 1.3 + vLuz.z * 1.5 + .10, -1., 1.);
float surcoP = max(.54 * smoothstep(0., .8, hondo), .34 * smoothstep(0., .85, -vLuz.w));
float vientreP = max(.14 * smoothstep(0., .7, -hondo), .10 * smoothstep(0., .8, vLuz.w));
float sombraP = mix(.36, 1., smoothstep(.15, 1., vLuz.x)) * (1. - surcoP) * (1. + vientreP);
diffuseColor.rgb *= mix(vec3(sombraP), pow(vec3(max(sombraP, .02)), vec3(.95, 1., 1.04)), .5);
#endif
#if defined(PREMIUM) && !defined(ROPA)
vec3 pin = texture2D(uPin, vNormalMapUv).rgb;                     // la pintura anatómica solo se ve en el músculo encendido
#endif
diffuseColor.rgb = mix(diffuseColor.rgb, uShort, enShort);
#ifdef ROPA
float banda = 0.;
if (vShort >= 0.) {                                               // v249: cinturilla elástica (vShort = m bajo la cintura)
  float fwS = max(fwidth(vShort), 2e-4);
  banda = 1. - smoothstep(.034 - fwS, .034 + fwS, vShort);
  float costura = 1. - smoothstep(0., 1.5 * fwS, abs(vShort - .036));
  float pespunte = 1. - smoothstep(0., 1.2 * fwS, abs(vShort - .007));
  float bajo = 1. - smoothstep(0., 1.3 * max(fwidth(vFib), 2e-4), abs(vFib - .017));   // pespunte del bajo (vFib = m hasta el borde)
  diffuseColor.rgb *= (1. + .12 * banda) * (1. - .55 * costura) * (1. - .35 * pespunte * banda) * (1. - .5 * bajo);
#ifdef FRUNCIDO
  float cx = abs(vRest.x) / uEsc; diffuseColor.rgb *= 1. - .5 * (1. - banda) * (1. - smoothstep(0., 1.4 * max(fwidth(cx), 2e-4), cx)); // costura central
#endif
}
#endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, .86, enShort);
#ifdef ROPA
roughnessFactor = mix(.86, .84, banda);                          // v252: tela mate (con .62 la cinturilla sacaba un brillo claro)
#endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 Vv = normalize(vViewPosition);
  float ndv = clamp(dot(normal, Vv), 0., 1.);
  float fr = pow(1. - ndv, 3.);
#if defined(LUZ) && !defined(ROPA)
  diffuseColor.rgb *= mix(.66, 1., smoothstep(.05, .8, ndv));     // los costados se oscurecen: brazos y piernas se leen redondos con luz de frente
#endif
  float arriba = clamp(normal.y * .5 + .55, 0., 1.);
  totalEmissiveRadiance += uRim * fr * uRimFuerza * (.25 + .75 * arriba) * (1. - .7 * enShort);
  totalEmissiveRadiance += vec3(.9, .92, .96) * pow(1. - ndv, 1.6) * .02 * (1. - enShort); // satinado
#if defined(ROPA) && defined(FRUNCIDO)
  {
    // v250 (referencia): cinturilla elástica fruncida, pliegues verticales finos (~1,3 cm) solo en la banda
    float ang = atan(vRest.x, vRest.z);
    float ola = sin(ang * 92. + 2.2 * sin(ang * 11.) + 1.3 * sin(ang * 27.));
    float gomas = .75 + .25 * cos(vShort * 6.2831 * 95.);           // hilos de goma a lo largo de la pretina
    float hh = (.5 + .5 * ola) * gomas * banda * .0008 * uEsc;
    vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
    vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
    vec3 gr = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2);
    normal = normalize(abs(det) * normal - gr);
    diffuseColor.rgb *= 1. - .22 * banda * (.5 - .5 * ola);
  }
#endif
#ifdef ROPA
  totalEmissiveRadiance += vec3(.5, .53, .6) * pow(1. - ndv, 2.) * .12 * arriba;          // brillo de tejido en los pliegues
#endif
#if defined(PREMIUM)
#ifndef ROPA
  float k = encendido(vNormalMapUv) * (1. - enShort) * smoothstep(.02, .24, 1. - pin.b / max(pin.r, .01)); // hacia manos, pies y cuello la pintura se vuelve gris: ahí se apaga
  if (k > .002) {
    // el músculo que trabaja: su pintura con el volumen del relieve y la luz del gimnasio, y la orilla de la silueta encendida (halo del bloom)
    float roja = smoothstep(.02, .30, (pin.r - pin.g) / max(pin.r, .02));       // 1 en la fibra, 0 en tendones y piel
    float vol = mix(.60, 1.06, smoothstep(.05, .95, ndv)) * (.86 + .20 * arriba);
#ifdef LUZ
    vol *= mix(.62, 1., smoothstep(.1, .9, vLuz.x));
#endif
    vec3 il = pin * vol * (.94 + .14 * uPulso * roja);
    il = mix(il, il * vec3(1.06, .86, .74), .5 * uPulso * roja);                  // al contraer, un poco más encendido
    float sil = pow(1. - ndv, 3.6);
    vec3 luz = sinACES(min(il, vec3(.95))) + vec3(5.2, .74, .13) * sil * mix(.2, 1., roja);
    diffuseColor.rgb *= 1. - k; totalEmissiveRadiance = mix(totalEmissiveRadiance, luz, k);
    roughnessFactor = mix(roughnessFactor, .62, k); metalnessFactor = 0.;
  }
#endif
#elif defined(FIBRA_ROJA)
  float k = vInt; vec3 c = vCol;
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
  float k = vInt; vec3 c = vCol;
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
  m.customProgramCacheKey = () => 'lode-piel-avatar-v6' + (geo && geo.attributes.luz ? 'l' : '') + (mascara ? 'm' : '') + (fibra ? 'f' : '') + (premium ? 'p' : '') + (ropa ? 'r' : '') + (ropa && cfg.fruncido ? 'z' : '');
  m.userData.u = u;
  return m;
}
