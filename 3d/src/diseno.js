// v260 · Diseño del equipo: texturas y sombreado de cada material, remates (tornillos, tapas, vivos, costuras) y piezas de
// catálogo (barra, disco, mancuerna, poleas, manerales, bancos). Reglas:
//   · la pieza que toca el cuerpo conserva sus medidas; lo añadido lleva userData.adorno y la revisión no lo mira
//   · nada de imágenes externas: todo es geometría y dibujo de la propia app
//   · lo que no se mueve se funde en una malla por material (fundirFijo): más detalle con menos llamadas de dibujo
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- sombreado por cara: aCara = (u, v) en metros desde el centro de la cara y sus medias medidas ---------- */
const TROZO = {
  // tubo de acero pintado: agujeros de ajuste en los postes, canto que coge la luz y antideslizante en las plataformas
  marco: `
  if (abs(vCara.z) > 1e-4) {
    vec2 mm = abs(vCara.zw); vec2 eB = mm - abs(vCara.xy); float corta = min(mm.x, mm.y), larga = max(mm.x, mm.y), bo = min(eB.x, eB.y);
    float fz = fwidth(vCara.x) + fwidth(vCara.y);
    if (corta > .028 && corta < .046 && larga > .42) {
      vec2 q = mm.y > mm.x ? vCara.xy : vCara.yx; float s = mod(q.y, .1) - .05, r = length(vec2(q.x, s));
      float ag = 1. - smoothstep(.0105 - fz, .0105 + fz, r), ar = (1. - smoothstep(.0145 - fz, .0145 + fz, r)) * (1. - ag), dentro = step(.05, larga - abs(q.y));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.0025), ag * dentro); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21, .22, .24), ar * dentro * .8); lodeR -= ar * dentro * .12; lodeR += ag * dentro * .5;
    }
    if (vCara.z < 0.) { // plataforma: rombos en relieve
      vec2 q = mat2(.7071, -.7071, .7071, .7071) * vCara.xy / .021; vec2 c = floor(q), f = fract(q) - .5; if (mod(c.x + c.y, 2.) > .5) f = f.yx;
      float t = 1. - smoothstep(.16, .16 + fz * 60., length(f * vec2(.42, 1.9))); float m = smoothstep(.012, .016, bo) * (1. - smoothstep(.25, .7, fz * 60.));
      diffuseColor.rgb += t * m * vec3(.05, .053, .06); lodeR -= t * m * .16;
    }
    diffuseColor.rgb += (1. - smoothstep(0., .005, bo)) * .018;
  }`,
  // acolchado: costura a 2,2 cm del borde y costuras cruzadas en las piezas largas
  tapiz: `
  if (abs(vCara.z) > 1e-4) {
    vec2 mm = abs(vCara.zw); vec2 eB = mm - abs(vCara.xy); float corta = min(mm.x, mm.y), larga = max(mm.x, mm.y);
    float fz = fwidth(vCara.x) + fwidth(vCara.y);
    if (corta > .055) {
      float bo = min(eB.x, eB.y), c = eB.x < eB.y ? vCara.y : vCara.x, d = abs(bo - .022);
      vec2 q = mm.y > mm.x ? vCara.xy : vCara.yx;
      if (larga > .3) { float paso = larga * 2. / floor(larga * 2. / .3 + .5), s = abs(mod(q.y + larga, paso)); s = min(s, paso - s); if (abs(q.y) < larga - .06 && s < d && bo > .022) { d = s; c = q.x; } }
      float su = 1. - smoothstep(0., .0055 + fz, d), hi = (1. - smoothstep(.0009, .0011 + fz, abs(d - .0028))) * step(.38, fract(c / .012)) * (1. - smoothstep(.002, .006, fz));
      diffuseColor.rgb *= 1. - .62 * su; diffuseColor.rgb += hi * vec3(.10, .105, .115); lodeR += su * .15;
    }
    vec2 g = vCara.xy * 420.; float gr = sin(g.x + sin(g.y * .7) * 1.7) * sin(g.y + sin(g.x * .6) * 1.7); lodeR += gr * .05 * (1. - smoothstep(.001, .004, fz));
  }`,
  // placa de la pila: agujero del pasador al centro y dos ranuras
  placa: `
  if (abs(vCara.z) > 1e-4) {
    vec2 mm = abs(vCara.zw); float fz = fwidth(vCara.x) + fwidth(vCara.y);
    if (mm.y < .02 && mm.x > .1) {
      float r = length(vCara.xy), ag = 1. - smoothstep(.0052 - fz, .0052 + fz, r), ar = (1. - smoothstep(.0085 - fz, .0085 + fz, r)) * (1. - ag);
      float ra = (1. - smoothstep(.0015, .0015 + fz, abs(abs(vCara.x) - .125)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.002), max(ag, ra * .8)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3), ar * .8);
      diffuseColor.rgb += (1. - smoothstep(0., .0025 + fz * .5, mm.y - abs(vCara.y))) * .05;
    }
  }`
};
function conDetalle(m, tipo) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCara;\nvarying vec4 vCara;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCara = aCara;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vCara;\nfloat lodeR = 0.;')
      .replace('#include <color_fragment>', '#include <color_fragment>' + TROZO[tipo])
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + lodeR, .08, 1.);');
  };
  m.customProgramCacheKey = () => 'lode-' + tipo;
  return m;
}

