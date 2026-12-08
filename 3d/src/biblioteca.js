// LODE · librería de movimientos del avatar real (v207).
// Cada ejercicio se escribe RESPECTO DEL CUERPO MEDIDO: primero se coloca el tronco (pelvis, inclinación, curva de la
// columna, cabeza, escápulas) y el rig devuelve dónde quedan hombros, caderas, cabeza y la superficie del pecho; manos,
// pies y equipo se calculan a partir de esos puntos. Así cualquier avatar de Mixamo cae en su sitio con su propia talla.
//
// Un ejercicio («spec») define:
//   equipo: { tipo: 'barra' | 'mancuernas' | 'pila' | 'corporal', ... }   tempo: { con, arriba, exc, abajo } (s)
//   cuerpo(p)        -> parámetros del tronco (ver tronco())            p = 0 estirado … 1 contraído
//   manos(p, A)      -> { L, R }  con mano(grip, dedos, palma, codo, cierre)   A = puntos del cuerpo en esa fase
//   piernas(p, A)    -> { pie: { L, R }, rodilla: { L, R } }
//   barra(p, A)      -> { pos, eje }          (barra o mango que sigue a las manos)
//   props(mats, A0)  -> Group con muebles (banco, máquina…) colocados respecto del cuerpo en p = 0
//   pila, subida(p, A), cables(p, A) -> poleas: dónde está la pila, cuánto sube, por dónde pasa cada cable
//   rom: [...]       -> rango de movimiento esperado (lo comprueba la revisión automática)
import * as THREE from 'three';
import { banco, rack, polea, caja } from './equipo.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const n = (x, y, z) => V(x, y, z).normalize();
export const lerp = (a, b, t) => a + (b - a) * t;
export const vl = (a, b, t) => a.clone().lerp(b, t);
export const suave = (t) => t * t * (3 - 2 * t);
const RAD = Math.PI / 180;
const EX = V(1, 0, 0), EY = V(0, 1, 0), EZ = V(0, 0, 1);
const qEje = (eje, grados) => new THREE.Quaternion().setFromAxisAngle(eje, grados * RAD);

/* ---------- tronco: ángulos sencillos -> vectores de la pose ----------
   pelvis: V      pitch: inclinación (0 erguido, + hacia delante, 90 boca abajo, -90 boca arriba)   yaw: hacia dónde mira (0 = +Z)
   roll: inclinación lateral   curva: flexión de la columna (+ se encorva, - se arquea)   giro: rotación del pecho
   cabeza: flexión del cuello (+ mira abajo)   esc: { L: [elevación, protracción], R: [...] } (m, escápulas) */
export function tronco(o) {
  const qB = qEje(EY, o.yaw || 0).multiply(qEje(EX, o.pitch || 0)).multiply(qEje(EZ, o.roll || 0));
  const c = o.curva || 0, g = o.giro || 0;
  const qS = qB.clone().multiply(qEje(EX, c * 0.45)).multiply(qEje(EY, g * 0.5));
  const qC = qB.clone().multiply(qEje(EX, c)).multiply(qEje(EY, g));
  const qH = qC.clone().multiply(qEje(EX, o.cabeza || 0)).multiply(qEje(EY, o.giroCabeza || 0));
  const esc = o.esc || {};
  const clav = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) { const e = esc[k] || [0, 0]; clav[k] = V(s, 0.1 + e[0] * 4, -0.15 + e[1] * 4); }
  return {
    pelvis: o.pelvis.clone(), up: EY.clone().applyQuaternion(qB), fwd: EZ.clone().applyQuaternion(qB),
    spine: EY.clone().applyQuaternion(qS), chest: EY.clone().applyQuaternion(qC), chestFwd: EZ.clone().applyQuaternion(qC),
    head: EY.clone().applyQuaternion(qH), clav
  };
}
// mano: dónde agarra (centro del puño), hacia dónde apuntan los dedos, hacia dónde mira la palma, hacia dónde va el codo
export function mano(grip, dedos, palma, codo, cierre = 1) {
  const d = dedos.clone().normalize();
  const eje = d.clone().cross(palma).normalize();
  return { grip, dir: d, eje, polo: codo.clone().normalize(), cierre };
}
// pie apoyado: tobillo sobre el punto (x, y, z) del suelo, punta hacia dir
export const pie = (x, z, dir = n(0, 0, 1), y = 0.085, arriba = null) => ({ tobillo: V(x, y, z), dir: dir.clone().normalize(), arriba });

