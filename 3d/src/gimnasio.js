// LODE · el gimnasio: el entorno del avatar, siempre (v261). Una sala cerrada y equipada (rack de fuerza, mancuerneros, torres de poleas,
// jalón, bancos, discos, cintas…) con espejos, luces en línea y piso de losetas. Los ejercicios se hacen en el pasillo central.
// Barato a propósito: la luz se calcula una vez por vértice (sin luces de escena ni texturas), una malla por pared (se descarta la que no
// se ve) y un piso. Lo que queda entre la cámara y el avatar no se dibuja (uCerca), así se puede mirar desde cualquier lado.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
// color (lineal), metal, rugosidad, luz propia
const T = {
  marco: [0.030, 0.033, 0.042, 0.55, 0.42, 0], marcoAzul: [0.035, 0.085, 0.30, 0.35, 0.42, 0], acero: [0.62, 0.65, 0.70, 1, 0.30, 0], mate: [0.24, 0.26, 0.30, 1, 0.5, 0], goma: [0.010, 0.0105, 0.013, 0, 0.8, 0],
  tapiz: [0.020, 0.021, 0.026, 0, 0.55, 0], placa: [0.045, 0.048, 0.058, 0.6, 0.45, 0], pared: [0.036, 0.039, 0.052, 0, 0.92, 0], liston: [0.024, 0.026, 0.035, 0.1, 0.8, 0], espejo: [0.55, 0.60, 0.68, 1, 0.12, 0],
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
    muro: (w, h, x, y, z, tono) => { // plano que mira a +z: por detrás no se ve. La línea de luz de la pared lo baña de arriba abajo
      const g = new THREE.PlaneGeometry(w, h, 1, 10); meter(g, tono, M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z))); const o = l[l.length - 1], p = o.attributes.position, c = o.attributes.color;
      for (let i = 0; i < p.count; i++) { const Y0 = p.getY(i), k = tono === 'espejo' ? 0.35 + 0.65 * Math.exp(-(((Y0 - 2) / 0.7) ** 2)) : Y0 < 2.86 ? 0.5 + 1.9 * Math.exp(-(2.86 - Y0) / 0.62) : 0.5 + 1.9 * Math.exp(-(Y0 - 2.86) / 0.3); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } },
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
    t.caja(0.08, 2.25, 0.09, s * 0.95, 1.12, -0.14, 'marco'); t.caja(0.08, 2.25, 0.09, s * 0.95, 1.12, 0.2, 'marco'); t.caja(0.5, 0.06, 0.6, s * 0.95, 0.03, 0.03, 'marco'); pilaPesas(t, s * 0.95, 0.03); t.caja(0.02, 1.5, 0.22, s * 1.14, 1.0, 0.03, 'liston');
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

/* ---------- la sala ----------
   x: de XO (pared de espejos) a XE; z: de −ZF a ZF. El avatar trabaja en x = 0 */
export const SALA = { XO: -4.6, XE: 6.2, ZF: 9.6, ALTO: 3.7 };
const luzTecho = (z) => { let m = 9; for (let q = -8; q <= 8; q += 4) m = Math.min(m, Math.abs(z - q)); return Math.exp(-m * m / 1.7); }; // pozas de luz bajo cada lámpara

