// LODE · el gimnasio de fondo de la caminata (v260): sala equipada a un lado del pasillo (rack de fuerza, mancuernero, torre de
// poleas, jalón, banco, discos, cinta…), pared con espejo y luces, y piso de losetas. Todo va fundido en una sola malla con color,
// metal y rugosidad por vértice (una llamada de dibujo) y solo se dibuja mientras el avatar camina. Aparece y desaparece deshaciéndose.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
// color (lineal), metal, rugosidad, luz propia
const T = {
  marco: [0.030, 0.033, 0.042, 0.55, 0.42, 0], marcoAzul: [0.035, 0.085, 0.30, 0.35, 0.42, 0], acero: [0.62, 0.65, 0.70, 1, 0.30, 0], mate: [0.24, 0.26, 0.30, 1, 0.5, 0], goma: [0.010, 0.0105, 0.013, 0, 0.8, 0],
  tapiz: [0.020, 0.021, 0.026, 0, 0.55, 0], placa: [0.045, 0.048, 0.058, 0.6, 0.45, 0], pared: [0.036, 0.039, 0.052, 0, 0.92, 0], listón: [0.024, 0.026, 0.035, 0.1, 0.8, 0], espejo: [0.55, 0.60, 0.68, 1, 0.12, 0],
  luz: [0.75, 0.86, 1.0, 0, 1, 1], azul: [0.10, 0.28, 1.0, 0, 1, 0.9], rojo: [0.42, 0.030, 0.030, 0.1, 0.55, 0], amarillo: [0.62, 0.36, 0.02, 0.1, 0.55, 0], verde: [0.03, 0.22, 0.09, 0.1, 0.55, 0], azulD: [0.03, 0.10, 0.42, 0.1, 0.55, 0], naranja: [1.0, 0.25, 0.04, 0, 0.5, 0.7]
};

function taller() {
  const l = [];
  const meter = (g, tono, m) => {
    const o = g.index ? g.toNonIndexed() : g; if (m) o.applyMatrix4(m); const n = o.attributes.position.count, t = T[tono], c = new Float32Array(n * 3), k = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c.set([t[0], t[1], t[2]], i * 3); k.set([t[3], t[4], t[5]], i * 3); }
    o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.setAttribute('aMat', new THREE.BufferAttribute(k, 3)); o.deleteAttribute('uv'); l.push(o); if (o !== g) g.dispose();
  };
  let M = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  return {
    // x, y, z = centro; g = giro sobre el eje «e» en grados
    caja: (w, h, d, x, y, z, tono, g = 0, e = 'x') => { q.setFromAxisAngle(e === 'x' ? V(1, 0, 0) : e === 'y' ? Y : V(0, 0, 1), g * Math.PI / 180); meter(new THREE.BoxGeometry(w, h, d), tono, M.clone().multiply(new THREE.Matrix4().compose(V(x, y, z), q, V(1, 1, 1)))); },
    tubo: (a, b, r, tono, seg = 8, r2 = r) => { const p = V(...a), s = V(...b), L = p.distanceTo(s); q.setFromUnitVectors(Y, s.clone().sub(p).normalize()); meter(new THREE.CylinderGeometry(r2, r, L, seg), tono, M.clone().multiply(new THREE.Matrix4().compose(p.lerp(s, 0.5), q, V(1, 1, 1)))); },
    en: (x, y, z, giro = 0) => { M = new THREE.Matrix4().makeRotationY(giro * Math.PI / 180).setPosition(x, y, z); }, // a partir de aquí, todo respecto de este punto
    fin: () => { const g = mergeGeometries(l); l.forEach((x) => x.dispose()); return g; }
  };
}