// tumbado boca arriba sobre un banco a altura «banco»: glúteos y parte alta de la espalda apoyados (sin hundirse)
export function tumbado(M, banco, z = 0.2) {
  const L = M.dyPecho, dz = M.dzPecho, quiere = M.espaldaZ(0) - M.atrasHips; // Spine2 sobre el banco lo que sobresale su espalda
  // y(Spine2) - y(Hips) = L·cos(θ) − dz·sin(θ) con θ ≈ −90°
  let mejor = -90, err = 9;
  for (let t = -100; t <= -70; t += 0.25) { const r = t * RAD, e = Math.abs(L * Math.cos(r) - dz * Math.sin(r) - quiere); if (e < err) { err = e; mejor = t; } }
  return { pelvis: V(0, banco + M.atrasHips + 0.004, z), pitch: mejor };
}
// altura del agarre (y) a la que el codo queda a «grados» con la mano orientada como «mn», agarre en (x, ?, z)
// usa la muñeca real: centro del puño − desplazamiento del puño en el marco de la mano (G medido en el avatar)
export function alturaBloqueo(spec, k, hombro, mn, x, z, grados) {
  const M = spec.M, G = spec._rig.G[k];
  const yv = mn.dir, xv = mn.eje, zv = xv.clone().cross(yv).normalize();
  const off = xv.clone().multiplyScalar(G.x).addScaledVector(yv, G.y).addScaledVector(zv, G.z);
  const lim = Math.sqrt(M.brazo ** 2 + M.antebrazo ** 2 - 2 * M.brazo * M.antebrazo * Math.cos(grados * RAD));
  const w = V(x, 0, z).sub(off).sub(hombro); // muñeca − hombro sin la altura
  const h2 = lim * lim - w.x * w.x - w.z * w.z;
  return hombro.y + off.y + Math.sqrt(Math.max(0.0001, h2)) - 0; // y del agarre
}
// sentado en un asiento de altura «asiento»
export const sentado = (M, asiento, z = 0) => V(0, asiento + M.sentado + 0.012, z);

/* ---------- puntos del cuerpo en una fase (medidos con el rig) ---------- */
function anclas(rig, T) {
  const r = rig.tronco(T), M = rig.M;
  const qP = r.qPecho;
  const nP = EZ.clone().applyQuaternion(qP);   // normal del pecho (hacia delante)
  const uP = EY.clone().applyQuaternion(qP);   // a lo largo del tronco hacia la cabeza
  r.cabezaC = r.cabeza.clone().add(M.cabeza.c.clone().applyQuaternion(r.qCabeza));
  r.cabezaR = M.cabeza.r;
  r.nPecho = nP; r.uPecho = uP;
  // punto de la superficie delantera del tronco a la altura dy (respecto del hueso Spine2), separado «fuera» metros
  r.frente = (dy, fuera = 0) => r.pecho.clone().addScaledVector(uP, dy).addScaledVector(nP, M.frenteZ(dy) + fuera);
  r.hombroM = r.hombro.L.clone().add(r.hombro.R).multiplyScalar(0.5);
  r.caderaM = r.cadera.L.clone().add(r.cadera.R).multiplyScalar(0.5);
  return r;
}

