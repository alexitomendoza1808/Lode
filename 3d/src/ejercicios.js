// Clips del piloto. Cada uno define, en función de la fase p (0 = estirado, 1 = contraído):
// la pose del cuerpo, la trayectoria del equipo y los puntos de agarre. El clip se «hornea» en un AnimationClip;
// en vivo, las manos se vuelven a llevar a su agarre con IK cada frame.
import * as THREE from 'three';
import { banco, rack, polea, caja } from './equipo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const n = (x, y, z) => V(x, y, z).normalize();
const lerp = (a, b, t) => a + (b - a) * t;

export const CLIPS = {
  /* ---------------- PRESS DE BANCA (barra) ---------------- */
  pressBanca: {
    equipo: 'barra',
    tempo: { con: 1, arriba: 0.3, exc: 1.8, abajo: 0.25 },
    lineas: ['L', 'R'],
    barra(p) { // centro de la barra
      const y = lerp(0.725, 1.1, p);
      const z = -0.22 - 0.11 * Math.sin(p * Math.PI / 2);
      return { pos: V(0, y, z), eje: V(1, 0, 0) };
    },
    agarres(p) {
      const b = this.barra(p).pos;
      const r = {};
      for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = { grip: V(s * 0.4, b.y, b.z), dir: n(0, 1, -0.25), eje: V(1, 0, 0), polo: n(s * 0.75, -1, 0.55) };
      return r;
    },
    pose(p) {
      const a = this.agarres(p);
      return {
        pelvis: V(0, 0.52, 0.18), up: n(0, 0.06, -1), fwd: n(0, 1, 0.06),
        spine: n(0, 0.1, -1), chest: n(0, 0.02 + 0.02 * p, -1), chestFwd: n(0, 1, 0.05), head: n(0, -0.12, -1),
        clav: { L: V(1, 0.1, -0.15 - 0.1 * p), R: V(-1, 0.1, -0.15 - 0.1 * p) },
        mano: { L: a.L, R: a.R }, codo: { L: a.L.polo, R: a.R.polo },
        pie: { L: { tobillo: V(0.27, 0.085, 0.72), dir: n(0.15, -0.05, 1) }, R: { tobillo: V(-0.27, 0.085, 0.72), dir: n(-0.15, -0.05, 1) } },
        rodilla: { L: n(0.2, 1, 0.25), R: n(-0.2, 1, 0.25) }
      };
    },
    props(mats) {
      const g = new THREE.Group();
      const b = banco(mats, 1.22); b.position.z = -0.12; g.add(b);
      g.add(rack(mats, -0.62));
      return g;
    },
    pies: [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]],
    sombrasFijas: [[0, 0, -0.12, 0.34, 0.68, 0.6]],
    // ángulos de cámara de las pestañas (az: 0 = desde los pies, 90 = lado derecho de la persona… en grados)
    vistas: {
      lado: { az: 80, el: 12, dist: 3.9, obj: [0, 0.84, -0.05] },
      frente: { az: 12, el: 24, dist: 3.9, obj: [0, 0.8, -0.15] },
      atras: { az: 200, el: 30, dist: 3.7, obj: [0, 0.82, 0.05] },
      arriba: { az: 90, el: 72, dist: 3.5, obj: [0, 0.75, -0.05] }
    }
  },

  /* ---------------- REMO CON MANCUERNA (una mano, apoyo en banco) ---------------- */
  remoMancuerna: {
    equipo: 'mancuerna',
    mano: 'R',
    tempo: { con: 1, arriba: 0.4, exc: 1.6, abajo: 0.3 },
    lineas: ['R'],
    agarres(p) {
      const q = Math.pow(p, 1.15);
      return {
        R: { grip: V(lerp(0.2, 0.215, p), lerp(0.36, 0.8, p), lerp(-0.2, 0.02, q)), dir: n(0, -1, lerp(0, 0.12, p)), eje: V(0, 0, -1), polo: n(0.25, lerp(0.4, 1, p), 0.6) },
        L: { grip: V(-0.2, 0.47, -0.27), dir: n(0, -0.25, -1), eje: null, polo: n(-0.5, 0.2, 1) }
      };
    },
    pose(p) {
      const a = this.agarres(p);
      return {
        pelvis: V(0, 0.9, 0.3), up: n(0, 0.12, -1), fwd: n(0, -1, -0.12),
        spine: n(0, 0.08 + 0.02 * p, -1), chest: n(0.03 * p, 0.04, -1), chestFwd: n(0.1 * p, -1, 0), head: n(0, -0.25, -1),
        clav: { L: V(1, 0.1, -0.12), R: V(-1, 0.1 + 0.05 * p, -0.12 - 0.35 * p) },
        mano: a, codo: { L: a.L.polo, R: a.R.polo },
        pie: { L: { tobillo: V(-0.11, 0.49, 0.8), dir: n(0, -0.45, 1) }, R: { tobillo: V(0.33, 0.085, 0.42), dir: n(0.2, 0, -1) } },
        rodilla: { L: n(0, -1, -0.5), R: n(0.15, 0, -1) }
      };
    },
    props(mats) {
      const g = new THREE.Group();
      const b = banco(mats, 1.25); b.position.set(-0.13, 0, 0.25); g.add(b);
      return g;
    },
    pies: [['RightFoot', 0.08, 0.13]],
    sombrasFijas: [[-0.13, 0, 0.25, 0.32, 0.7, 0.6]],
    vistas: {
      lado: { az: 90, el: 10, dist: 3.6, obj: [0.05, 0.86, 0.2] },
      frente: { az: 205, el: 16, dist: 3.6, obj: [0.05, 0.82, 0.1] },
      atras: { az: 335, el: 18, dist: 3.6, obj: [0.05, 0.82, 0.2] },
      arriba: { az: 90, el: 70, dist: 3.4, obj: [0, 0.7, 0.15] }
    }
  },

  /* ---------------- JALÓN AL PECHO (polea alta) ---------------- */
  jalonPecho: {
    equipo: 'pila',
    tempo: { con: 1, arriba: 0.35, exc: 1.8, abajo: 0.3 },
    lineas: ['L', 'R'],
    barraY: [1.68, 1.12],
    barra(p) {
      const y = lerp(this.barraY[0], this.barraY[1], p);
      const z = lerp(0.0, 0.1, Math.pow(p, 1.5));
      return { pos: V(0, y, z), eje: V(1, 0, 0) };
    },
    agarres(p) {
      const b = this.barra(p).pos;
      const r = {};
      for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = { grip: V(s * 0.42, b.y, b.z), dir: n(s * lerp(0.15, 0.05, p), 1, 0.08), eje: V(1, 0, 0), polo: n(s * 0.6, -1, -0.45) };
      return r;
    },
    pose(p) {
      const a = this.agarres(p);
      const lean = 0.1 + 0.12 * p;
      return {
        pelvis: V(0, 0.585, 0), up: n(0, 1, -lean * 0.5), fwd: n(0, lean * 0.5, 1),
        spine: n(0, 1, -lean), chest: n(0, 1, -(lean + 0.06 * p)), chestFwd: n(0, lean, 1), head: n(0, 1, 0.06),
        clav: { L: V(1, 0.1 - 0.12 * p, -0.15 - 0.2 * p), R: V(-1, 0.1 - 0.12 * p, -0.15 - 0.2 * p) },
        mano: a, codo: { L: a.L.polo, R: a.R.polo },
        pie: { L: { tobillo: V(0.15, 0.085, 0.5), dir: n(0.1, -0.1, 1) }, R: { tobillo: V(-0.15, 0.085, 0.5), dir: n(-0.1, -0.1, 1) } },
        rodilla: { L: n(0, 1, 1), R: n(0, 1, 1) }
      };
    },
    pila: V(0, 0, 0.98),
    poleas: [V(0, 2.2, 0.04), V(0, 2.2, 0.98)],
    props(mats) {
      const g = new THREE.Group();
      g.add(caja(mats, 'tapiz', 0.36, 0.07, 0.36, 0, 0.445, -0.02, 0.025)); // asiento
      g.add(caja(mats, 'marco', 0.08, 0.4, 0.08, 0, 0.2, -0.02));
      g.add(caja(mats, 'marco', 0.08, 0.05, 1.1, 0, 0.025, 0.45));
      g.add(caja(mats, 'marco', 0.06, 0.5, 0.06, 0, 0.42, 0.44)); // poste de rodillos
      const rod = caja(mats, 'tapiz', 0.46, 0.11, 0.11, 0, 0.66, 0.44, 0.05); g.add(rod);
      g.add(caja(mats, 'marco', 0.07, 2.32, 0.07, 0.2, 1.16, 1.08), caja(mats, 'marco', 0.07, 2.32, 0.07, -0.2, 1.16, 1.08)); // columnas
      g.add(caja(mats, 'marco', 0.47, 0.07, 0.07, 0, 2.3, 1.08));
      g.add(caja(mats, 'marco', 0.07, 0.07, 1.2, 0, 2.3, 0.5)); // brazo superior
      g.add(caja(mats, 'marco', 0.5, 0.04, 0.4, 0, 0.02, 0.98));
      for (const p of this.poleas) { const pl = polea(mats); pl.position.copy(p); pl.rotation.y = Math.PI / 2; g.add(pl); }
      return g;
    },
    pies: [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]],
    sombrasFijas: [[0, 0, -0.02, 0.3, 0.3, 0.55], [0, 0, 0.98, 0.32, 0.18, 0.5]],
    vistas: {
      lado: { az: 90, el: 8, dist: 4.1, obj: [0, 1.22, 0.32] },
      frente: { az: 32, el: 12, dist: 4.1, obj: [0, 1.15, 0.15] },
      atras: { az: 180, el: 16, dist: 3.9, obj: [0, 1.22, 0.2] },
      arriba: { az: 115, el: 62, dist: 4.3, obj: [0, 0.95, 0.12] }
    }
  }
};

