// LODE · el gimnasio: el entorno del avatar, siempre (v261). Una sala cerrada y equipada con espejos, luces en línea y piso de losetas; los
// ejercicios se hacen en el pasillo central. v262: más de 30 máquinas distintas (Smith, prensa, hack, extensión y curl de piernas, abducción,
// aducción, predicador, contractora, remo, press, gemelo, glúteo, dominadas, cardio…) repartidas para que, mires hacia donde mires, no se repita
// la misma. Barato a propósito: la luz se calcula una vez por vértice (sin luces de escena ni texturas), una malla por tramo de pared (se
// descarta la que no se ve) y un piso. Lo que queda entre la cámara y el avatar no se dibuja (uCerca), así se puede mirar desde cualquier lado.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
// color (lineal), metal, rugosidad, luz propia
const T = {
  marco: [0.030, 0.033, 0.042, 0.55, 0.42, 0], marcoAzul: [0.035, 0.085, 0.30, 0.35, 0.42, 0], acero: [0.62, 0.65, 0.70, 1, 0.30, 0], mate: [0.24, 0.26, 0.30, 1, 0.5, 0], goma: [0.010, 0.0105, 0.013, 0, 0.8, 0],
  tapiz: [0.020, 0.021, 0.026, 0, 0.55, 0], cuero: [0.040, 0.042, 0.052, 0, 0.45, 0], madera: [0.085, 0.052, 0.032, 0, 0.6, 0], placa: [0.045, 0.048, 0.058, 0.6, 0.45, 0], pared: [0.036, 0.039, 0.052, 0, 0.92, 0], liston: [0.024, 0.026, 0.035, 0.1, 0.8, 0], espejo: [0.55, 0.60, 0.68, 1, 0.12, 0],
  luz: [0.75, 0.86, 1.0, 0, 1, 1], azul: [0.10, 0.28, 1.0, 0, 1, 0.9], rojo: [0.42, 0.030, 0.030, 0.1, 0.55, 0], amarillo: [0.62, 0.36, 0.02, 0.1, 0.55, 0], verde: [0.03, 0.22, 0.09, 0.1, 0.55, 0], azulD: [0.03, 0.10, 0.42, 0.1, 0.55, 0], naranja: [1.0, 0.25, 0.04, 0, 0.5, 0.7]
};

export function taller() {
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
    // cojín: dos cajas que juntas dan el canto rebajado
    cojin: (w, h, d, x, y, z, g = 0, tono = 'cuero') => { q.setFromAxisAngle(V(1, 0, 0), g * Math.PI / 180); const de = h > d; for (const [a, b, c] of [[1, 0.62, 1], [0.93, 1, 0.95]]) meter(new THREE.BoxGeometry(w * a, h * (de ? c : b), d * (de ? b : c)), tono, M.clone().multiply(new THREE.Matrix4().compose(V(x, y, z), q, V(1, 1, 1)))); },
    bola: (r, x, y, z, tono, a = 12, b = 8) => meter(new THREE.SphereGeometry(r, a, b), tono, M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z))),
    asa: (r, g, x, y, z, tono) => meter(new THREE.TorusGeometry(r, g, 5, 9, Math.PI), tono, M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z))), // media argolla hacia arriba, en el plano xy
    con: (x, y, z, giro, f) => { const m = M; M = m.clone().multiply(new THREE.Matrix4().makeRotationY(giro * Math.PI / 180).setPosition(x, y, z)); f(); M = m; }, // un subconjunto girado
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
  [[0.98, -0.12, 0.052], [0.64, 0.0, 0.064], [0.3, 0.12, 0.078]].forEach(([y, z, r], f) => { for (const d of [-0.1, 0.1]) t.caja(L, 0.05, 0.06, 0, y - 0.05, z + d, f === 1 ? 'marco' : 'marco', 22); const n = 9 - f * 1; for (let i = 0; i < n; i++) { const x = -L / 2 + 0.14 + i * ((L - 0.28) / (n - 1)); t.tubo([x, y + r + 0.0, z - 0.14], [x, y + r + 0.02, z + 0.16], 0.014, 'acero', 8); for (const s of [-1, 1]) { t.tubo([x, y + r + 0.01 + s * 0.006, z + s * 0.055], [x, y + r + 0.01 + s * 0.014, z + s * (0.115 + r * 0.45)], r, 'goma', 10); t.tubo([x, y + r + 0.01 + s * 0.014, z + s * (0.115 + r * 0.45)], [x, y + r + 0.01 + s * 0.014, z + s * (0.118 + r * 0.45)], r * 0.45, 'mate', 8); } } });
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
/* ---------- máquinas de la sala (v262) ----------
   Todas miran a +z (hacia el pasillo) y quedan apoyadas en y = 0; el usuario de cada una se sentaría mirando también a +z */