/* ---------- de spec a definición que usa el motor ---------- */
export function definir(rig, spec) {
  const M = rig.M;
  let ultP = NaN, ultA = null;
  const A = (p) => { if (p !== ultP || !ultA) { ultA = anclas(rig, tronco(spec.cuerpo(p, M))); ultP = p; } return ultA; };
  const def = Object.assign(Object.create(spec), {
    nuevo: true, M, A,
    equipo: spec.equipo.tipo, eq: spec.equipo,
    lineas: spec.lineas || ['L', 'R'],
    tempo: spec.tempo || { con: 1, arriba: 0.3, exc: 1.6, abajo: 0.3 },
    agarres(p) { const a = A(p); return spec.manos(p, a, M); },
    pose(p) {
      const T = tronco(spec.cuerpo(p, M));
      const a = A(p);
      const m = spec.manos(p, a, M), pi = spec.piernas(p, a, M);
      return Object.assign(T, { mano: m, codo: { L: m.L.polo, R: m.R.polo }, pie: pi.pie, rodilla: pi.rodilla });
    },
    props(mats) { return spec.props ? spec.props(mats, A(0), M) : new THREE.Group(); }
  });
  if (spec.barra) def.barra = (p) => spec.barra(p, A(p), M);
  if (spec.cables) def.cables = (p) => spec.cables(p, A(p), M, def.agarres(p));
  if (spec.subida) def.subida = (p) => spec.subida(p, A(p), M);
  if (spec.partes) def.partes = (mats) => spec.partes(mats, A(0), M);
  return def;
}

/* ---------- piezas de las poleas ---------- */
// barra larga de jalón: recta en el centro y los extremos doblados hacia abajo
export function barraJalon(mats, ancho = 1.2) {
  const g = new THREE.Group();
  const cil = (len, r, mat, x, y, rz = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), mat); m.rotation.z = Math.PI / 2 + rz; m.position.set(x, y, 0); g.add(m); return m; };
  const recta = ancho * 0.8;
  cil(recta, 0.0145, mats.acero, 0, 0);
  for (const s of [1, -1]) cil(ancho * 0.17, 0.0145, mats.acero, s * (recta / 2 + ancho * 0.075), -0.022, s * 0.3);
  const ojo = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 8, 16), mats.acero); ojo.position.y = 0.032; g.add(ojo);
  return g;
}

/* ====================================================================
   PILOTO (corregido tras la revisión de v206)
   ==================================================================== */
export const SPECS = {};

/* ---------- PRESS DE BANCA: la barra baja a la parte media-baja del pecho ---------- */
SPECS.pressBanca = {
  equipo: { tipo: 'barra' },
  musculos: [['pecho_med', 'pecho_inf'], ['triceps'], ['delt_ant']],
  tempo: { con: 1, arriba: 0.3, exc: 1.8, abajo: 0.25 },
  banco: 0.44,
  cuerpo(p, M) { const t = tumbado(M, 0.44); return { pelvis: t.pelvis, pitch: t.pitch, giro: -2.4, curva: -3 - 2 * p, cabeza: 4, esc: { L: [0, -0.012 * p], R: [0, -0.012 * p] } }; },
  ancho(A) { return Math.max(0.38, Math.abs(A.hombro.L.x) * 1.8); },
  barra(p, A, M) {
    const ancho = this.ancho(A), sh = A.hombroM, lat = ancho - Math.abs(A.hombro.L.x);
    // abajo: toca la parte media-baja del pecho (unos 6 cm bajo la línea de los pezones)
    const abajo = A.frente(-0.07, 0.0145 + 0.006);
    // bloqueo: la altura a la que llega el brazo que menos alcanza (codo ~172°), con cada hombro real
    let yTop = 9;
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const mn = mano(V(0, 0, 0), n(0, 1, -0.3), n(0, 0.3, 1), V(1, 0, 0));
      yTop = Math.min(yTop, alturaBloqueo(this, k, A.hombro[k], mn, s * ancho, sh.z + 0.01, 174));
    }
    const arriba = V(0, yTop, sh.z + 0.01);
    const q = Math.sin(p * Math.PI / 2); // curva en J: sube y vuelve sobre los hombros
    const pos = V(0, lerp(abajo.y, arriba.y, p), lerp(abajo.z, arriba.z, q));
    return { pos, eje: V(1, 0, 0) };
  },
  manos(p, A) {
    const b = this.barra(p, A, this.M || A).pos, ancho = this.ancho(A), r = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * ancho, b.y, b.z), n(0, 1, -0.3), n(0, 0.3, 1), n(s * 0.8, -1, 0.5));
    return r;
  },
  piernas(p, A, M) {
    const z = A.caderaM.z + M.muslo * 0.95;
    return { pie: { L: pie(0.3, z, n(0.18, -0.05, 1)), R: pie(-0.3, z, n(-0.18, -0.05, 1)) }, rodilla: { L: n(0.2, 1, 0.6), R: n(-0.2, 1, 0.6) } };
  },
  props(mats) {
    const g = new THREE.Group();
    const b = banco(mats, 1.22); b.position.z = -0.12; g.add(b);
    g.add(rack(mats, -0.62));
    return g;
  },
  pies: [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]],
  sombrasFijas: [[0, 0, -0.12, 0.34, 0.68, 0.6]],
  vistas: { lado: { az: 62, el: 22 }, frente: { az: 12, el: 24 }, atras: { az: 200, el: 30 }, arriba: { az: 90, el: 72 } },
  rom: [{ art: 'codo', lado: 'L', p0: [45, 100], p1: [160, 180] }, { art: 'codo', lado: 'R', p0: [45, 100], p1: [160, 180] }]
};