/* ---------- dibujos propios ---------- */
const LETRA = '"Unbounded", "Montserrat", -apple-system, "SF Pro Display", "Segoe UI", system-ui, sans-serif';
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texturaMoleta() { // grafilado: rombos
  const n = 64, c = lienzo(n, n), x = c.getContext('2d'), im = x.createImageData(n, n), alt = (i, j) => { const a = ((i + j) / 16) % 1, b = ((i - j + 640) / 16) % 1; return Math.min(1, 2.2 * Math.min(Math.abs(a - 0.5), Math.abs(b - 0.5)) * 2); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const dx = (alt(i + 1, j) - alt(i - 1 + n, j)) * 0.9, dy = (alt(i, j + 1) - alt(i, j - 1 + n)) * 0.9, L = Math.hypot(dx, dy, 1), k = (j * n + i) * 4;
    im.data[k] = 127.5 - 127.5 * dx / L; im.data[k + 1] = 127.5 - 127.5 * dy / L; im.data[k + 2] = 127.5 + 127.5 / L; im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function texturaTrenza() { // cuerda trenzada
  const c = lienzo(32, 64), x = c.getContext('2d'); x.fillStyle = '#17181b'; x.fillRect(0, 0, 32, 64); x.lineWidth = 7;
  for (let k = -2; k < 6; k++) { x.strokeStyle = k % 2 ? '#34373d' : '#24262b'; x.beginPath(); x.moveTo(-4, k * 16); x.lineTo(20, k * 16 + 16); x.stroke(); x.strokeStyle = k % 2 ? '#2b2d33' : '#3b3e45'; x.beginPath(); x.moveTo(36, k * 16); x.lineTo(12, k * 16 + 16); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function texturaLogo() {
  const c = lienzo(512, 128), x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 84px ' + LETRA;
  try { x.letterSpacing = '14px'; } catch (e) { /* Safari viejo */ }
  x.fillText('LODE', 262, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function crearMateriales() {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const m = {
    acero: S({ color: 0xd9dde3, metalness: 1, roughness: 0.22 }),
    aceroMate: S({ color: 0x9aa0a8, metalness: 1, roughness: 0.46 }),
    moleta: S({ color: 0xaab0b9, metalness: 1, roughness: 0.42, normalMap: texturaMoleta(), normalScale: new THREE.Vector2(0.9, 0.9) }),
    disco: S({ color: 0xffffff, metalness: 0.2, roughness: 0.56 }),
    marco: conDetalle(S({ color: 0x23252b, metalness: 0.55, roughness: 0.4 }), 'marco'),
    tapiz: conDetalle(S({ color: 0x1b1c20, metalness: 0, roughness: 0.56 }), 'tapiz'),
    vivo: S({ color: 0x4a4e57, metalness: 0.1, roughness: 0.5 }),
    goma: S({ color: 0x0f1012, metalness: 0, roughness: 0.86 }),
    placa: conDetalle(S({ color: 0x24262b, metalness: 0.6, roughness: 0.42 }), 'placa'),
    cable: S({ color: 0x0c0c0d, metalness: 0.3, roughness: 0.6 }),
    trenza: S({ color: 0xffffff, metalness: 0, roughness: 0.85, map: texturaTrenza() }),
    logo: new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 0.2, roughness: 0.5, map: texturaLogo(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    acento: S({ color: 0x2b5fe0, metalness: 0.25, roughness: 0.42 }),
    pin: S({ color: 0xff6a2a, metalness: 0.4, roughness: 0.35, emissive: 0xff5a1a, emissiveIntensity: 1.4 })
  };
  m.hierro = S({ color: 0x1d1e22, metalness: 0.45, roughness: 0.52 });
  for (const k in m) m[k].userData.lode = k;
  return m;
}
export function liberarMateriales(m) { for (const k in m) { for (const t of ['map', 'normalMap']) if (m[k][t]) m[k][t].dispose(); m[k].dispose(); } }

/* ---------- geometrías ---------- */
export function geoCaja(w, h, d, r = 0.01, seg = 2) {
  const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  const P = g.attributes.position, n = P.count, a = new Float32Array(n * 4), porCara = n / 6, D = [w, h, d], menor = Math.min(w, h, d);
  for (let i = 0; i < n; i++) {
    const s = Math.floor(i / porCara) >> 1, [iu, iv] = s === 0 ? [2, 1] : s === 1 ? [0, 2] : [0, 1], p = [P.getX(i), P.getY(i), P.getZ(i)];
    const plancha = D[s] === menor && menor <= 0.06 && D[iu] >= 0.17 && D[iv] >= 0.17;
    a[i * 4] = p[iu]; a[i * 4 + 1] = p[iv]; a[i * 4 + 2] = D[iu] / 2 * (plancha ? -1 : 1); a[i * 4 + 3] = D[iv] / 2;
  }
  g.setAttribute('aCara', new THREE.BufferAttribute(a, 4));
  return g;
}
// perfil [radio, posición] girado alrededor de X (o de Y con «y»)
export function torno(perfil, seg = 24, y = false) {
  const g = new THREE.LatheGeometry(perfil.map(([r, x]) => new THREE.Vector2(Math.max(0, r), x)), seg);
  return y ? g : g.rotateZ(-Math.PI / 2);
}
export function cilindro(a, b, r, r2 = r, seg = 12) { // entre dos puntos
  const g = new THREE.CylinderGeometry(r2, r, a.distanceTo(b), seg);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
export function tuboCurvo(puntos, r, seg = 24, rad = 10, cerrado = false, tension = 0.5) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos, cerrado, 'catmullrom', tension), seg, r, rad, cerrado);
}
const uvEscala = (g, u, v) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; };
export const uvMoleta = (g, r, largo) => uvEscala(g, Math.max(1, Math.round(2 * Math.PI * r / 0.012)), largo / 0.012);

/* ---------- unir piezas por material ---------- */
const NORMAL = ['position', 'normal', 'uv', 'aCara'];
function normalizar(g) {
  let o = g.index ? g.toNonIndexed() : g.clone();
  const n = o.attributes.position.count;
  if (!o.attributes.normal) o.computeVertexNormals();
  if (!o.attributes.uv) o.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!o.attributes.aCara) o.setAttribute('aCara', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  for (const k of Object.keys(o.attributes)) if (!NORMAL.includes(k)) o.deleteAttribute(k);
  o.morphAttributes = {}; o.groups = [];
  return o;
}
export const adorno = (o) => { o.traverse((x) => { x.userData.adorno = true; }); return o; };
// piezas: [[geometría, material], …] → grupo con una malla por material
export function fundir(piezas, comoAdorno = true) {
  const por = new Map(), g = new THREE.Group();
  for (const [geo, mat] of piezas) { if (!geo) continue; if (!por.has(mat)) por.set(mat, []); por.get(mat).push(normalizar(geo)); geo.dispose(); }
  for (const [mat, l] of por) { const m = new THREE.Mesh(l.length > 1 ? mergeGeometries(l) : l[0], mat); if (l.length > 1) l.forEach((x) => x.dispose()); g.add(m); }
  return comoAdorno ? adorno(g) : g;
}
// las mallas quietas de un montaje se dibujan fundidas (una por material); las originales siguen en la escena, sin dibujarse, para la
// revisión, los toques y el apoyo del cuerpo
export function fundirFijo(raiz, excepto) {
  raiz.updateMatrixWorld(true);
  const inv = raiz.matrixWorld.clone().invert(), por = new Map(), usadas = [];
  raiz.traverse((x) => {
    if (!x.isMesh || x.isInstancedMesh || !x.visible || x.userData.oculto || (excepto && excepto.has(x)) || Array.isArray(x.material)) return;
    let v = true; for (let q = x.parent; q && q !== raiz.parent; q = q.parent) if (!q.visible) v = false;
    if (!v) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, x.matrixWorld), g = normalizar(x.geometry); g.applyMatrix4(m);
    if (m.determinant() < 0) { const P = g.attributes; for (const k in P) { const a = P[k], s = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let c = 0; c < s; c++) { const t = a.array[(i + 1) * s + c]; a.array[(i + 1) * s + c] = a.array[(i + 2) * s + c]; a.array[(i + 2) * s + c] = t; } } }
    if (!por.has(x.material)) por.set(x.material, []);
    por.get(x.material).push(g); usadas.push(x);
  });
  const grupo = new THREE.Group(); grupo.userData.fundido = true;
  for (const [mat, l] of por) { const g = mergeGeometries(l); l.forEach((x) => x.dispose()); const m = new THREE.Mesh(g, mat); if (mat.transparent) m.renderOrder = 1; grupo.add(m); }
  adorno(grupo);
  usadas.forEach((x) => x.layers.set(1));
  return grupo;
}

/* ---------- remates automáticos de las cajas ---------- */
const TORNILLO = () => { const g = new THREE.CylinderGeometry(0.0085, 0.0085, 0.007, 6); return g; };
function tornillo(p, n) { return TORNILLO().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)).translate(p.x, p.y, p.z); }
function vivoDe(w, h, d) { // cordón alrededor del canto de un acolchado, a media altura
  const D = [w, h, d], i = D.indexOf(Math.min(...D)), [a, b] = i === 0 ? [2, 1] : i === 1 ? [0, 2] : [0, 1];
  const A = D[a] / 2 - 0.0015, B = D[b] / 2 - 0.0015, r = Math.min(0.026, A * 0.6, B * 0.6), P = [];
  for (const [sa, sb, g0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let k = 0; k <= 4; k++) { const g = (g0 + k * 22.5) * Math.PI / 180, c = [0, 0, 0]; c[a] = sa * (A - r) + Math.cos(g) * r; c[b] = sb * (B - r) + Math.sin(g) * r; P.push(V(...c)); }
  const curva = new THREE.CurvePath(); for (let k = 0; k < P.length; k++) curva.add(new THREE.LineCurve3(P[k], P[(k + 1) % P.length]));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true, 'catmullrom', 0.02), 60, 0.0032, 5, true);
}
// remates de una caja de «mat» con sus medidas; y0 = altura de su centro si está derecha (null si no se sabe)
export function rematar(m, mats, mat, w, h, d, y0) {
  const D = [w, h, d], orden = [...D].sort((a, b) => a - b), pz = [];
  if (mat === 'tapiz') {
    if (orden[0] >= 0.03 && orden[0] <= 0.13 && orden[1] >= 0.09) pz.push([vivoDe(w, h, d), mats.vivo]);
  } else if (mat === 'marco') {
    const tubo = orden[1] <= 0.105 && orden[2] >= 0.24, L = D.indexOf(orden[2]);
    if (tubo && L === 1) { // poste: tapa arriba y tornillos en los dos extremos
      const t = geoCaja(w + 0.005, 0.014, d + 0.005, 0.005, 1); t.translate(0, h / 2 + 0.002, 0); pz.push([t, mats.goma]);
      for (const s of [1, -1]) for (const e of h > 0.5 ? [1, -1] : [-1]) for (const k of [0.035, 0.075]) pz.push([tornillo(V(s * w / 2, e * (h / 2 - k), 0), V(s, 0, 0)), mats.acero]);
    } else if (tubo) { // travesaño: tapas de goma en las puntas (más gruesas si va en el suelo)
      const suelo = y0 != null && y0 < 0.07, e = suelo ? 0.05 : 0.016, k = suelo ? 0.007 : 0.004;
      for (const s of [1, -1]) { const q = [w + k, h + k, d + k]; q[L] = e; const t = geoCaja(...q, 0.006, 1), c = [0, 0, 0]; c[L] = s * (D[L] / 2 - e / 2 + 0.003); if (suelo) c[1] = 0.002; t.translate(...c); pz.push([t, mats.goma]); }
    }
    // bloque bajo un asiento → pedestal: columna con cartelas, casquillo de ajuste con pomo y pletina arriba
    if (!tubo && h >= 0.28 && h <= 0.6 && w <= 0.36 && w >= 0.18 && d >= 0.18 && y0 != null && Math.abs(y0 - h / 2) < 0.02) {
      const a = Math.min(0.1, w * 0.42), b = -h / 2;
      pz.push([geoCaja(a, h - 0.03, a * 1.15, 0.01).translate(0, 0, 0), mats.marco], [geoCaja(a + 0.024, h * 0.32, a * 1.15 + 0.024, 0.008).translate(0, b + h * 0.62, 0), mats.goma],
        [geoCaja(w * 0.96, 0.014, d * 0.96, 0.005, 1).translate(0, h / 2 - 0.008, 0), mats.marco], [geoCaja(w * 0.9, 0.012, d * 0.9, 0.005, 1).translate(0, b + 0.05, 0), mats.marco]);
      for (const s of [1, -1]) { const e = new THREE.Shape(); e.moveTo(0, 0); e.lineTo(d * 0.42 - a * 0.57, 0); e.lineTo(0, h * 0.3); e.closePath(); pz.push([new THREE.ExtrudeGeometry(e, { depth: 0.008, bevelEnabled: false }).rotateY(-s * Math.PI / 2).translate(s * 0.004, b + 0.055, s * a * 0.57), mats.marco]); }
      pz.push([torno([[0, 0], [0.008, 0], [0.008, 0.02], [0.02, 0.022], [0.022, 0.03], [0.02, 0.044], [0, 0.046]], 18).translate(a / 2 + 0.01, b + h * 0.62, 0), mats.acento]);
      m.userData.oculto = true;
    }
    // placa de suelo ancha → bastidor de tubo con patas de goma (dos largueros si es muy ancha; si no, una viga central)
    if (!tubo && h <= 0.05 && y0 != null && y0 <= 0.03 && Math.min(w, d) >= 0.24 && Math.max(w, d) >= 0.36) {
      const largoZ = d >= w * 0.9, A = largoZ ? w : d, Lg = largoZ ? d : w, t = 0.06, al = h + 0.012, pon = (x, z, sx, sz, mt, dy = 0) => { const q = geoCaja(largoZ ? sx : sz, mt === mats.goma ? al : h, largoZ ? sz : sx, 0.007, 1); q.translate(largoZ ? x : z, dy, largoZ ? z : x); pz.push([q, mt]); };
      const n = Lg > 1.3 ? 3 : 2;
      if (A >= 0.6) for (const s of [1, -1]) pon(s * (A / 2 - t / 2), 0, t, Lg, mats.marco); else pon(0, 0, 0.075, Lg, mats.marco);
      for (let i = 0; i < n; i++) { const z = (i / (n - 1) - 0.5) * (Lg - t); pon(0, z, A, t, mats.marco); for (const s of [1, -1]) pon(s * (A / 2 - 0.02), z, 0.046, t + 0.008, mats.goma, 0.001); }
      m.userData.oculto = true;
    }
  }
  if (pz.length) m.add(fundir(pz));
  if (m.userData.oculto) m.layers.set(1);
  return m;
}