// torre de placas con guías, tapa y panel ahumado: la llevan todas las máquinas de pila
function torre(t, x, z, h = 1.5, n = 14, giro = 0) {
  t.con(x, 0, z, giro, () => {
    for (const s of [1, -1]) { t.caja(0.045, h, 0.09, s * 0.19, h / 2, 0, 'marco'); t.tubo([s * 0.09, 0.06, 0], [s * 0.09, h - 0.03, 0], 0.009, 'acero', 6); }
    t.caja(0.46, 0.07, 0.2, 0, h, 0, 'marco'); t.caja(0.5, 0.05, 0.3, 0, 0.025, 0, 'marco'); t.caja(0.38, h - 0.1, 0.012, 0, h / 2, -0.09, 'liston'); t.caja(0.3, 0.014, 0.012, 0, h + 0.006, 0.1, 'azul');
    for (let i = 0; i < n; i++) t.caja(0.29, 0.025, 0.13, 0, 0.1 + i * 0.03, 0, 'placa'); t.caja(0.03, 0.02, 0.03, 0.1, 0.1 + 0.03 * Math.round(n * 0.55), 0.075, 'naranja');
  });
}
const rodillo = (t, x0, x1, y, z, r = 0.055) => { t.tubo([x0, y, z], [x1, y, z], r, 'cuero', 12); t.tubo([x0 - 0.02, y, z], [x1 + 0.02, y, z], r * 0.3, 'acero', 8); };
// asiento con respaldo sobre una viga: base común de las máquinas sentadas
function butaca(t, { y = 0.5, z = 0, incl = -12, alto = 0.62, ancho = 0.4 } = {}) {
  const a = incl * Math.PI / 180, yr = y + 0.08 + alto / 2 * Math.cos(a), zr = z - 0.24 + alto / 2 * Math.sin(a);
  t.cojin(ancho, 0.09, 0.42, 0, y, z, -4); t.cojin(ancho * 0.95, alto, 0.085, 0, yr, zr, incl); t.caja(0.07, alto * 0.95, 0.05, 0, yr, zr - 0.075, 'marco', incl);
  t.caja(0.09, y - 0.08, 0.09, 0, (y - 0.08) / 2, z, 'marco'); t.caja(0.22, 0.035, 0.34, 0, y - 0.065, z, 'marcoAzul');
}
const patas = (t, w, z0, z1) => { t.caja(0.09, 0.06, z1 - z0, 0, 0.03, (z0 + z1) / 2, 'marco'); for (const z of [z0, z1]) t.caja(w, 0.05, 0.08, 0, 0.025, z, 'marco'); };
function smith(t) { // máquina Smith con su banco
  for (const s of [1, -1]) {
    t.caja(0.08, 2.25, 0.07, s * 0.56, 1.125, -0.4, 'marco'); t.caja(0.07, 2.25, 0.06, s * 0.56, 1.125, 0.12, 'marco'); t.caja(0.08, 0.06, 1.35, s * 0.56, 0.03, 0.05, 'marco'); t.caja(0.07, 0.07, 0.6, s * 0.56, 2.26, -0.14, 'marco');
    t.tubo([s * 0.47, 0.07, 0.02], [s * 0.47, 2.23, 0.02], 0.017, 'acero', 10); for (let y = 0.45; y < 2.1; y += 0.165) t.caja(0.05, 0.028, 0.06, s * 0.56, y, 0.17, 'mate');
    t.caja(0.075, 0.14, 0.09, s * 0.47, 1.36, 0.02, 'marcoAzul'); t.caja(0.09, 0.05, 0.1, s * 0.47, 0.55, 0.02, 'amarillo');
  }
  t.caja(1.2, 0.09, 0.09, 0, 2.26, -0.4, 'marco'); t.caja(1.2, 0.07, 0.07, 0, 2.26, 0.12, 'marco'); t.caja(1.05, 0.12, 0.02, 0, 2.05, -0.4, 'marcoAzul'); t.caja(1.05, 0.06, 0.06, 0, 0.3, -0.4, 'marco');
  barra(t, 1.36, 0.08, [[0.45, 0.05, 'goma'], [0.45, 0.042, 'rojo'], [0.33, 0.03, 'goma']]); t.con(0, 0, 0.42, 0, () => bancoInclinado(t, true));
}
function bancoInclinado(t, solo) { // banco regulable y, si va suelto, un par de mancuernas en el suelo
  t.cojin(0.3, 0.08, 0.36, 0, 0.45, 0.3, -8); t.cojin(0.3, 0.08, 0.82, 0, 0.74, -0.2, 46); t.caja(0.07, 0.06, 1.05, 0, 0.32, 0.02, 'marco'); t.caja(0.06, 0.36, 0.05, 0, 0.47, -0.2, 'marcoAzul', 14);
  for (const z of [-0.5, 0.48]) { t.caja(0.06, 0.32, 0.06, 0, 0.17, z * 0.92, 'marco', z < 0 ? 10 : -10); t.caja(0.46, 0.05, 0.07, 0, 0.025, z, 'marco'); } for (const s of [1, -1]) t.tubo([s * 0.17, 0.04, -0.54], [s * 0.21, 0.04, -0.54], 0.04, 'goma', 10);
  if (!solo) for (const s of [1, -1]) mancuernaSuelo(t, s * 0.48, 0.25, s * 14, 0.075);
}
function mancuernaSuelo(t, x, z, g, r) { t.con(x, 0, z, g, () => { t.tubo([0, r, -0.12], [0, r, 0.12], 0.014, 'acero', 8); for (const s of [1, -1]) { t.tubo([0, r, s * 0.06], [0, r, s * 0.16], r, 'goma', 12); t.tubo([0, r, s * 0.158], [0, r, s * 0.164], r * 0.5, 'mate', 10); } }); }
function bancoPlano(t) { t.cojin(0.3, 0.085, 1.18, 0, 0.43, 0); t.caja(0.07, 0.05, 1.0, 0, 0.36, 0, 'marcoAzul'); for (const z of [-0.42, 0.42]) { t.caja(0.07, 0.34, 0.07, 0, 0.18, z, 'marco'); t.caja(0.46, 0.05, 0.07, 0, 0.025, z, 'marco'); } mancuernaSuelo(t, 0.42, 0.1, 80, 0.085); mancuernaSuelo(t, 0.44, -0.24, 95, 0.085); }
function prensa(t) { // prensa de piernas a 45°
  for (const s of [1, -1]) {
    t.tubo([s * 0.27, 0.34, 0.3], [s * 0.27, 1.52, -0.88], 0.028, 'acero', 10); t.caja(0.07, 0.06, 1.95, s * 0.36, 0.03, 0.0, 'marco'); t.caja(0.07, 1.55, 0.07, s * 0.36, 0.78, -0.92, 'marco'); t.caja(0.06, 0.06, 1.55, s * 0.36, 0.98, -0.42, 'marco', 45); t.caja(0.06, 0.45, 0.06, s * 0.36, 0.26, 0.2, 'marco');
    t.tubo([s * 0.3, 1.12, -0.48], [s * 0.7, 1.12, -0.48], 0.024, 'acero', 10); disco(t, s * 0.46, 1.12, -0.48, 0.45, 0.05, 'amarillo'); disco(t, s * 0.52, 1.12, -0.48, 0.45, 0.05, 'goma'); disco(t, s * 0.57, 1.12, -0.48, 0.45, 0.045, 'goma');
    t.tubo([s * 0.3, 0.5, 0.62], [s * 0.3, 0.52, 0.86], 0.018, 'goma', 8); t.caja(0.04, 0.04, 0.2, s * 0.3, 0.42, 0.62, 'marcoAzul', 70);
  }
  t.caja(0.79, 0.07, 0.07, 0, 1.55, -0.92, 'marco'); t.caja(0.79, 0.05, 0.07, 0, 0.03, -0.92, 'marco'); t.caja(0.79, 0.05, 0.07, 0, 0.03, 0.95, 'marco');
  t.caja(0.74, 0.52, 0.03, 0, 0.98, -0.31, 'mate', 45); t.caja(0.6, 0.08, 0.3, 0, 1.08, -0.44, 'marcoAzul', 45); for (let i = -2; i <= 2; i++) t.caja(0.7, 0.014, 0.01, 0, 0.965 + i * 0.066, -0.293 + i * 0.066, 'goma', 45);
  t.cojin(0.44, 0.09, 0.4, 0, 0.36, 0.55, -14); t.cojin(0.46, 0.78, 0.09, 0, 0.66, 0.95, 34); t.caja(0.4, 0.05, 0.6, 0, 0.26, 0.62, 'marco'); t.caja(0.06, 0.6, 0.06, 0, 0.32, 1.02, 'marco', 20);
}
function hack(t) { // sentadilla hack
  for (const s of [1, -1]) {
    t.tubo([s * 0.24, 0.28, 0.42], [s * 0.24, 1.78, -0.78], 0.026, 'acero', 10); t.caja(0.07, 0.06, 1.8, s * 0.33, 0.03, 0, 'marco'); t.caja(0.07, 1.82, 0.07, s * 0.33, 0.91, -0.82, 'marco');
    t.tubo([s * 0.24, 0.92, -0.16], [s * 0.66, 0.92, -0.16], 0.024, 'acero', 10); disco(t, s * 0.42, 0.92, -0.16, 0.45, 0.05, 'verde'); disco(t, s * 0.48, 0.92, -0.16, 0.45, 0.05, 'goma');
    t.cojin(0.13, 0.12, 0.26, s * 0.17, 1.58, -0.36, -38); t.tubo([s * 0.24, 1.42, -0.34], [s * 0.26, 1.6, -0.06], 0.016, 'goma', 8);
  }
  t.caja(0.73, 0.07, 0.07, 0, 1.82, -0.82, 'marco'); t.cojin(0.42, 0.92, 0.09, 0, 1.1, -0.2, -38); t.caja(0.36, 0.9, 0.03, 0, 1.05, -0.27, 'marcoAzul', -38); t.caja(0.72, 0.04, 0.55, 0, 0.28, 0.66, 'mate', 22); t.caja(0.6, 0.22, 0.08, 0, 0.12, 0.8, 'marco');
}
function extension(t) { // extensión de piernas
  patas(t, 0.6, -0.45, 0.42); butaca(t, { y: 0.56, z: 0 }); torre(t, 0.56, -0.12, 1.45);
  for (const s of [1, -1]) { t.caja(0.035, 0.46, 0.05, s * 0.24, 0.36, 0.36, 'marcoAzul', -16); t.tubo([s * 0.25, 0.5, -0.06], [s * 0.25, 0.74, 0.02], 0.016, 'goma', 8); }
  t.tubo([-0.28, 0.56, 0.29], [0.4, 0.56, 0.29], 0.022, 'acero', 10); rodillo(t, -0.2, 0.2, 0.17, 0.46, 0.06); disco(t, 0.33, 0.56, 0.29, 0.2, 0.03, 'mate');
}
function curlTumbado(t) { // curl de piernas tumbado
  patas(t, 0.62, -0.62, 0.72); for (const z of [-0.42, 0.52]) t.caja(0.08, 0.5, 0.08, 0, 0.28, z, 'marco'); t.caja(0.08, 0.06, 1.25, 0, 0.53, 0.05, 'marcoAzul');
  t.cojin(0.42, 0.1, 0.72, 0, 0.62, 0.42, 9); t.cojin(0.42, 0.1, 0.52, 0, 0.62, -0.2, -13); torre(t, -0.58, -0.05, 1.45, 14, 90);
  for (const s of [1, -1]) { t.caja(0.035, 0.05, 0.5, s * 0.25, 0.68, -0.55, 'marcoAzul', 22); t.tubo([s * 0.23, 0.42, 0.62], [s * 0.23, 0.46, 0.82], 0.016, 'goma', 8); } t.tubo([-0.44, 0.58, -0.34], [0.28, 0.58, -0.34], 0.022, 'acero', 10); rodillo(t, -0.2, 0.2, 0.8, -0.74, 0.06);
}
function cadera(t, dentro) { // abducción (almohadillas por fuera) y aducción (por dentro)
  patas(t, 0.7, -0.45, 0.5); butaca(t, { y: 0.52, z: -0.05, incl: -20, alto: 0.72 }); torre(t, dentro ? 0.58 : -0.58, -0.2, 1.4);
  const x = dentro ? 0.13 : 0.31; for (const s of [1, -1]) {
    t.cojin(0.08, 0.2, 0.34, s * x, 0.68, 0.36, 0); t.tubo([s * 0.1, 0.4, 0.14], [s * (x + 0.05), 0.42, 0.42], 0.024, 'marcoAzul', 8); t.tubo([s * (x + 0.05), 0.42, 0.42], [s * (x + 0.05), 0.66, 0.42], 0.02, 'marcoAzul', 8);
    t.tubo([s * (x + 0.05), 0.42, 0.42], [s * (x + 0.08), 0.2, 0.62], 0.02, 'marcoAzul', 8); t.caja(0.12, 0.02, 0.2, s * (x + 0.08), 0.18, 0.66, 'mate', 20); t.tubo([s * 0.26, 0.5, -0.2], [s * 0.26, 0.66, -0.06], 0.016, 'goma', 8);
  }
}
const abductora = (t) => cadera(t, false), aductora = (t) => cadera(t, true);
function barraZ(t, y, z, d, tono) { for (const s of [1, -1]) { t.tubo([0, y + 0.02, z], [s * 0.12, y + 0.02, z], 0.013, 'mate', 8); t.tubo([s * 0.12, y + 0.02, z], [s * 0.2, y - 0.02, z], 0.013, 'mate', 8); t.tubo([s * 0.2, y - 0.02, z], [s * 0.28, y, z], 0.013, 'mate', 8); t.tubo([s * 0.28, y, z], [s * 0.42, y, z], 0.013, 'mate', 8); t.tubo([s * 0.42, y, z], [s * 0.62, y, z], 0.024, 'acero', 10); disco(t, s * 0.46, y, z, d, 0.04, tono); disco(t, s * 0.505, y, z, d * 0.85, 0.03, 'goma'); } }
function predicador(t) { // banco Scott: curl predicador
  patas(t, 0.62, -0.5, 0.42); t.cojin(0.62, 0.085, 0.5, 0, 0.84, 0.1, 44); t.caja(0.5, 0.03, 0.42, 0, 0.8, 0.07, 'marcoAzul', 44); t.caja(0.09, 0.66, 0.09, 0, 0.36, 0.14, 'marco'); t.cojin(0.36, 0.09, 0.32, 0, 0.5, -0.42); t.caja(0.08, 0.42, 0.08, 0, 0.24, -0.42, 'marco');
  for (const s of [1, -1]) { t.caja(0.035, 0.36, 0.05, s * 0.3, 0.68, 0.36, 'marco', 24); t.caja(0.04, 0.06, 0.07, s * 0.3, 0.86, 0.45, 'mate'); } t.caja(0.62, 0.05, 0.05, 0, 0.54, 0.29, 'marco'); barraZ(t, 0.91, 0.45, 0.3, 'verde');
}
function contractora(t) { // contractora de pecho (pec deck)
  patas(t, 0.9, -0.55, 0.4); torre(t, 0, -0.58, 1.95, 17); butaca(t, { y: 0.5, z: 0.02, incl: -4, alto: 0.72, ancho: 0.36 }); t.caja(0.4, 0.09, 0.5, 0, 1.95, -0.33, 'marco');
  for (const s of [1, -1]) { t.tubo([s * 0.15, 1.9, -0.16], [s * 0.15, 1.8, -0.16], 0.05, 'acero', 12); t.caja(0.46, 0.06, 0.07, s * 0.36, 1.82, -0.1, 'marcoAzul', s * -16, 'y'); t.caja(0.06, 0.62, 0.06, s * 0.57, 1.52, -0.02, 'marcoAzul'); t.cojin(0.11, 0.46, 0.13, s * 0.55, 1.08, 0.05); t.tubo([s * 0.6, 0.95, 0.12], [s * 0.6, 1.25, 0.12], 0.017, 'goma', 8); }
}
function pressPecho(t) { // press de pecho convergente, de discos
  patas(t, 1.0, -0.6, 0.4); butaca(t, { y: 0.48, z: 0.08, incl: -10, alto: 0.74 });
  for (const s of [1, -1]) {
    t.caja(0.08, 1.9, 0.08, s * 0.33, 0.95, -0.56, 'marco', 4); t.tubo([s * 0.4, 1.78, -0.48], [s * 0.46, 1.02, 0.02], 0.034, 'marcoAzul', 10); t.tubo([s * 0.46, 1.02, 0.02], [s * 0.42, 0.98, 0.34], 0.03, 'marcoAzul', 10); t.tubo([s * 0.44, 0.98, 0.34], [s * 0.2, 1.0, 0.34], 0.018, 'goma', 8); t.tubo([s * 0.42, 0.85, 0.3], [s * 0.42, 1.12, 0.3], 0.018, 'goma', 8);
    t.tubo([s * 0.43, 1.3, -0.17], [s * 0.76, 1.3, -0.17], 0.024, 'acero', 10); disco(t, s * 0.54, 1.3, -0.17, 0.45, 0.05, 'azulD'); disco(t, s * 0.6, 1.3, -0.17, 0.4, 0.045, 'goma'); t.tubo([s * 0.35, 0.55, -0.56], [s * 0.6, 0.55, -0.56], 0.022, 'acero', 8); disco(t, s * 0.5, 0.55, -0.56, 0.45, 0.05, 'goma');
  }
  t.caja(0.78, 0.09, 0.09, 0, 1.86, -0.6, 'marco'); t.caja(0.66, 0.12, 0.02, 0, 1.6, -0.56, 'marcoAzul');
}
function pressHombro(t) { // press de hombros de placas
  patas(t, 0.95, -0.55, 0.42); torre(t, 0, -0.6, 1.65, 15); butaca(t, { y: 0.5, z: 0.06, incl: -7, alto: 0.8 });
  for (const s of [1, -1]) { t.caja(0.07, 1.05, 0.07, s * 0.42, 0.53, -0.4, 'marco'); t.tubo([s * 0.42, 1.02, -0.4], [s * 0.44, 1.32, 0.12], 0.032, 'marcoAzul', 10); t.tubo([s * 0.46, 1.32, 0.12], [s * 0.2, 1.32, 0.16], 0.018, 'goma', 8); t.tubo([s * 0.36, 1.32, 0.12], [s * 0.36, 1.33, 0.34], 0.018, 'goma', 8); disco(t, s * 0.42, 1.02, -0.4, 0.16, 0.09, 'mate'); }
  t.caja(0.9, 0.06, 0.06, 0, 0.46, -0.4, 'marco');
}
function remoBajo(t) { // remo sentado en polea baja
  torre(t, 0, -0.78, 1.95, 17); t.caja(0.09, 0.08, 1.65, 0, 0.34, 0.12, 'marco'); for (const z of [-0.45, 0.82]) { t.caja(0.08, 0.32, 0.08, 0, 0.17, z, 'marco'); t.caja(0.56, 0.05, 0.08, 0, 0.025, z, 'marco'); } t.cojin(0.32, 0.09, 0.62, 0, 0.43, 0.6);
  for (const s of [1, -1]) { t.caja(0.17, 0.3, 0.03, s * 0.18, 0.42, -0.28, 'mate', -24); t.tubo([0, 0.32, -0.26], [s * 0.18, 0.36, -0.26], 0.02, 'marcoAzul', 8); } t.tubo([-0.02, 0.62, -0.66], [0.02, 0.62, -0.66], 0.05, 'goma', 14); t.tubo([0, 0.62, -0.62], [0, 0.56, 0.02], 0.005, 'goma', 5);
  t.tubo([-0.09, 0.54, 0.1], [0, 0.56, 0.02], 0.009, 'acero', 6); t.tubo([0.09, 0.54, 0.1], [0, 0.56, 0.02], 0.009, 'acero', 6); for (const s of [1, -1]) t.tubo([s * 0.09, 0.46, 0.12], [s * 0.09, 0.6, 0.1], 0.016, 'goma', 8);
}
function remoT(t) { // remo T con apoyo de pecho, de discos
  patas(t, 0.7, -0.62, 0.72); t.caja(0.09, 0.72, 0.09, 0, 0.42, -0.2, 'marco', -24); t.cojin(0.28, 0.09, 0.66, 0, 0.95, 0.02, -36); t.caja(0.6, 0.03, 0.34, 0, 0.18, -0.5, 'mate', -14); t.tubo([0, 0.14, 0.66], [0, 0.5, -0.08], 0.03, 'marcoAzul', 10);
  t.tubo([0, 0.62, 0.5], [0, 0.36, 0.62], 0.024, 'acero', 10); for (const s of [1, -1]) { t.tubo([s * 0.02, 0.48, 0.06], [s * 0.34, 0.58, 0.14], 0.018, 'goma', 8); t.tubo([0, 0.42, 0.42], [s * 0.3, 0.42, 0.42], 0.022, 'acero', 8); disco(t, s * 0.15, 0.42, 0.42, 0.4, 0.05, 'rojo'); disco(t, s * 0.21, 0.42, 0.42, 0.36, 0.045, 'goma'); }
}
function hiperextension(t) { // banco romano a 45°
  patas(t, 0.62, -0.6, 0.45); t.caja(0.08, 0.06, 1.1, 0, 0.55, -0.12, 'marcoAzul', -38); t.caja(0.08, 0.72, 0.08, 0, 0.38, 0.2, 'marco'); t.caja(0.08, 0.26, 0.08, 0, 0.15, -0.5, 'marco'); t.caja(0.46, 0.03, 0.24, 0, 0.3, -0.62, 'mate', 48);
  for (const s of [1, -1]) { t.cojin(0.2, 0.1, 0.34, s * 0.12, 0.92, 0.25, -38); rodillo(t, s > 0 ? 0.04 : -0.2, s > 0 ? 0.2 : -0.04, 0.45, -0.46, 0.05); t.tubo([s * 0.24, 0.78, 0.28], [s * 0.26, 0.84, 0.52], 0.016, 'goma', 8); } t.tubo([-0.24, 0.78, 0.28], [0.24, 0.78, 0.28], 0.018, 'marco', 8);
}
function torreFondos(t) { // dominadas, fondos y elevación de piernas
  for (const s of [1, -1]) { t.caja(0.08, 2.2, 0.08, s * 0.34, 1.1, -0.35, 'marco'); t.caja(0.08, 0.06, 1.15, s * 0.34, 0.03, 0, 'marco'); t.caja(0.06, 0.06, 0.62, s * 0.34, 1.05, -0.05, 'marco'); t.cojin(0.12, 0.07, 0.36, s * 0.34, 1.13, -0.05); t.tubo([s * 0.34, 1.1, 0.2], [s * 0.34, 1.3, 0.24], 0.018, 'goma', 8); t.caja(0.06, 0.06, 0.5, s * 0.34, 2.18, -0.1, 'marco'); t.tubo([s * 0.38, 2.2, 0.12], [s * 0.62, 2.1, 0.12], 0.018, 'goma', 8); t.tubo([s * 0.2, 2.2, 0.12], [s * 0.2, 2.2, 0.36], 0.018, 'goma', 8); t.caja(0.12, 0.03, 0.2, s * 0.34, 0.34, -0.2, 'mate'); }
  t.tubo([-0.38, 2.2, 0.12], [0.38, 2.2, 0.12], 0.018, 'acero', 10); t.cojin(0.28, 0.5, 0.08, 0, 1.35, -0.3); t.caja(0.7, 0.07, 0.07, 0, 1.35, -0.38, 'marcoAzul'); t.caja(0.7, 0.07, 0.07, 0, 2.18, -0.35, 'marco'); t.caja(0.7, 0.06, 0.06, 0, 0.3, -0.38, 'marco');
}
function gemelo(t) { // elevación de talones de pie
  patas(t, 0.8, -0.5, 0.45); torre(t, 0, -0.6, 1.95, 17); t.caja(0.6, 0.16, 0.3, 0, 0.12, 0.2, 'marco'); t.caja(0.58, 0.02, 0.1, 0, 0.21, 0.28, 'mate'); for (const s of [1, -1]) { t.caja(0.06, 0.07, 0.75, s * 0.17, 1.6, -0.1, 'marcoAzul'); t.cojin(0.14, 0.12, 0.32, s * 0.17, 1.52, 0.16); t.tubo([s * 0.24, 1.5, 0.32], [s * 0.24, 1.28, 0.36], 0.016, 'goma', 8); } t.caja(0.42, 0.08, 0.08, 0, 1.6, -0.42, 'marcoAzul'); t.caja(0.07, 1.6, 0.07, 0, 0.8, -0.42, 'marco');
}
function gemeloSentado(t) { // elevación de talones sentado, de discos
  patas(t, 0.5, -0.5, 0.5); t.cojin(0.36, 0.09, 0.36, 0, 0.48, -0.32); t.caja(0.08, 0.4, 0.08, 0, 0.24, -0.32, 'marco'); t.caja(0.08, 0.66, 0.08, 0, 0.36, 0.34, 'marco', -8); t.caja(0.06, 0.06, 0.72, 0, 0.7, 0.12, 'marcoAzul', 8); rodillo(t, -0.24, 0.24, 0.62, 0.02, 0.06); t.caja(0.44, 0.05, 0.1, 0, 0.2, 0.36, 'mate');
  t.tubo([0, 0.66, 0.4], [0, 0.86, 0.44], 0.022, 'acero', 8); for (const s of [1, -1]) { t.tubo([0, 0.66, 0.45], [s * 0.26, 0.66, 0.45], 0.022, 'acero', 8); disco(t, s * 0.14, 0.66, 0.45, 0.36, 0.05, 'amarillo'); t.tubo([s * 0.1, 0.72, 0.12], [s * 0.1, 0.92, 0.18], 0.016, 'goma', 8); }
}
function gluteo(t) { // empuje de cadera (hip thrust)
  for (const s of [1, -1]) { t.caja(0.07, 0.06, 1.7, s * 0.36, 0.03, 0, 'marco'); t.caja(0.07, 0.62, 0.07, s * 0.36, 0.34, -0.5, 'marco'); t.caja(0.05, 0.06, 0.95, s * 0.36, 0.58, -0.06, 'marcoAzul', 10); t.tubo([s * 0.36, 0.52, 0.28], [s * 0.7, 0.52, 0.28], 0.024, 'acero', 10); disco(t, s * 0.46, 0.52, 0.28, 0.45, 0.05, 'rojo'); disco(t, s * 0.52, 0.52, 0.28, 0.45, 0.05, 'goma'); }
  t.cojin(0.62, 0.3, 0.12, 0, 0.44, -0.62, -16); t.caja(0.79, 0.06, 0.07, 0, 0.3, -0.55, 'marco'); rodillo(t, -0.3, 0.3, 0.56, 0.02, 0.075); t.caja(0.7, 0.03, 0.42, 0, 0.12, 0.62, 'mate', 16); t.caja(0.79, 0.05, 0.07, 0, 0.03, 0.8, 'marco'); t.cojin(0.4, 0.07, 0.3, 0, 0.16, -0.26);
}
function columna(t) { // polea regulable de una columna, con cuerda
  torre(t, 0, -0.3, 2.2, 18); t.caja(0.09, 0.06, 0.9, 0, 0.03, 0, 'marco'); t.caja(0.7, 0.05, 0.08, 0, 0.025, 0.4, 'marco'); for (const s of [1, -1]) t.tubo([s * 0.075, 0.08, -0.12], [s * 0.075, 2.18, -0.12], 0.018, 'acero', 8); t.caja(0.24, 0.16, 0.1, 0, 1.62, -0.1, 'marcoAzul'); t.tubo([-0.02, 1.6, 0.04], [0.02, 1.6, 0.04], 0.05, 'goma', 14);
  t.tubo([0, 1.58, 0.09], [0, 1.36, 0.09], 0.005, 'goma', 5); for (const s of [1, -1]) { t.tubo([0, 1.36, 0.09], [s * 0.06, 1.1, 0.09], 0.014, 'cuero', 8); t.bola(0.026, s * 0.062, 1.09, 0.09, 'goma', 8, 6); }
}
function escaladora(t) { // escalera sin fin
  for (const s of [1, -1]) { t.caja(0.09, 1.0, 1.05, s * 0.34, 0.52, -0.1, 'marco'); t.caja(0.02, 0.05, 0.9, s * 0.388, 0.86, -0.1, 'marcoAzul'); t.tubo([s * 0.36, 1.0, 0.36], [s * 0.36, 1.5, 0.1], 0.022, 'acero', 8); t.tubo([s * 0.36, 1.5, 0.1], [s * 0.34, 1.72, -0.5], 0.022, 'acero', 8); t.caja(0.06, 1.0, 0.07, s * 0.32, 1.45, -0.56, 'marco'); }
  for (let i = 0; i < 4; i++) { t.caja(0.58, 0.05, 0.25, 0, 0.3 + i * 0.21, 0.42 - i * 0.24, 'goma'); t.caja(0.58, 0.16, 0.02, 0, 0.39 + i * 0.21, 0.3 - i * 0.24, 'liston'); t.caja(0.56, 0.012, 0.02, 0, 0.328 + i * 0.21, 0.54 - i * 0.24, 'mate'); } t.caja(0.7, 0.4, 0.07, 0, 1.92, -0.56, 'marco', 14); t.caja(0.48, 0.24, 0.012, 0, 1.93, -0.518, 'azul', 14); t.caja(0.76, 0.1, 1.2, 0, 0.05, -0.05, 'marco');
}
function bici(t) { // bicicleta de spinning
  for (const z of [-0.5, 0.5]) t.caja(0.5, 0.05, 0.07, 0, 0.03, z, 'marco'); disco(t, 0, 0.34, 0.36, 0.5, 0.035, 'mate'); t.caja(0.05, 0.05, 1.0, 0, 0.12, 0, 'marco'); t.caja(0.07, 0.72, 0.07, 0, 0.46, -0.22, 'marco', -14); t.caja(0.07, 0.8, 0.07, 0, 0.5, 0.3, 'marco', 12); t.caja(0.07, 0.07, 0.62, 0, 0.42, 0.05, 'marcoAzul', -24);
  t.cojin(0.18, 0.06, 0.26, 0, 0.94, -0.32); t.tubo([0, 0.78, -0.29], [0, 0.92, -0.32], 0.018, 'acero', 8); t.tubo([0, 0.86, 0.38], [0, 1.08, 0.4], 0.02, 'acero', 8); for (const s of [1, -1]) { t.tubo([0, 1.08, 0.4], [s * 0.2, 1.08, 0.4], 0.016, 'goma', 8); t.tubo([s * 0.2, 1.08, 0.4], [s * 0.2, 1.12, 0.62], 0.016, 'goma', 8); t.caja(0.02, 0.17, 0.03, s * 0.08, 0.34 + s * 0.08, -0.04, 'acero', 0); t.caja(0.09, 0.025, 0.09, s * 0.13, 0.34 + s * 0.16, -0.04, 'goma'); } disco(t, 0.05, 0.34, -0.04, 0.2, 0.02, 'mate'); t.caja(0.16, 0.1, 0.02, 0, 1.2, 0.46, 'azul', -20);
}
function remoErgo(t) { // remo de cardio
  t.caja(0.07, 0.06, 1.75, 0, 0.36, -0.25, 'mate'); t.caja(0.5, 0.05, 0.08, 0, 0.025, -1.08, 'marco'); t.caja(0.06, 0.34, 0.06, 0, 0.18, -1.08, 'marco'); t.caja(0.5, 0.05, 0.08, 0, 0.025, 0.75, 'marco'); t.caja(0.06, 0.34, 0.3, 0, 0.18, 0.72, 'marco'); disco(t, 0, 0.52, 0.8, 0.56, 0.13, 'marco'); t.tubo([-0.07, 0.52, 0.8], [0.07, 0.52, 0.8], 0.2, 'liston', 18);
  t.cojin(0.28, 0.06, 0.24, 0, 0.46, -0.55); for (const s of [1, -1]) t.caja(0.12, 0.3, 0.03, s * 0.13, 0.4, 0.4, 'goma', 38); t.tubo([-0.24, 0.62, 0.36], [0.24, 0.62, 0.36], 0.015, 'goma', 8); t.tubo([0, 0.62, 0.36], [0, 0.66, 0.7], 0.005, 'goma', 5); t.tubo([0, 0.78, 0.8], [0, 1.08, 0.62], 0.02, 'marco', 8); t.caja(0.2, 0.15, 0.03, 0, 1.12, 0.59, 'marco', 18); t.caja(0.15, 0.1, 0.008, 0, 1.12, 0.572, 'azul', 18);
}
function pesasRusas(t) { // estante de pesas rusas
  for (const s of [1, -1]) { t.caja(0.06, 1.05, 0.07, s * 0.72, 0.53, -0.16, 'marco'); t.caja(0.06, 0.05, 0.6, s * 0.72, 0.025, 0, 'marco'); } const C = ['azulD', 'amarillo', 'verde', 'naranja', 'rojo'];
  [[0.9, -0.1, 0.075, 6], [0.52, 0.0, 0.092, 5], [0.12, 0.08, 0.112, 4]].forEach(([y, z, r, n], f) => { t.caja(1.46, 0.035, 0.32, 0, y - 0.02, z, 'marco', 5); t.caja(1.46, 0.05, 0.02, 0, y, z + 0.16, 'marcoAzul'); for (let i = 0; i < n; i++) { const x = -0.6 + i * 1.2 / (n - 1); t.bola(r, x, y + r * 0.94, z, 'goma', 10, 7); t.asa(r * 0.62, 0.013, x, y + r * 1.72, z, 'mate'); t.tubo([x, y + r * 0.94, z], [x, y + r * 0.94, z + r * 1.01], r * 0.42, C[(i + f) % 5], 10); } });
}
function balones(t) { // balones medicinales y pelota de estabilidad
  for (const s of [1, -1]) t.caja(0.05, 1.7, 0.05, s * 0.2, 0.85, -0.12, 'marco'); t.caja(0.55, 0.05, 0.5, 0, 0.025, 0, 'marco'); ['azulD', 'goma', 'cuero', 'rojo', 'goma'].forEach((c, i) => { const y = 0.24 + i * 0.32; t.caja(0.4, 0.03, 0.24, 0, y - 0.14, 0, 'marco', 6); t.bola(0.13, 0, y, 0.02, c, 14, 9); t.tubo([0, y, 0.02], [0, y, 0.153], 0.05, 'mate', 10); }); t.bola(0.29, 0.6, 0.29, 0.05, 'placa', 18, 12);
}
function barrasFijas(t) { // barras de peso fijo en su soporte
  for (const s of [1, -1]) { t.caja(0.06, 1.45, 0.07, s * 0.3, 0.72, -0.1, 'marco', -10); t.caja(0.06, 0.05, 0.75, s * 0.3, 0.025, 0, 'marco'); } t.caja(0.66, 0.05, 0.05, 0, 1.42, -0.23, 'marco'); t.caja(0.66, 0.05, 0.05, 0, 0.5, -0.04, 'marcoAzul');
  for (let i = 0; i < 5; i++) { const y = 0.36 + i * 0.25, z = 0.1 - i * 0.043, r = 0.11 - i * 0.011; for (const s of [1, -1]) { t.caja(0.05, 0.03, 0.12, s * 0.3, y - 0.03, z - 0.04, 'mate'); t.tubo([s * 0.5, y, z], [s * 0.66, y, z], r, 'goma', 14); t.tubo([s * 0.658, y, z], [s * 0.664, y, z], r * 0.5, 'mate', 12); } t.tubo([-0.5, y, z], [0.5, y, z], 0.014, 'acero', 8); }
}
function plataforma(t) { // tarima de peso muerto
  t.caja(1.0, 0.05, 1.5, 0, 0.025, 0, 'madera'); for (const s of [1, -1]) { t.caja(0.55, 0.05, 1.5, s * 0.78, 0.025, 0, 'goma'); t.caja(0.03, 0.056, 1.5, s * 0.505, 0.027, 0, 'marcoAzul'); } t.con(0, 0.05, 0.1, 0, () => barra(t, 0.225, 0, [[0.45, 0.055, 'rojo'], [0.45, 0.055, 'azulD'], [0.32, 0.03, 'goma']]));
}
function cajones(t) { t.caja(0.75, 0.5, 0.6, 0, 0.25, 0, 'liston'); t.caja(0.6, 0.4, 0.5, 0.03, 0.7, 0, 'liston', 8, 'y'); t.caja(0.48, 0.3, 0.42, -0.02, 1.05, 0, 'liston', -6, 'y'); for (const [w, y, g] of [[0.76, 0.44, 0], [0.61, 0.84, 8], [0.49, 1.14, -6]]) t.caja(w, 0.03, w * 0.82, y > 1 ? -0.02 : 0.02, y, 0, 'marcoAzul', g, 'y'); }
export const MAQUINAS = { rackFuerza, mancuernero, poleas, jalon, bancoPress, arbolDiscos, cinta, smith, bancoInclinado, bancoPlano, prensa, hack, extension, curlTumbado, abductora, aductora, predicador, contractora, pressPecho, pressHombro, remoBajo, remoT, hiperextension, torreFondos, gemelo, gemeloSentado, gluteo, columna, escaladora, bici, remoErgo, pesasRusas, balones, barrasFijas, plataforma, cajones };