/* ---------- REMO CON MANCUERNA: rodilla y mano del mismo lado en el banco, espalda casi paralela al banco,
   el codo sube solo hasta la línea del tronco tirando hacia la cadera ---------- */
SPECS.remoMancuerna = {
  equipo: { tipo: 'mancuernas', manos: ['R'], una: true },
  mano: 'R',
  musculos: [['dorsal'], ['romboides', 'trap_med'], ['delt_post'], ['biceps']],
  tempo: { con: 1, arriba: 0.4, exc: 1.6, abajo: 0.3 },
  lineas: ['R'],
  bancoX: -0.13,
  cuerpo(p, M) {
    const y = this.banco + M.tibiaDelante + 0.01 + M.muslo * 0.98 - M.cadera.y;  // muslo izquierdo vertical, rodilla sobre el banco
    return { pelvis: V(0, y, 0.32), pitch: 80, yaw: 180, curva: -5, cabeza: 2, giro: -4 * p,
      esc: { L: [0, 0], R: [0.012 * p - 0.01 * (1 - p), -0.03 * p + 0.025 * (1 - p)] } };
  },
  manos(p, A, M) {
    const sh = A.hombro.R, hip = A.cadera.R;
    const q = suave(p);
    const abajo = V(sh.x + 0.03, sh.y - M.alc(170), sh.z - 0.03);
    // arriba: el codo queda a la altura del tronco y el antebrazo vertical; la mancuerna junto a la cadera
    const zArriba = sh.z + M.brazo * 0.9;
    const arriba = V(sh.x + 0.06, sh.y - (M.antebrazo + M.mano) + 0.03, zArriba);
    const grip = V(lerp(abajo.x, arriba.x, q), lerp(abajo.y, arriba.y, p), lerp(abajo.z, arriba.z, q));
    const shL = A.hombro.L;
    return {
      R: mano(grip, n(0, -1, 0.05 * p), V(-1, 0, 0), n(0.15, lerp(-0.2, 0.4, p), 1)),
      L: mano(V(A.cadera.L.x + 0.03, this.banco + M.palma + 0.012, shL.z - 0.05), n(0, -0.15, -1), V(0, -1, 0), n(-0.6, 0.3, 1), 0)
    };
  },
  banco: 0.48,
  piernas(p, A, M) {
    const hL = A.cadera.L;
    return {
      // rodilla izquierda sobre el banco (bajo la cadera) y espinilla apoyada hacia atrás; pie derecho en el suelo
      pie: { L: pie(hL.x + 0.02, hL.z + M.tibia * 0.97, n(0, -0.6, 1), this.banco + M.tibiaDelante + 0.02 - (M.tobillo - 0.085)), R: pie(0.38, A.cadera.R.z + 0.3, n(0.25, 0, -1)) },
      rodilla: { L: n(0, -1, -0.3), R: n(0.2, 0, -1) }
    };
  },
  props(mats, A) {
    const g = new THREE.Group();
    // el pie izquierdo cuelga por el extremo de atrás del banco (como se hace de verdad)
    const b = banco(mats, 1.25, 0.48); b.position.set(A.cadera.L.x + 0.02, 0, A.cadera.L.z + this.M.tibia * 0.78 - 0.625); g.add(b);
    return g;
  },
  pies: [['RightFoot', 0.08, 0.13]],
  sombrasFijas: [[-0.13, 0, 0.27, 0.32, 0.7, 0.6]],
  vistas: { lado: { az: 90, el: 10 }, frente: { az: 205, el: 16 }, atras: { az: 335, el: 18 }, arriba: { az: 90, el: 70 } },
  rom: [{ art: 'codo', lado: 'R', p0: [150, 180], p1: [70, 110] }, { art: 'codoTronco', lado: 'R', p1: [-0.06, 0.06] }]
};