// Tempo realista: concéntrica, pausa arriba, excéntrica, pausa abajo. p = posición (0 estirado, 1 contraído)
export function fase(t, T) {
  const uno = T.con + T.arriba + T.exc + T.abajo, reps = T.ciclo || 1, tot = uno * reps;
  let u = ((t % tot) + tot) % tot;
  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
  // ciclo de varias repeticiones (zancadas caminando: izquierda y derecha): p avanza lineal de 0 a 1 en todo el ciclo y
  // «q» es la fase de la repetición en curso (para el pulso del músculo y las líneas)
  const c = u / tot;
  u -= Math.floor(u / uno) * uno;
  let r;
  if (u < T.con) r = { p: ease(u / T.con), etapa: 0, k: u / T.con };
  else if ((u -= T.con) < T.arriba) r = { p: 1, etapa: 1, k: u / T.arriba };
  else if ((u -= T.arriba) < T.exc) r = { p: 1 - ease(u / T.exc), etapa: 2, k: u / T.exc };
  else { u -= T.exc; r = { p: 0, etapa: 3, k: u / T.abajo }; }
  r.q = r.p;
  if (T.ciclo) r.p = c;
  return r;
}
export const duracion = (T) => (T.con + T.arriba + T.exc + T.abajo) * (T.ciclo || 1);