/* ---------- la sala ----------
   x: de XO (pared de espejos) a XE; z: de −ZF a ZF. El avatar trabaja en x = 0 */
export const SALA = { XO: -4.6, XE: 6.2, ZF: 9.6, ALTO: 3.7 };
// qué hay en cada sitio: [máquina, x, z, giro]. Regla: vecinas siempre distintas, y nunca la misma a la vista por los dos lados del avatar
export const REPARTO = {
  oesteN: [[escaladora, -3.8, -8.6, 78], [cinta, -3.5, -7.5, 90], [bici, -3.55, -6.68, 105], [torreFondos, -3.75, -5.72, 84], [prensa, -3.3, -4.2, 70], [abductora, -3.65, -2.78, 96], [smith, -3.65, -0.85, 90]],
  oesteS: [[predicador, -3.6, 1.05, 70], [extension, -3.65, 2.58, 80], [poleas, -3.95, 4.4, 90], [contractora, -3.65, 6.3, 98], [pesasRusas, -4.15, 7.75, 90], [cajones, -4.05, 9.02, 84]],
  esteN: [[hiperextension, 5.2, -8.95, -84], [jalon, 5.15, -7.7, -90], [curlTumbado, 5.0, -6.3, -108], [pressPecho, 5.15, -4.75, -78], [mancuernero, 5.6, -2.75, -90], [remoBajo, 5.0, -0.95, -104],
    [remoErgo, 3.05, -7.0, -62], [remoT, 3.15, -4.35, -128], [bancoInclinado, 3.35, -2.35, -62], [gemeloSentado, 3.2, -0.3, -120]],
  esteS: [[pressHombro, 5.15, 0.35, -76], [gemelo, 5.2, 1.65, -100], [rackFuerza, 4.95, 3.5, -90], [aductora, 5.1, 5.3, -100], [barrasFijas, 5.6, 6.85, -90], [columna, 5.5, 7.97, -90], [bici, 5.3, 8.8, -78],
    [gluteo, 3.0, 1.9, -66], [bancoPlano, 3.2, 5.0, -112], [predicador, 3.2, 7.1, -64]],
  norte: [[bancoPress, -1.9, -8.4, 0], [balones, -0.5, -9.2, 0], [plataforma, 1.6, -8.3, 0], [arbolDiscos, 2.98, -9.1, 0], [contractora, 3.98, -8.75, 6]],
  sur: [[hack, -2.2, 8.45, 158], [arbolDiscos, -1.0, 9.05, 180], [poleas, 0.7, 8.95, 180], [pressPecho, 2.75, 8.65, 172], [hiperextension, 4.05, 8.8, 194]]
};
const ESPEJOS = { oeste: [[2.6, 2.5], [7, 2.4], [-1.75, 2.6], [-6.4, 2.6]], este: [[2.75, 2.4], [-3.4, 2.4], [-7.3, 2.4], [6.6, 2.4]] }; // [centro a lo largo de la pared, ancho]
const luzTecho = (z) => { let m = 9; for (let q = -8; q <= 8; q += 4) m = Math.min(m, Math.abs(z - q)); return Math.exp(-m * m / 1.7); }; // pozas de luz bajo cada lámpara

