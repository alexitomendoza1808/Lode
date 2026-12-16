import * as THREE from 'three';

const N = 22; // 21 músculos + «ninguno»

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
export function materialPielAvatar(normalMap, cfg = {}) {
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
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float _musculo; attribute float _fibra; attribute float _short;
uniform float uInt[${N}]; uniform vec3 uCol[${N}];
varying float vInt; varying vec3 vCol; varying float vFib; varying float vShort;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ int i = int(_musculo + .5); vInt = uInt[i]; vCol = uCol[i]; vFib = _fibra; vShort = _short; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vInt; varying vec3 vCol; varying float vFib; varying float vShort;
uniform float uPulso; uniform vec3 uRim; uniform float uRimFuerza; uniform vec3 uShort;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float enShort = smoothstep(-.004, .004, vShort);
diffuseColor.rgb = mix(diffuseColor.rgb, uShort, enShort);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, .86, enShort);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 Vv = normalize(vViewPosition);
  float ndv = clamp(dot(normal, Vv), 0., 1.);
  float fr = pow(1. - ndv, 3.);
  float arriba = clamp(normal.y * .5 + .55, 0., 1.);
  totalEmissiveRadiance += uRim * fr * uRimFuerza * (.25 + .75 * arriba) * (1. - .7 * enShort);
  totalEmissiveRadiance += vec3(.9, .92, .96) * pow(1. - ndv, 1.6) * .06 * (1. - enShort); // satinado
  float k = vInt * (1. - .85 * enShort);
  if (k > .002) {
    vec3 c = vCol;
    float rim = pow(1. - ndv, 2.2);
    float pul = .58 + .42 * uPulso;
#ifdef FIBRA_ROJA
    // prueba avatar 2: estrías rojas más finas sobre un rojo oscuro, sin halo rosado (ver 3d/avatar2-prueba/NOTAS.md)
    float f = .5 + .5 * sin(vFib * 6.2831 * 120.);
    f = smoothstep(.72, 1., f); f *= f;
    vec3 e = vec3(.35, .03, .02) + vec3(1., .16, .06) * f + vec3(1., .25, .12) * rim * .9;
    totalEmissiveRadiance += e * k * pul * 2.4;
#else
    float f = .5 + .5 * sin(vFib * 6.2831 * 55.);
    f = smoothstep(.6, 1., f);
    vec3 nucleo = mix(c, vec3(1., .5, .78), .5);
    vec3 e = c * .95 + nucleo * f * 1.0 + vec3(1., .72, .92) * rim * 2.2;
    totalEmissiveRadiance += e * k * pul * 2.1;
#endif
    diffuseColor.rgb = mix(diffuseColor.rgb, c * .25, k * .8);
  }
}`);
  };
  if (cfg.fibraRoja) m.defines = { FIBRA_ROJA: '' }; // solo la prueba del avatar 2 lo activa (avatar2.config.json → piel.fibraRoja)
  m.customProgramCacheKey = () => 'lode-piel-avatar-v1' + (cfg.fibraRoja ? '-roja' : '');
  m.userData.u = u;
  return m;
}