// pieza: disco en el plano perpendicular a x
const disco = (t, x, y, z, d, g, tono) => { t.tubo([x - g / 2, y, z], [x + g / 2, y, z], d / 2, tono, 22); t.tubo([x - g / 2 - 0.002, y, z], [x + g / 2 + 0.002, y, z], d * 0.13, 'acero', 12); };
function barra(t, y, z, discos) {
  t.tubo([-0.66, y, z], [0.66, y, z], 0.014, 'mate', 10); for (const s of [1, -1]) { t.tubo([s * 0.66, y, z], [s * 1.07, y, z], 0.025, 'acero', 12); t.tubo([s * 0.64, y, z], [s * 0.66, y, z], 0.038, 'acero', 12); let x = 0.665; for (const [d, g, c] of discos) { disco(t, s * (x + g / 2), y, z, d, g, c); x += g + 0.002; } }
}
function rackFuerza(t) {
  for (const x of [-0.56, 0.56]) for (const z of [-0.5, 0.45]) { t.caja(0.075, 2.3, 0.075, x, 1.15, z, 'marco'); for (let y = 0.35; y < 2.1; y += 0.15) t.caja(0.079, 0.02, 0.02, x, y, z, 'goma'); }
  for (const x of [-0.56, 0.56]) { t.caja(0.075, 0.075, 1.1, x, 2.27, -0.02, 'marco'); t.caja(0.075, 0.06, 1.25, x, 0.03, -0.02, 'marco'); t.caja(0.06, 0.05, 0.9, x, 0.72, -0.02, 'marcoAzul'); t.caja(0.05, 0.07, 0.13, x, 1.24, 0.53, 'marcoAzul'); }
  for (const z of [-0.5, 0.45]) t.caja(1.05, 0.075, 0.075, 0, 2.27, z, 'marco'); t.tubo([-0.54, 2.18, 0.45], [0.54, 2.18, 0.45], 0.016, 'acero'); t.caja(1.05, 0.09, 0.02, 0, 2.0, -0.5, 'marcoAzul');
  barra(t, 1.3, 0.55, [[0.45, 0.05, 'rojo'], [0.45, 0.042, 'azulD'], [0.32, 0.03, 'goma']]);
  for (const s of [1, -1]) for (const y of [0.5, 0.95]) { t.tubo([s * 0.6, y, -0.5], [s * 0.86, y, -0.5], 0.022, 'acero'); disco(t, s * 0.68, y, -0.5, 0.45, 0.06, y > 0.7 ? 'amarillo' : 'goma'); disco(t, s * 0.75, y, -0.5, 0.42, 0.05, 'goma'); }
}
function mancuernero(t) {
  const L = 2.3; for (const s of [1, -1]) { t.caja(0.07, 1.2, 0.08, s * (L / 2 - 0.12), 0.6, -0.18, 'marco'); t.caja(0.07, 0.07, 0.72, s * (L / 2 - 0.12), 0.035, 0, 'marco'); }
  [[0.98, -0.12, 0.052], [0.64, 0.0, 0.064], [0.3, 0.12, 0.078]].forEach(([y, z, r], f) => { for (const d of [-0.1, 0.1]) t.caja(L, 0.05, 0.06, 0, y - 0.05, z + d, f === 1 ? 'marco' : 'marco', 22); const n = 9 - f * 1; for (let i = 0; i < n; i++) { const x = -L / 2 + 0.14 + i * ((L - 0.28) / (n - 1)); t.tubo([x, y + r + 0.0, z - 0.14], [x, y + r + 0.02, z + 0.16], 0.014, 'acero', 8); for (const s of [-1, 1]) { t.tubo([x, y + r + 0.01 + s * 0.006, z + s * 0.055], [x, y + r + 0.01 + s * 0.014, z + s * (0.115 + r * 0.45)], r, 'goma', 14); t.tubo([x, y + r + 0.01 + s * 0.014, z + s * (0.115 + r * 0.45)], [x, y + r + 0.01 + s * 0.014, z + s * (0.118 + r * 0.45)], r * 0.45, 'mate', 12); } } });
}
function pilaPesas(t, x, z, n = 16) { for (let i = 0; i < n; i++) t.caja(0.3, 0.026, 0.14, x, 0.12 + i * 0.031, z, 'placa'); for (const s of [1, -1]) t.tubo([x + s * 0.09, 0.05, z], [x + s * 0.09, 2.0, z], 0.009, 'acero', 6); t.caja(0.03, 0.02, 0.03, x + 0.1, 0.35, z + 0.08, 'naranja'); }
function poleas(t) { // torre doble de poleas
  for (const s of [1, -1]) {
    t.caja(0.08, 2.25, 0.09, s * 0.95, 1.12, -0.14, 'marco'); t.caja(0.08, 2.25, 0.09, s * 0.95, 1.12, 0.2, 'marco'); t.caja(0.5, 0.06, 0.6, s * 0.95, 0.03, 0.03, 'marco'); pilaPesas(t, s * 0.95, 0.03); t.caja(0.02, 1.5, 0.22, s * 1.14, 1.0, 0.03, 'listón');
    t.tubo([s * 0.74, 0.1, 0.2], [s * 0.74, 2.2, 0.2], 0.022, 'acero', 10); t.caja(0.1, 0.16, 0.1, s * 0.74, s > 0 ? 1.75 : 1.1, 0.2, 'marcoAzul'); t.tubo([s * 0.7, s > 0 ? 1.7 : 1.05, 0.27], [s * 0.76, s > 0 ? 1.7 : 1.05, 0.27], 0.045, 'goma', 14); t.tubo([s * 0.73, s > 0 ? 1.68 : 1.03, 0.3], [s * 0.7, s > 0 ? 1.36 : 0.72, 0.3], 0.004, 'goma', 5); t.tubo([s * 0.64, s > 0 ? 1.34 : 0.7, 0.3], [s * 0.76, s > 0 ? 1.34 : 0.7, 0.3], 0.015, 'acero');
  }
  t.caja(2.0, 0.1, 0.09, 0, 2.27, 0.03, 'marco'); t.tubo([-0.55, 2.16, 0.1], [0.55, 2.16, 0.1], 0.016, 'acero');
}
function jalon(t) { // jalón al pecho
  t.caja(0.09, 2.2, 0.1, 0, 1.1, -0.5, 'marco'); t.caja(0.5, 0.06, 0.12, 0, 0.03, -0.5, 'marco'); t.caja(0.08, 0.06, 1.35, 0, 0.03, 0.1, 'marco'); t.caja(0.08, 0.09, 0.95, 0, 2.2, -0.08, 'marco', -6); t.caja(0.08, 0.5, 0.08, 0, 0.28, 0.35, 'marco');
  t.caja(0.32, 0.08, 0.38, 0, 0.55, 0.3, 'tapiz'); t.caja(0.05, 0.3, 0.05, 0, 0.72, 0.62, 'marco'); t.tubo([-0.24, 0.8, 0.6], [0.24, 0.8, 0.6], 0.06, 'tapiz', 14); pilaPesas(t, 0, -0.72, 17); t.tubo([0, 2.15, 0.36], [0, 1.82, 0.36], 0.004, 'goma', 5);
  t.tubo([-0.4, 1.8, 0.36], [0.4, 1.8, 0.36], 0.015, 'acero'); for (const s of [1, -1]) t.tubo([s * 0.4, 1.8, 0.36], [s * 0.58, 1.72, 0.36], 0.018, 'goma'); t.tubo([-0.03, 2.13, 0.36], [0.03, 2.13, 0.36], 0.055, 'goma', 14);
}
function bancoPress(t) {
  t.caja(0.3, 0.09, 1.2, 0, 0.42, 0.15, 'tapiz'); t.caja(0.08, 0.06, 1.1, 0, 0.35, 0.15, 'marcoAzul'); for (const z of [-0.3, 0.6]) { t.caja(0.07, 0.34, 0.07, 0, 0.18, z, 'marco'); t.caja(0.5, 0.05, 0.07, 0, 0.025, z, 'marco'); }
  for (const s of [1, -1]) { t.caja(0.07, 1.15, 0.07, s * 0.55, 0.57, -0.5, 'marco'); t.caja(0.07, 0.05, 0.6, s * 0.55, 0.025, -0.45, 'marco'); t.caja(0.05, 0.06, 0.12, s * 0.55, 1.02, -0.43, 'marcoAzul'); } t.caja(1.05, 0.06, 0.06, 0, 0.3, -0.5, 'marco');
  barra(t, 1.07, -0.42, [[0.45, 0.05, 'azulD'], [0.35, 0.04, 'verde']]);
}
function arbolDiscos(t) { t.caja(0.55, 0.05, 0.6, 0, 0.025, 0, 'marco'); t.caja(0.08, 1.3, 0.08, 0, 0.65, 0, 'marco'); [[1.15, 0.3, 'goma'], [0.82, 0.4, 'verde'], [0.42, 0.45, 'rojo']].forEach(([y, d, c]) => { for (const s of [1, -1]) { t.tubo([0, y, 0], [s * 0.3, y, 0], 0.022, 'acero'); for (let i = 0; i < 3; i++) disco(t, s * (0.09 + i * 0.06), y, 0, d, 0.05, i === 1 ? 'goma' : c); } }); }
function cinta(t) { // cinta de correr
  t.caja(0.72, 0.12, 1.65, 0, 0.13, 0, 'marco'); t.caja(0.5, 0.02, 1.55, 0, 0.2, 0, 'goma'); for (const s of [1, -1]) { t.caja(0.06, 1.2, 0.08, s * 0.35, 0.75, 0.62, 'marco', -10); t.tubo([s * 0.35, 1.05, 0.66], [s * 0.35, 0.98, 0.2], 0.02, 'goma'); t.caja(0.1, 0.02, 1.55, s * 0.31, 0.205, 0, 'mate'); }
  t.caja(0.72, 0.34, 0.05, 0, 1.38, 0.76, 'marco', 24); t.caja(0.46, 0.22, 0.012, 0, 1.385, 0.73, 'azul', 24);
}
function balones(t) { for (const s of [1, -1]) t.caja(0.05, 1.5, 0.05, s * 0.32, 0.75, 0, 'marco'); [0.3, 0.68, 1.06, 1.42].forEach((y, i) => { t.caja(0.66, 0.03, 0.26, 0, y - 0.13, 0.05, 'marco'); }); }