export function materialSala() {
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
  return { u, mat };
}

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
  // las máquinas de cada tramo y, en dos de ellos, la pared con sus espejos (los planos de pared no se ven por detrás)
  const tramo = (lista, muro) => { const t = taller(); for (const [f, x, z, g] of lista) { t.en(x, 0, z, g); f(t); } if (muro) muro(t); geos.push(t.fin()); };
  const oeste = (t) => { t.en(XO, 0, 0, 90); pared(t, 2 * ZF, () => { for (const [x, w] of ESPEJOS.oeste) espejo(t, x, w); rotulo(t, -0.55, 3.02, 0.32); }); }, este = (t) => { t.en(XE, 0, 0, -90); pared(t, 2 * ZF, () => { for (const [x, w] of ESPEJOS.este) espejo(t, x, w); rotulo(t, -0.8, 3.02, 0.32); }); };
  const L = XE - XO, xc = (XE + XO) / 2, norte = (t) => { t.en(xc, 0, -ZF); pared(t, L, () => { espejo(t, -xc + 0.75, 2.4); rotulo(t, -xc, 3.02, 0.34); }); }, sur = (t) => { t.en(xc, 0, ZF, 180); pared(t, L, () => { espejo(t, xc - 1.35, 2.2); rotulo(t, xc, 3.02, 0.34); }); };
  tramo(REPARTO.oesteN); tramo(REPARTO.oesteS, oeste); tramo(REPARTO.esteN); tramo(REPARTO.esteS, este); tramo(REPARTO.norte, norte); tramo(REPARTO.sur, sur);
  // techo: vigas y lámparas en línea
  { const t = taller(); for (let z = -8; z <= 8; z += 4) { t.caja(XE - XO, 0.16, 0.1, (XE + XO) / 2, ALTO - 0.02, z + 2, 'liston'); for (const x of [-1.7, 1.9]) { t.caja(0.09, 0.05, 2.6, x, 3.3, z, 'marco'); t.caja(0.06, 0.012, 2.5, x, 3.27, z, 'luz'); } } geos.push(t.fin()); }
  const { u, mat } = materialSala();
  const grupo = new THREE.Group(), mallas = geos.map((g) => { g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = true; grupo.add(m); return m; });
  // piso: caucho con motas; la luz de las lámparas va en el color de los vértices
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 520; i++) { const k = az() < 0.5; x.fillStyle = k ? `rgba(40,46,70,${0.06 + az() * 0.2})` : `rgba(255,255,255,${0.2 + az() * 0.6})`; x.fillRect(az() * 256, az() * 256, 1 + az() * 2, 1 + az() * 2); }
  x.strokeStyle = 'rgba(0,0,0,.42)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(XE - XO, 2 * ZF); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  const puestos = Object.values(REPARTO).flat(), sombra = (X, Z) => { let k = 0; for (const [, x, z] of puestos) k = Math.max(k, Math.exp(-((X - x) ** 2 + (Z - z) ** 2) / 0.45)); return 1 - 0.5 * k; }; // más oscuro bajo cada máquina
  const gp = new THREE.PlaneGeometry(XE - XO, 2 * ZF, 28, 50), pp = gp.attributes.position, cp = new Float32Array(pp.count * 3);
  for (let i = 0; i < pp.count; i++) { const X = pp.getX(i) + (XE + XO) / 2, Zp = -pp.getY(i), l = 0.6 + 0.62 * luzTecho(Zp) * (Math.exp(-((X + 1.7) ** 2) / 2.2) + Math.exp(-((X - 1.9) ** 2) / 2.2)), b = Math.min(1, 0.45 + 0.4 * Math.min(X - XO, XE - X)) * sombra(X, Zp); cp.set([0.046 * l * b, 0.050 * l * b, 0.070 * l * b], i * 3); }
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