/* ---------- cilindros sueltos: mangos con grafilado y tapas; rodillos de espuma con cantos redondos ---------- */
export function vestir(raiz, mats) {
  const l = []; raiz.traverse((x) => { if (x.isMesh && !x.userData.adorno && !x.userData.vestida && x.geometry && x.geometry.type === 'CylinderGeometry' && x.geometry.parameters) l.push(x); });
  for (const x of l) {
    const { radiusTop: r, radiusBottom: rb, height: h } = x.geometry.parameters; x.userData.vestida = true;
    if (Math.abs(r - rb) > 1e-6 || h === 1) continue;
    if (x.material === mats.acero && r >= 0.0144 && r <= 0.021 && h >= 0.09) {
      x.material = mats.moleta; uvMoleta(x.geometry, r, h);
      const pz = [];
      for (const s of [1, -1]) pz.push([torno([[0, h / 2 + 0.007], [r * 0.8, h / 2 + 0.007], [r + 0.0035, h / 2 + 0.002], [r + 0.0035, h / 2 - 0.008], [r, h / 2 - 0.01]].map(([a, b]) => [a, s * b]).sort((a, b) => a[1] - b[1]), 16, true), mats.goma]);
      if (h > 0.45) for (const s of [1, -1]) pz.push([torno([[r, -0.006], [r + 0.0012, -0.004], [r + 0.0012, 0.004], [r, 0.006]].map(([a, b]) => [a, b + s * h * 0.12]), 16, true), mats.acero]); // anillos de marca
      x.add(fundir(pz));
    } else if (x.material === mats.tapiz && r >= 0.025 && h >= 0.06) {
      const c = Math.min(0.018, r * 0.4), g = torno([[0, -h / 2], [r - c, -h / 2], [r - c * 0.3, -h / 2 + c * 0.3], [r, -h / 2 + c], [r, h / 2 - c], [r - c * 0.3, h / 2 - c * 0.3], [r - c, h / 2], [0, h / 2]], 28, true);
      g.type = 'CylinderGeometry'; g.parameters = x.geometry.parameters; x.geometry.dispose(); x.geometry = g;
      const pz = [];
      for (const s of [1, -1]) { pz.push([new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.006, 20).translate(0, s * (h / 2 + 0.002), 0), mats.acero]); pz.push([tornillo(V(0, s * (h / 2 + 0.007), 0), V(0, s, 0)), mats.marco]); }
      for (const s of [1, -1]) pz.push([new THREE.TorusGeometry(r - 0.0012, 0.0024, 5, 28).rotateX(Math.PI / 2).translate(0, s * (h / 2 - c - 0.004), 0), mats.vivo]);
      x.add(fundir(pz));
    }
  }
  return raiz;
}

