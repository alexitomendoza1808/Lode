// LODE · clips del avatar real (v206). Igual que ejercicios.js, pero cada trayectoria se calcula con las medidas del
// esqueleto (M: largo de brazo, altura del hombro sobre la pelvis, etc.), así sirven para cualquier avatar de Mixamo.
// Se reutilizan el equipo, los muebles y las vistas de ejercicios.js; aquí solo cambia dónde está el cuerpo.
import * as THREE from 'three';
import { CLIPS } from './ejercicios.js';
import { baseQ } from './cuerpo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const n = (x, y, z) => V(x, y, z).normalize();
const lerp = (a, b, t) => a + (b - a) * t;
// hombro (articulación) de un lado con el tronco orientado por up/fwd
function hombro(M, pelvis, up, fwd, s) {
  const q = baseQ(up, fwd);
  return pelvis.clone().add(V(s * M.hombro.x, M.hombro.y, M.hombro.z).applyQuaternion(q));
}

export function clipsAvatar(M) {
  const D = {};

  /* ---------------- PRESS DE BANCA ---------------- */
  {
    const B = CLIPS.pressBanca;
    const banco = 0.44, espalda = 0.1;
    const pelvis = V(0, banco + espalda, 0.2), up = n(0, 0.06, -1), fwd = n(0, 1, 0.06);
    const sh = hombro(M, pelvis, up, fwd, 1);
    const ancho = Math.max(0.36, Math.abs(sh.x) * 1.65);
    const lateral = ancho - Math.abs(sh.x);
    const yArriba = sh.y + Math.sqrt(Math.max(0.01, (M.alcance * 0.965) ** 2 - lateral ** 2));
    const yAbajo = banco + 0.27;
    const pies = pelvis.z + M.muslo * 0.95; // pies bajo las rodillas, muslo casi horizontal
    D.pressBanca = Object.assign(Object.create(B), {
      // de lado, un poco más desde los pies y desde arriba: así el disco cercano no tapa el cuerpo
      vistas: Object.assign({}, B.vistas, { lado: { az: 62, el: 22 } }),
      barra(p) {
        const y = lerp(yAbajo, yArriba, p);
        const z = sh.z + lerp(0.12, -0.005, Math.sin(p * Math.PI / 2));
        return { pos: V(0, y, z), eje: V(1, 0, 0) };
      },
      agarres(p) {
        const b = this.barra(p).pos, r = {};
        for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = { grip: V(s * ancho, b.y, b.z), dir: n(0, 1, -0.3), eje: V(1, 0, 0), polo: n(s * 0.8, -1, 0.5) };
        return r;
      },
      pose(p) {
        const a = this.agarres(p);
        return {
          pelvis, up, fwd,
          spine: n(0, 0.12, -1), chest: n(0, 0.05 + 0.02 * p, -1), chestFwd: n(0, 1, 0.08), head: n(0, -0.1, -1),
          clav: { L: V(1, 0.06, -0.2 - 0.08 * p), R: V(-1, 0.06, -0.2 - 0.08 * p) },
          mano: a, codo: { L: a.L.polo, R: a.R.polo },
          pie: { L: { tobillo: V(0.3, 0.085, pies), dir: n(0.18, -0.05, 1) }, R: { tobillo: V(-0.3, 0.085, pies), dir: n(-0.18, -0.05, 1) } },
          rodilla: { L: n(0.2, 1, 0.6), R: n(-0.2, 1, 0.6) }
        };
      }
    });
  }

  /* ---------------- REMO CON MANCUERNA ---------------- */
  {
    const B = CLIPS.remoMancuerna;
    const pelvis = V(0, 0.9, 0.32), up = n(0, 0.14, -1), fwd = n(0, -1, -0.14);
    const sh = hombro(M, pelvis, up, fwd, -1); // brazo que trabaja: derecho (+x en esta pose)
    const shL = hombro(M, pelvis, up, fwd, 1);
    D.remoMancuerna = Object.assign(Object.create(B), {
      agarres(p) {
        const q = Math.pow(p, 1.15);
        const abajo = V(sh.x - 0.03, sh.y - M.alcance * 0.96, sh.z - 0.03);
        const arriba = V(sh.x - 0.02, pelvis.y - 0.08, pelvis.z - 0.16);
        return {
          R: { grip: V(lerp(abajo.x, arriba.x, p), lerp(abajo.y, arriba.y, p), lerp(abajo.z, arriba.z, q)), dir: n(0, -1, lerp(0, 0.15, p)), eje: V(0, 0, -1), polo: n(0.25, lerp(0.4, 1, p), 0.6) },
          L: { grip: V(shL.x + 0.03, 0.445 + 0.035, shL.z - 0.14), dir: n(0, -0.3, -1), eje: null, polo: n(-0.5, 0.2, 1), cierre: 0.15 }
        };
      },
      pose(p) {
        const a = this.agarres(p);
        return {
          pelvis, up, fwd,
          spine: n(0, 0.1 + 0.02 * p, -1), chest: n(0.03 * p, 0.06, -1), chestFwd: n(0.1 * p, -1, 0), head: n(0, -0.25, -1),
          clav: { L: V(1, 0.08, -0.12), R: V(-1, 0.08 + 0.05 * p, -0.12 - 0.35 * p) },
          mano: a, codo: { L: a.L.polo, R: a.R.polo },
          pie: { L: { tobillo: V(-0.11, 0.49, 0.82), dir: n(0, -0.45, 1), arriba: n(0, 1, 0.45) }, R: { tobillo: V(0.33, 0.085, 0.46), dir: n(0.2, 0, -1) } },
          rodilla: { L: n(0, -1, -0.5), R: n(0.15, 0, -1) }
        };
      }
    });
  }

  /* ---------------- JALÓN AL PECHO ---------------- */
  {
    const B = CLIPS.jalonPecho;
    const pelvis = V(0, 0.48 + M.sentado, -0.01);
    const tronco = (p) => { const lean = 0.1 + 0.12 * p; return { lean, up: n(0, 1, -lean * 0.5), fwd: n(0, lean * 0.5, 1) }; };
    const t0 = tronco(0), t1 = tronco(1);
    const sh0 = hombro(M, pelvis, t0.up, t0.fwd, 1), sh1 = hombro(M, pelvis, t1.up, t1.fwd, 1);
    const ancho = Math.max(0.38, Math.abs(sh0.x) * 1.75), lateral = ancho - Math.abs(sh0.x);
    const yArriba = sh0.y + Math.sqrt(Math.max(0.01, (M.alcance * 0.96) ** 2 - lateral ** 2 - 0.03 ** 2));
    const yAbajo = sh1.y + 0.05;
    const barraY = [yArriba, yAbajo];
    D.jalonPecho = Object.assign(Object.create(B), {
      barraY,
      barra(p) {
        const y = lerp(barraY[0], barraY[1], p);
        const z = lerp(sh0.z + 0.03, sh1.z + 0.2, Math.pow(p, 1.5));
        return { pos: V(0, y, z), eje: V(1, 0, 0) };
      },
      agarres(p) {
        const b = this.barra(p).pos, r = {};
        for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = { grip: V(s * ancho, b.y, b.z), dir: n(s * lerp(0.15, 0.05, p), 1, 0.08), eje: V(1, 0, 0), polo: n(s * 0.6, -1, -0.45) };
        return r;
      },
      pose(p) {
        const a = this.agarres(p), { lean, up, fwd } = tronco(p);
        return {
          pelvis, up, fwd,
          spine: n(0, 1, -lean), chest: n(0, 1, -(lean + 0.06 * p)), chestFwd: n(0, lean, 1), head: n(0, 1, 0.08),
          clav: { L: V(1, 0.1 - 0.12 * p, -0.15 - 0.2 * p), R: V(-1, 0.1 - 0.12 * p, -0.15 - 0.2 * p) },
          mano: a, codo: { L: a.L.polo, R: a.R.polo },
          pie: { L: { tobillo: V(0.15, 0.085, 0.5), dir: n(0.1, -0.1, 1) }, R: { tobillo: V(-0.15, 0.085, 0.5), dir: n(-0.1, -0.1, 1) } },
          rodilla: { L: n(0, 1, 1), R: n(0, 1, 1) }
        };
      }
    });
  }
  return D;
}