export function crearGimnasio() {
  const t = taller(), XP = -4.5; // pared
  // piezas a lo largo del pasillo, mirando a +x (hacia la cámara)
  t.en(-3.35, 0, -9.3, 90); cinta(t); t.en(-3.35, 0, -8.2, 90); cinta(t);
  t.en(-3.45, 0, -6.6, 90); rackFuerza(t);
  t.en(-3.95, 0, -4.35, 90); mancuernero(t);
  t.en(-3.35, 0, -2.0, 90); poleas(t);
  t.en(-3.3, 0, -0.15, 90); jalon(t);
  t.en(-3.6, 0, 0.95, 90); arbolDiscos(t); balones(t);
  t.en(-3.3, 0, 2.5, 90); bancoPress(t);
  t.en(-3.4, 0, 4.6, 90); rackFuerza(t);
  // pared: paneles, espejo por tramos, zócalo y luces
  t.en(0, 0, 0); t.caja(0.1, 3.5, 17, XP - 0.05, 1.75, -2.4, 'pared'); t.caja(0.05, 0.14, 17, XP + 0.02, 0.07, -2.4, 'listón');
  for (const [z, w] of [[-4.35, 2.5], [-8.7, 2.4], [2.4, 2.4]]) { t.caja(0.02, 1.75, w, XP + 0.02, 1.5, z, 'espejo'); t.caja(0.03, 0.03, w + 0.06, XP + 0.02, 2.39, z, 'marco'); t.caja(0.03, 0.03, w + 0.06, XP + 0.02, 0.61, z, 'marco'); for (const s of [1, -1]) t.caja(0.03, 1.8, 0.03, XP + 0.02, 1.5, z + s * (w / 2 + 0.015), 'marco'); }
  for (let z = -10.4; z < 6; z += 1.2) t.caja(0.03, 3.3, 0.05, XP + 0.01, 1.7, z + 0.6, 'listón');
  t.caja(0.03, 0.035, 16.6, XP + 0.05, 2.78, -2.4, 'luz'); t.caja(0.02, 0.018, 16.6, XP + 0.03, 0.16, -2.4, 'azul');
  // rótulo LODE con volumen (trazos rectos)
  { const z0 = -1.15, y0 = 2.36, h = 0.3, w = 0.2, e = 0.045, s = 0.1; let z = z0; const X = XP + 0.05, tr = (a, b) => { const [z1, y1] = a, [z2, y2] = b, L = Math.hypot(z2 - z1, y2 - y1); t.caja(0.03, e, L + e, X, y0 + (y1 + y2) / 2, z - (z1 + z2) / 2, 'luz', Math.atan2(y2 - y1, z2 - z1) * 180 / Math.PI); };
    const letras = { L: [[[0, h], [0, 0]], [[0, 0], [w, 0]]], O: [[[0, 0], [0, h]], [[0, h], [w, h]], [[w, h], [w, 0]], [[w, 0], [0, 0]]], D: [[[0, 0], [0, h]], [[0, h], [w * 0.7, h]], [[w * 0.7, h], [w, h * 0.7]], [[w, h * 0.7], [w, h * 0.3]], [[w, h * 0.3], [w * 0.7, 0]], [[w * 0.7, 0], [0, 0]]], E: [[[0, 0], [0, h]], [[0, h], [w, h]], [[0, h / 2], [w * 0.85, h / 2]], [[0, 0], [w, 0]]] };
    for (const c of 'LODE') { for (const [a, b] of letras[c]) tr(a, b); z -= w + s; } }
  const geo = t.fin(), dis = { value: 1 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDis = dis;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMat;\nvarying vec3 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMat;\nuniform float uDis;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uDis > 0. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < uDis) discard;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vMat.y;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vMat.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vMat.z;');
  };
  mat.customProgramCacheKey = () => 'lode-gimnasio';
  const malla = new THREE.Mesh(geo, mat); malla.frustumCulled = false;
  // piso: losetas de caucho con motas, y una línea de luz que marca el pasillo
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.clearRect(0, 0, 256, 256); let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(${150 + az() * 60 | 0},${165 + az() * 60 | 0},${205 + az() * 50 | 0},${0.05 + az() * 0.13})`; x.fillRect(az() * 256, az() * 256, 1 + az() * 2, 1 + az() * 2); }
  x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256); x.strokeStyle = 'rgba(150,170,220,.10)'; x.lineWidth = 1; x.strokeRect(3.5, 3.5, 249, 249);
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(11, 20); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(11, 20), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); piso.rotation.x = -Math.PI / 2; piso.position.set(1, 0.001, -2.4); piso.renderOrder = -3;
  const linea = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 17), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.10, 0.22, 0.62), transparent: true, depthWrite: false })); linea.rotation.x = -Math.PI / 2; linea.position.set(-2.05, 0.0015, -2.4); linea.renderOrder = -3;
  const grupo = new THREE.Group(); grupo.add(malla, piso, linea); grupo.visible = false;
  return { grupo, triangulos: geo.attributes.position.count / 3,
    ver(k) { // 0 = no está, 1 = entero
      k = Math.min(1, Math.max(0, k)); grupo.visible = k > 0.004; dis.value = k >= 1 ? 0 : 1 - k; piso.material.opacity = k; linea.material.opacity = k * 0.8; },
    liberar() { grupo.removeFromParent(); geo.dispose(); mat.dispose(); tex.dispose(); for (const m of [piso, linea]) { m.geometry.dispose(); m.material.dispose(); } } };
}