export function crearGimnasio() {
  const { XO, XE, ZF, ALTO } = SALA, geos = [];
  const pared = (t, largo, dibuja) => { // pared en el plano z = 0 que mira a +z, de x = −largo/2 a largo/2 (se coloca con «en»)
    const n = Math.round(largo / 0.45); for (let i = 0; i < n; i++) { const w = largo / n, x = -largo / 2 + (i + 0.5) * w; t.muro(w, ALTO, x, ALTO / 2, 0, 'pared'); }
    t.caja(largo, 0.14, 0.03, 0, 0.07, 0.02, 'liston'); for (let x = -largo / 2 + 0.6; x < largo / 2; x += 1.2) t.caja(0.05, ALTO - 0.4, 0.03, x, ALTO / 2 - 0.1, 0.015, 'liston');
    t.caja(largo - 0.3, 0.035, 0.03, 0, 2.86, 0.05, 'luz'); t.caja(largo - 0.3, 0.018, 0.02, 0, 0.17, 0.04, 'azul'); if (dibuja) dibuja();
  };
  const espejo = (t, x, w) => { const n = 5; for (let i = 0; i < n; i++) t.muro(w / n, 1.8, x - w / 2 + (i + 0.5) * w / n, 1.52, 0.035, 'espejo'); for (const y of [0.61, 2.43]) t.caja(w + 0.06, 0.03, 0.03, x, y, 0.045, 'marco'); for (const s of [1, -1]) t.caja(0.03, 1.85, 0.03, x + s * (w / 2 + 0.015), 1.52, 0.045, 'marco'); };
  const rotulo = (t, x0, y0, h) => { // LODE con volumen (trazos rectos)
    const w = h * 0.67, e = h * 0.15, s = h * 0.33; let x = x0 - (4 * w + 3 * s) / 2; const tr = ([x1, y1], [x2, y2]) => { const L = Math.hypot(x2 - x1, y2 - y1); t.caja(L + e, e, 0.03, x + (x1 + x2) / 2, y0 + (y1 + y2) / 2, 0.06, 'luz', Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI, 'z'); };
    const letras = { L: [[[0, h], [0, 0]], [[0, 0], [w, 0]]], O: [[[0, 0], [0, h]], [[0, h], [w, h]], [[w, h], [w, 0]], [[w, 0], [0, 0]]], D: [[[0, 0], [0, h]], [[0, h], [w * 0.7, h]], [[w * 0.7, h], [w, h * 0.7]], [[w, h * 0.7], [w, h * 0.3]], [[w, h * 0.3], [w * 0.7, 0]], [[w * 0.7, 0], [0, 0]]], E: [[[0, 0], [0, h]], [[0, h], [w, h]], [[0, h / 2], [w * 0.85, h / 2]], [[0, 0], [w, 0]]] };
    for (const c of 'LODE') { for (const [a, b] of letras[c]) tr(a, b); x += w + s; } };
  // oeste: la pared de espejos, a la espalda del avatar en la vista de lado
  { const t = taller(); for (const [z, f] of [[-7.6, cinta], [-6.5, cinta], [-4.75, rackFuerza], [-0.35, poleas], [1.6, jalon], [4.55, bancoPress], [6.8, rackFuerza]]) { t.en(XO + 1.2, 0, z, 90); f(t); }
    t.en(XO + 0.62, 0, -2.6, 90); mancuernero(t); t.en(XO + 0.9, 0, 2.85, 90); arbolDiscos(t); t.en(XO, 0, 0, 90); pared(t, 2 * ZF, () => { espejo(t, 2.6, 2.5); espejo(t, 7, 2.4); espejo(t, -4.5, 2.4); rotulo(t, -0.55, 3.02, 0.32); }); geos.push(t.fin()); }
  // este
  { const t = taller(); for (const [z, f] of [[-7, jalon], [-4.4, poleas], [-1.9, cinta], [-0.8, cinta], [0.3, cinta], [4.9, rackFuerza], [7.6, bancoPress]]) { t.en(XE - 1.25, 0, z, -90); f(t); }
    t.en(XE - 0.62, 0, 2.5, -90); mancuernero(t); t.en(XE, 0, 0, -90); pared(t, 2 * ZF, () => { espejo(t, 2.5, 2.4); espejo(t, -6, 2.4); rotulo(t, -0.8, 3.02, 0.32); }); geos.push(t.fin()); }
  // fondos: detrás del avatar en las vistas de frente y de espalda
  { const t = taller(), L = XE - XO, xc = (XE + XO) / 2; t.en(-1.75, 0, -ZF + 0.95); rackFuerza(t); t.en(0.75, 0, -ZF + 0.62); mancuernero(t); t.en(3.2, 0, -ZF + 1.2); bancoPress(t); t.en(xc, 0, -ZF); pared(t, L, () => { espejo(t, -xc + 0.75, 2.4); rotulo(t, -xc, 3.02, 0.34); }); geos.push(t.fin()); }
  { const t = taller(), L = XE - XO, xc = (XE + XO) / 2; t.en(-1.35, 0, ZF - 1.0, 180); poleas(t); t.en(1.35, 0, ZF - 1.15, 180); jalon(t); t.en(3.4, 0, ZF - 0.95, 180); rackFuerza(t); t.en(-3.3, 0, ZF - 0.7, 180); arbolDiscos(t); t.en(xc, 0, ZF, 180); pared(t, L, () => { espejo(t, xc - 1.35, 2.2); rotulo(t, xc, 3.02, 0.34); }); geos.push(t.fin()); }
  // techo: vigas y lámparas en línea
  { const t = taller(); for (let z = -8; z <= 8; z += 4) { t.caja(XE - XO, 0.16, 0.1, (XE + XO) / 2, ALTO - 0.02, z + 2, 'liston'); for (const x of [-1.7, 1.9]) { t.caja(0.09, 0.05, 2.6, x, 3.3, z, 'marco'); t.caja(0.06, 0.012, 2.5, x, 3.27, z, 'luz'); } } geos.push(t.fin()); }
  const u = { uDis: { value: 1 }, uCerca: { value: 0 }, uLuz: { value: 1 }, uFondo: { value: new THREE.Color() }, uNie: { value: new THREE.Vector2(5, 12) } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: `
    attribute vec3 color; attribute vec3 aMat; varying vec3 vC; varying float vZ; uniform float uLuz;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.); vec4 mv = viewMatrix * w; vZ = -mv.z; gl_Position = projectionMatrix * mv;
      vec3 n = normalize(mat3(modelMatrix) * normal), v = normalize(cameraPosition - w.xyz), r = reflect(-v, n); float y = position.y;
      // luz de sala: techo, un lado algo más claro, rebote del piso; más oscuro cerca del suelo y pozas de luz bajo las lámparas (en color)
      float techo = max(n.y, 0.), lado = max(dot(n, normalize(vec3(.55, .35, .45))), 0.) + .45 * max(dot(n, normalize(vec3(-.6, .3, -.5))), 0.);
      vec3 dif = vec3(.17, .185, .23) * (.65 + .35 * n.y) + vec3(1.05, 1.08, 1.18) * techo + vec3(.80, .82, .90) * lado; dif *= .5 + .5 * smoothstep(0., .9, y);
      // brillo de los metales: un cielo sencillo con las dos líneas de lámparas
      float linea = exp(-pow((abs(r.x) - .42) * 5., 2.)) * smoothstep(.25, .8, r.y); vec3 cielo = mix(vec3(.05, .055, .075), vec3(.34, .37, .46), smoothstep(-.3, .9, r.y)) + vec3(1.5, 1.6, 1.85) * linea * (1. - aMat.y);
      float fr = pow(1. - max(dot(n, v), 0.), 4.) * (1. - aMat.y) * .35;
      vC = color * dif * (1. - aMat.x) + color * cielo * aMat.x * 1.25 + cielo * fr * (1. - aMat.x); vC = mix(vC * uLuz, color * mix(1., uLuz, .4), aMat.z);
    }`, fragmentShader: `
    varying vec3 vC; varying float vZ; uniform float uDis, uCerca; uniform vec3 uFondo; uniform vec2 uNie;
    void main() {
      float tr = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      if (tr < uDis || vZ < uCerca + tr * .7) discard;
      gl_FragColor = vec4(mix(vC, uFondo, smoothstep(uNie.x, uNie.y, vZ)), 1.);
    }` });
  const grupo = new THREE.Group(), mallas = geos.map((g) => { g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = true; grupo.add(m); return m; });
  // piso: caucho con motas; la luz de las lámparas va en el color de los vértices
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 520; i++) { const k = az() < 0.5; x.fillStyle = k ? `rgba(40,46,70,${0.06 + az() * 0.2})` : `rgba(255,255,255,${0.2 + az() * 0.6})`; x.fillRect(az() * 256, az() * 256, 1 + az() * 2, 1 + az() * 2); }
  x.strokeStyle = 'rgba(0,0,0,.42)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(XE - XO, 2 * ZF); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  const gp = new THREE.PlaneGeometry(XE - XO, 2 * ZF, 18, 38), pp = gp.attributes.position, cp = new Float32Array(pp.count * 3);
  for (let i = 0; i < pp.count; i++) { const X = pp.getX(i) + (XE + XO) / 2, Zp = -pp.getY(i), l = 0.6 + 0.62 * luzTecho(Zp) * (Math.exp(-((X + 1.7) ** 2) / 2.2) + Math.exp(-((X - 1.9) ** 2) / 2.2)), b = Math.min(1, 0.45 + 0.4 * Math.min(X - XO, XE - X)); cp.set([0.046 * l * b, 0.050 * l * b, 0.070 * l * b], i * 3); }
  gp.setAttribute('color', new THREE.BufferAttribute(cp, 3));
  const piso = new THREE.Mesh(gp, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false })); piso.rotation.x = -Math.PI / 2; piso.position.set((XE + XO) / 2, 0.001, 0); piso.renderOrder = -3;
  const lineaL = [-1.95, 2.15].map((X) => { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 2 * ZF - 0.8), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.07, 0.16, 0.46), transparent: true, depthWrite: false })); l.rotation.x = -Math.PI / 2; l.position.set(X, 0.0015, 0); l.renderOrder = -3; return l; });
  grupo.add(piso, ...lineaL); grupo.visible = false;
  return { grupo, triangulos: geos.reduce((a, g) => a + g.attributes.position.count / 3, 0),
    ver(k) { k = Math.min(1, Math.max(0, k)); grupo.visible = k > 0.004; u.uDis.value = k >= 1 ? 0 : 1 - k; piso.material.opacity = k; for (const l of lineaL) l.material.opacity = k * 0.8; }, // 0 = no está, 1 = entero
    // cada cuadro: r = distancia de la cámara al avatar; luz = cuánto se ilumina la sala
    ambiente(niebla, r, luz) { u.uFondo.value.copy(niebla.color); u.uNie.value.set(niebla.near, niebla.far); u.uCerca.value = Math.max(0, r - 1.5); u.uLuz.value = luz; },
    liberar() { grupo.removeFromParent(); for (const g of geos) g.dispose(); mat.dispose(); tex.dispose(); for (const m of [piso, ...lineaL]) { m.geometry.dispose(); m.material.dispose(); } } };
}