/* ---------- letrero con el logo ---------- */
export function letrero(mats, ancho = 0.2) { return adorno(new THREE.Mesh(new THREE.PlaneGeometry(ancho, ancho / 4), mats.logo)); }

/* ---------- caras de los discos: «LODE» arriba y el peso abajo, en un atlas que se dibuja según hagan falta ---------- */
export class AtlasDiscos {
  constructor(n = 4, px = 256) {
    this.n = n; this.px = px; this.cv = lienzo(n * px, n * px); this.mapa = new Map(); this.sig = 0;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
  }
  arco(x, texto, cx, cy, r, centro, abajo) {
    x.save(); x.translate(cx, cy);
    const an = [...texto].map((c) => x.measureText(c).width + this.px * 0.012), tot = an.reduce((a, b) => a + b, 0);
    let a = centro + (abajo ? 1 : -1) * tot / 2 / r;
    [...texto].forEach((c, i) => { const m = an[i] / 2 / r; a += (abajo ? -1 : 1) * m; x.save(); x.rotate(a); x.translate(0, -r); if (abajo) x.rotate(Math.PI); x.fillText(c, 0, 0); x.restore(); a += (abajo ? -1 : 1) * m; });
    x.restore();
  }
  celda(kg, unidad, oscuro) {
    const k = kg + unidad + (oscuro ? 'n' : 'b'); if (this.mapa.has(k)) return this.mapa.get(k);
    const i = this.sig++ % (this.n * this.n); for (const [q, v] of this.mapa) if (v === i) this.mapa.delete(q);
    const x = this.cv.getContext('2d'), P = this.px, cx = (i % this.n) * P, cy = Math.floor(i / this.n) * P, c = P / 2;
    x.clearRect(cx, cy, P, P); x.fillStyle = x.strokeStyle = oscuro ? '#17181b' : '#f2f4f8'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '800 ' + P * 0.135 + 'px ' + LETRA; this.arco(x, 'LODE', cx + c, cy + c, P * 0.335, 0, false);
    const t = String(kg).replace('.', ','); x.font = '800 ' + P * 0.15 + 'px ' + LETRA; this.arco(x, t + ' ' + unidad.toUpperCase(), cx + c, cy + c, P * 0.335, Math.PI, true);
    x.lineWidth = P * 0.012; for (const a of [0, Math.PI]) { x.beginPath(); x.arc(cx + c, cy + c, P * 0.335, a - 0.32, a + 0.32); x.stroke(); }
    this.tex.needsUpdate = true; this.mapa.set(k, i); return i;
  }
  dispose() { this.tex.dispose(); }
}
// aros planos en las dos caras del disco unitario (radio 1, grosor 1, eje X), con UV de la celda
export function geoCaras() {
  const l = [1, -1].map((s) => { const g = new THREE.RingGeometry(0.3, 0.86, 40, 1).rotateY(s * Math.PI / 2).translate(s * 0.29, 0, 0), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5 - s * p.getZ(i) / 2, 0.5 + p.getY(i) / 2); return g; });
  return mergeGeometries(l);
}
export function materialCaras(atlas) {
  const m = new THREE.MeshStandardMaterial({ map: atlas.tex, transparent: true, depthWrite: false, metalness: 0.1, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCelda;\nvarying float vA;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (uv + vec2(mod(aCelda.x, ' + atlas.n + '.), ' + (atlas.n - 1) + '. - floor(aCelda.x / ' + atlas.n + '.))) / ' + atlas.n + '.;\nvA = aCelda.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vA;');
  };
  m.customProgramCacheKey = () => 'lode-caras' + atlas.n;
  return m;
}
// número en la tapa de una mancuerna
export function tapaNumero() {
  const cv = lienzo(128, 128), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, metalness: 0.1, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
  return { mat, poner(t) { const x = cv.getContext('2d'); x.clearRect(0, 0, 128, 128); x.fillStyle = '#f2f4f8'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 ' + (t.length > 3 ? 40 : t.length > 2 ? 52 : 64) + 'px ' + LETRA; x.fillText(t, 64, 68); tex.needsUpdate = true; }, dispose() { tex.dispose(); mat.dispose(); } };
}