/* ---------- JALÓN AL PECHO: la barra baja POR DELANTE de la cara hasta la clavícula, tronco 10-15° atrás, pecho arriba;
   muslos bajo los rodillos; el cable siempre tenso de la barra a la polea ---------- */
SPECS.jalonPecho = {
  equipo: { tipo: 'pila' },
  musculos: [['dorsal'], ['trap_med', 'romboides'], ['biceps'], ['delt_post']],
  tempo: { con: 1, arriba: 0.35, exc: 1.8, abajo: 0.3 },
  asiento: 0.48,
  cuerpo(p, M) { return { pelvis: sentado(M, 0.48), pitch: -(10 + 5 * suave(p)), curva: -6 * p, cabeza: -2 * p, esc: { L: [0.03 * (1 - p) - 0.01 * p, -0.015 * p], R: [0.03 * (1 - p) - 0.01 * p, -0.015 * p] } }; },
  ancho(A) { return Math.max(0.4, Math.abs(A.hombro.L.x) * 1.85); },
  arriba(A0, M) {
    const lat = this.ancho(A0) - Math.abs(A0.hombro.L.x);
    return V(0, A0.hombroM.y + Math.sqrt(Math.max(0.01, (M.alcance * 0.97) ** 2 - lat * lat - 0.0025)), A0.hombroM.z + 0.05);
  },
  barra(p, A, M) {
    const A0 = this.A0 || (this.A0 = definirA0(this, M));
    const top = this.arriba(A0, M);
    const bajo = A.frente(0.065, 0.0145 + 0.012);         // parte alta del pecho, justo bajo la clavícula
    const q = suave(p);
    const pos = V(0, lerp(top.y, bajo.y, p), lerp(top.z, bajo.z, Math.pow(q, 0.8)));
    // nunca por la cabeza: si la barra entra en la esfera de la cabeza (con margen), se adelanta
    const c = A.cabezaC, rr = A.cabezaR * 0.9 + 0.0145 + 0.025;
    const dy = pos.y - c.y;
    if (Math.abs(dy) < rr) { const zMin = c.z + Math.sqrt(rr * rr - dy * dy); if (pos.z < zMin) pos.z = zMin; }
    return { pos, eje: V(1, 0, 0) };
  },
  manos(p, A, M) {
    const b = this.barra(p, A, M).pos, ancho = this.ancho(A), r = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * ancho, b.y, b.z), n(s * lerp(0.12, 0.04, p), 1, 0.06), n(0, -0.1, 1), n(s * 0.6, -1, -0.45));
    return r;
  },
  piernas(p, A, M) {
    const h = A.caderaM;
    return { pie: { L: pie(0.15, h.z + M.muslo + 0.06, n(0.1, -0.1, 1)), R: pie(-0.15, h.z + M.muslo + 0.06, n(-0.1, -0.1, 1)) }, rodilla: { L: n(0, 1, 1), R: n(0, 1, 1) } };
  },
  pila: V(0, 0, 1.02),
  polea1(M) { const A0 = this.A0 || (this.A0 = definirA0(this, M)); const t = this.arriba(A0, M); return V(0, 2.22, t.z); },
  subida(p, A, M) { return this.barra(0, this.A0 || A, M).pos.y - this.barra(p, A, M).pos.y; },
  cables(p, A, M) {
    const b = this.barra(p, A, M).pos, p1 = this.polea1(M);
    return [[b.clone().add(V(0, 0.038, 0)), p1.clone().add(V(0, -0.05, 0)), V(0, 2.22 + 0.05, this.pila.z), null]];
  },
  partes(mats, A0, M) {
    const g = barraJalon(mats, this.ancho(A0) * 2 + 0.3);
    return [{ obj: g, upd: (p, A) => { g.position.copy(this.barra(p, A, M).pos); } }];
  },
  props(mats, A0, M) {
    const g = new THREE.Group();
    const h = A0.caderaM;
    g.add(caja(mats, 'tapiz', 0.36, 0.07, 0.38, 0, this.asiento - 0.035, h.z - 0.02, 0.025)); // asiento
    g.add(caja(mats, 'marco', 0.08, this.asiento - 0.07, 0.08, 0, (this.asiento - 0.07) / 2, h.z - 0.02));
    g.add(caja(mats, 'marco', 0.08, 0.05, 1.1, 0, 0.025, 0.48));
    // rodillos SOBRE los muslos, cerca de las rodillas: altura = muslo + su grosor + radio del rodillo
    const zR = h.z + M.muslo * 0.72, yR = h.y + M.musloDelante + 0.055 + 0.008;
    g.add(caja(mats, 'marco', 0.05, yR - 0.05, 0.05, 0, (yR - 0.05) / 2, zR + 0.06));
    g.add(caja(mats, 'marco', 0.05, 0.05, 0.1, 0, yR, zR + 0.03));
    for (const s of [1, -1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 20), mats.tapiz); r.rotation.z = Math.PI / 2; r.position.set(s * 0.13, yR, zR); g.add(r); }
    const zp = this.pila.z + 0.1, p1 = this.polea1(M);
    g.add(caja(mats, 'marco', 0.07, 2.36, 0.07, 0.2, 1.18, zp), caja(mats, 'marco', 0.07, 2.36, 0.07, -0.2, 1.18, zp)); // columnas
    g.add(caja(mats, 'marco', 0.47, 0.07, 0.07, 0, 2.33, zp));
    g.add(caja(mats, 'marco', 0.07, 0.07, zp - p1.z + 0.1, 0, 2.33, (zp + p1.z) / 2)); // brazo superior
    g.add(caja(mats, 'marco', 0.5, 0.04, 0.4, 0, 0.02, this.pila.z));
    for (const q of [p1, V(0, 2.22, this.pila.z)]) { const pl = polea(mats); pl.position.copy(q); pl.rotation.y = Math.PI / 2; g.add(pl); }
    return g;
  },
  pies: [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]],
  sombrasFijas: [[0, 0, -0.02, 0.3, 0.3, 0.55], [0, 0, 1.02, 0.32, 0.18, 0.5]],
  vistas: { lado: { az: 90, el: 8 }, frente: { az: 32, el: 12 }, atras: { az: 180, el: 16 }, arriba: { az: 115, el: 62 } },
  rom: [{ art: 'codo', lado: 'L', p0: [150, 180], p1: [50, 100] }, { art: 'barraCabeza', min: 0.02 }]
};
// puntos del cuerpo en p = 0 sin depender del orden de las llamadas (se recalcula con el rig guardado en la spec)
function definirA0(spec, M) { return spec._rig ? anclas(spec._rig, tronco(spec.cuerpo(0, M))) : null; }

/* ---------- registro de clips del avatar: se construyen al pedirlos (no al cargar) ---------- */
export function crearDefs(rig) {
  const out = {};
  for (const [k, s] of Object.entries(SPECS)) {
    let d = null;
    Object.defineProperty(out, k, { enumerable: true, get() { if (!d) { const sp = Object.assign(Object.create(s), { _rig: rig, M: rig.M }); d = definir(rig, sp); } return d; } });
  }
  return out;
}
