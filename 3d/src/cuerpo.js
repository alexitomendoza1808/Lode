// Maniquí procedural (placeholder hasta tener el avatar definitivo):
// esqueleto con nombres estándar tipo Mixamo, piezas suaves pegadas a cada hueso y una máscara de músculos
// (atributo `musculo` por vértice) con los mismos 21 ids que usa la app en MUSCULOS.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const MUSC_IDS = ['', 'pecho_sup', 'pecho_med', 'pecho_inf', 'delt_ant', 'delt_lat', 'delt_post', 'trap_sup', 'trap_med', 'dorsal',
  'romboides', 'biceps', 'triceps', 'antebrazo', 'abs_sup', 'abs_inf', 'oblicuos', 'gluteos', 'cuadriceps', 'isquios', 'aductores', 'pantorrillas'];
export const MID = Object.fromEntries(MUSC_IDS.map((k, i) => [k, i]));

// medidas en metros (hombre de ~1,80 m, musculoso)
export const L = { pelvisSpine: 0.10, spine: 0.20, chest: 0.24, neck: 0.09, clavY: 0.19, clav: 0.17, arm: 0.30, fore: 0.27, palm: 0.075,
  hipW: 0.095, hipDown: 0.06, thigh: 0.45, shin: 0.44 };

/* ---------- piezas ---------- */
function etiquetar(g, id) {
  const n = g.attributes.position.count;
  g.setAttribute('musculo', new THREE.BufferAttribute(new Float32Array(n).fill(id), 1));
  g.setAttribute('uvm', g.attributes.uv.clone());
  return g;
}
// elipsoide: medidas finales (ancho x, alto y, fondo z); fibra 'y' (por defecto) o 'x' = dirección de las estrías
function elip(w, h, d, pos, id = 0, rot = null, fibra = 'y', seg = [16, 12]) {
  const g = new THREE.SphereGeometry(1, seg[0], seg[1]);
  if (fibra === 'x') { g.scale(h, w, d); g.rotateZ(-Math.PI / 2); } else g.scale(w, h, d);
  if (rot) { if (rot[0]) g.rotateX(rot[0]); if (rot[1]) g.rotateY(rot[1]); if (rot[2]) g.rotateZ(rot[2]); }
  g.translate(pos[0], pos[1], pos[2]);
  return etiquetar(g, id);
}
// cápsula a lo largo de +Y, de radio r0 (abajo) a r1 (arriba), con sección elíptica opcional
function capsula(r0, r1, len, id = 0, sx = 1, sz = 1, seg = 14) {
  const pts = [], n = 6;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * i / n; pts.push(new THREE.Vector2(Math.max(1e-4, r0 * Math.cos(a)), r0 * Math.sin(a))); }
  for (let i = 0; i <= n; i++) { const a = (Math.PI / 2) * i / n; pts.push(new THREE.Vector2(Math.max(1e-4, r1 * Math.cos(a)), len + r1 * Math.sin(a))); }
  const g = new THREE.LatheGeometry(pts, seg);
  g.scale(sx, 1, sz);
  return etiquetar(g, id);
}
function tubo(rArriba, rAbajo, alto, y, seg = 22) { // tubo abierto (perneras del short)
  const g = new THREE.CylinderGeometry(rArriba, rAbajo, alto, seg, 1, true);
  g.translate(0, y, 0);
  return etiquetar(g, 0);
}

// Piezas de cada hueso en su espacio local: +Y a lo largo del hueso, +Z cara anterior.
// En el torso +X es la izquierda del personaje; en brazos y piernas el lado externo es -s·X (s = +1 izquierda, -1 derecha).
function piezas(nombre, s) {
  const P = [], S = []; // piel, short
  const lat = -s, med = s;
  switch (nombre) {
    case 'Hips':
      P.push(elip(0.15, 0.10, 0.105, [0, 0, 0]));
      P.push(elip(0.075, 0.085, 0.065, [0.065, -0.03, -0.075], 17), elip(0.075, 0.085, 0.065, [-0.065, -0.03, -0.075], 17));
      S.push(elip(0.157, 0.118, 0.116, [0, -0.012, -0.004]));
      break;
    case 'Spine':
      P.push(elip(0.135, 0.13, 0.095, [0, 0.10, 0]));
      for (let r = 0; r < 3; r++) for (const k of [1, -1]) P.push(elip(0.032, 0.024, 0.02, [k * 0.034, 0.155 - r * 0.05, 0.083], r < 2 ? 14 : 15));
      P.push(elip(0.05, 0.035, 0.02, [0, 0.02, 0.078], 15));
      for (const k of [1, -1]) {
        P.push(elip(0.035, 0.09, 0.06, [k * 0.103, 0.09, 0.025], 16));
        P.push(elip(0.035, 0.10, 0.03, [k * 0.038, 0.10, -0.078]));
      }
      break;
    case 'Spine1':
      P.push(elip(0.155, 0.16, 0.105, [0, 0.11, 0]));
      P.push(elip(0.19, 0.07, 0.095, [0, 0.19, -0.005]));
      for (const k of [1, -1]) {
        P.push(elip(0.088, 0.062, 0.042, [k * 0.074, 0.135, 0.078], 2, [0, 0, k * -0.22], 'x'));
        P.push(elip(0.07, 0.04, 0.032, [k * 0.07, 0.185, 0.07], 1, [0, 0, k * -0.3], 'x'));
        P.push(elip(0.07, 0.034, 0.034, [k * 0.072, 0.088, 0.072], 3, null, 'x'));
        P.push(elip(0.062, 0.155, 0.06, [k * 0.125, 0.06, -0.035], 9, [0, 0, k * 0.35]));
        P.push(elip(0.078, 0.06, 0.045, [k * 0.06, 0.226, -0.035], 7, [0, 0, k * 0.6]));
        P.push(elip(0.045, 0.062, 0.028, [k * 0.05, 0.15, -0.086], 10, [0, 0, k * 0.5]));
      }
      P.push(elip(0.10, 0.11, 0.026, [0, 0.12, -0.092], 8, null, 'x'));
      break;
    case 'Neck':
      P.push(capsula(0.058, 0.055, 0.10));
      break;
    case 'Head':
      P.push(elip(0.082, 0.108, 0.098, [0, 0.10, 0.005]));
      P.push(elip(0.062, 0.06, 0.07, [0, 0.045, 0.03]));
      break;
    case 'Shoulder':
      P.push(capsula(0.034, 0.03, L.clav));
      break;
    case 'Arm':
      P.push(capsula(0.048, 0.038, L.arm, 0, 1, 1.05));
      P.push(elip(0.046, 0.088, 0.056, [lat * 0.036, 0.045, 0], 5));
      P.push(elip(0.042, 0.082, 0.042, [lat * 0.012, 0.05, 0.036], 4, [-0.25, 0, 0]));
      P.push(elip(0.042, 0.082, 0.042, [lat * 0.012, 0.05, -0.036], 6, [0.25, 0, 0]));
      P.push(elip(0.04, 0.095, 0.042, [0, 0.17, 0.03], 11));
      P.push(elip(0.045, 0.12, 0.042, [0, 0.14, -0.03], 12));
      P.push(elip(0.032, 0.07, 0.03, [lat * 0.025, 0.11, -0.02], 12));
      break;
    case 'ForeArm':
      P.push(elip(0.042, 0.042, 0.042, [0, 0, 0]));
      P.push(capsula(0.042, 0.028, L.fore));
      P.push(elip(0.045, 0.09, 0.04, [lat * 0.01, 0.07, 0.012], 13));
      break;
    case 'Hand':
      P.push(elip(0.03, 0.03, 0.028, [0, 0, 0]));
      P.push(elip(0.043, 0.055, 0.032, [0, 0.062, 0]));
      P.push(elip(0.016, 0.03, 0.016, [med * 0.035, 0.045, 0.015]));
      break;
    case 'UpLeg':
      P.push(capsula(0.085, 0.052, L.thigh));
      P.push(elip(0.068, 0.19, 0.06, [lat * 0.005, 0.21, 0.035], 18));
      P.push(elip(0.042, 0.06, 0.04, [med * 0.035, 0.36, 0.03], 18));
      P.push(elip(0.058, 0.18, 0.05, [0, 0.22, -0.035], 19));
      P.push(elip(0.042, 0.14, 0.045, [med * 0.045, 0.13, 0], 20));
      S.push(tubo(0.103, 0.094, 0.17, 0.065));
      break;
    case 'Leg':
      P.push(elip(0.052, 0.052, 0.052, [0, 0, 0]));
      P.push(capsula(0.05, 0.033, L.shin));
      P.push(elip(0.036, 0.10, 0.042, [med * 0.022, 0.11, -0.036], 21));
      P.push(elip(0.03, 0.085, 0.036, [lat * 0.02, 0.10, -0.032], 21));
      P.push(elip(0.025, 0.12, 0.025, [lat * 0.015, 0.14, 0.03]));
      break;
    case 'Foot':
      P.push(elip(0.038, 0.038, 0.038, [0, 0, 0]));
      P.push(elip(0.045, 0.12, 0.032, [0, 0.075, -0.042]));
      P.push(elip(0.036, 0.045, 0.036, [0, -0.01, -0.05]));
      P.push(elip(0.046, 0.035, 0.02, [0, 0.18, -0.056]));
      break;
  }
  return { P, S };
}

/* ---------- cuerpo ---------- */
const CACHE = new Map(); // geometrías compartidas entre cuerpos (el de la escena y el del mini-torso)
function geo(clave, lista) {
  if (!lista.length) return null;
  if (!CACHE.has(clave)) { const g = mergeGeometries(lista, false); lista.forEach((x) => x.dispose()); g.computeBoundingSphere(); CACHE.set(clave, g); }
  else lista.forEach((x) => x.dispose());
  return CACHE.get(clave);
}
export function liberarGeometrias() { CACHE.forEach((g) => g.dispose()); CACHE.clear(); }

export function crearCuerpo(matPiel, matShort) {
  const raiz = new THREE.Group();
  const H = {};
  const B = (nombre, padre, pos) => { const b = new THREE.Bone(); b.name = nombre; b.position.set(pos[0], pos[1], pos[2]); (padre ? H[padre] : raiz).add(b); H[nombre] = b; return b; };
  B('Hips', null, [0, 0, 0]);
  B('Spine', 'Hips', [0, L.pelvisSpine, 0]);
  B('Spine1', 'Spine', [0, L.spine, 0]);
  B('Neck', 'Spine1', [0, L.chest, 0]);
  B('Head', 'Neck', [0, L.neck, 0]);
  for (const [lado, s] of [['Left', 1], ['Right', -1]]) {
    B(lado + 'Shoulder', 'Spine1', [0, L.clavY, 0]);
    B(lado + 'Arm', lado + 'Shoulder', [0, L.clav, 0]);
    B(lado + 'ForeArm', lado + 'Arm', [0, L.arm, 0]);
    B(lado + 'Hand', lado + 'ForeArm', [0, L.fore, 0]);
    B(lado + 'UpLeg', 'Hips', [s * L.hipW, -L.hipDown, 0]);
    B(lado + 'Leg', lado + 'UpLeg', [0, L.thigh, 0]);
    B(lado + 'Foot', lado + 'Leg', [0, L.shin, 0]);
  }
  const mallas = [];
  for (const nombre in H) {
    const lado = nombre.startsWith('Left') ? 1 : nombre.startsWith('Right') ? -1 : 0;
    const base = nombre.replace(/^(Left|Right)/, '');
    const { P, S } = piezas(base, lado || 1);
    const gp = geo(nombre + ':p', P), gs = geo(nombre + ':s', S);
    if (gp) { const m = new THREE.Mesh(gp, matPiel); m.frustumCulled = false; H[nombre].add(m); mallas.push(m); }
    if (gs) { const m = new THREE.Mesh(gs, matShort); m.frustumCulled = false; H[nombre].add(m); mallas.push(m); }
  }
  return { raiz, H, mallas, huesos: Object.values(H) };
}

/* ---------- pose: posiciones del mundo -> rotaciones de cada hueso (con IK de dos huesos) ---------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _m = new THREE.Matrix4();
export function baseQ(Y, Zh, out = new THREE.Quaternion()) {
  const y = Y.clone().normalize();
  const z = Zh.clone().addScaledVector(y, -Zh.dot(y));
  if (z.lengthSq() < 1e-8) { z.set(0, 0, 1).addScaledVector(y, -y.z); if (z.lengthSq() < 1e-8) z.set(1, 0, 0).addScaledVector(y, -y.x); }
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  _m.makeBasis(x, y, z);
  return out.setFromRotationMatrix(_m);
}
export function baseQX(Y, Xh, out = new THREE.Quaternion()) {
  const y = Y.clone().normalize();
  const x = Xh.clone().addScaledVector(y, -Xh.dot(y)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  _m.makeBasis(x, y, z);
  return out.setFromRotationMatrix(_m);
}
// IK analítico: hombro A, objetivo C, largos a y b, polo (hacia dónde apunta el codo o la rodilla)
export function ik2(A, C, a, b, polo) {
  const dir = C.clone().sub(A);
  let d = dir.length();
  dir.divideScalar(d || 1);
  d = Math.min(Math.max(d, Math.abs(a - b) + 1e-3), a + b - 1e-3);
  const x = (a * a - b * b + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(a * a - x * x, 0));
  const p = polo.clone().addScaledVector(dir, -polo.dot(dir));
  if (p.lengthSq() < 1e-8) p.set(0, 1, 0);
  p.normalize();
  const medio = A.clone().addScaledVector(dir, x).addScaledVector(p, h);
  return { medio, fin: A.clone().addScaledVector(dir, d), plano: p };
}
// v212: eje secundario estable de un hueso: si la referencia (rodilla/codo) se alinea con el hueso, baseQ queda indeterminado
// y el hueso gira de golpe entre dos cuadros; se mezcla suavemente con el plano de flexión del IK (siempre ⟂ a la línea)
export function ejeEstable(y, ref, plano) {
  const yn = y.clone().normalize(), r = ref.clone().normalize(), c = Math.abs(yn.dot(r));
  const w = Math.min(1, Math.max(0, (c - 0.75) / 0.2)), k = w * w * (3 - 2 * w);
  if (k <= 0) return ref;
  const pl = plano.clone().multiplyScalar(Math.sign(plano.dot(r)) || 1);
  return r.multiplyScalar(1 - k).addScaledVector(pl, k);
}

// P: { pelvis, up, fwd, spine, chest, chestFwd, head, clav:{L,R} (local), mano:{L,R}:{grip, dir, eje?}, codo:{L,R}, pie:{L,R}:{tobillo, dir}, rodilla:{L,R} }
export function posar(C, P) {
  const W = {}; // nombre -> {p, q}
  const put = (n, p, q) => { W[n] = { p, q }; };
  const qH = baseQ(P.up, P.fwd);
  put('Hips', P.pelvis.clone(), qH);
  const sp0 = P.pelvis.clone().addScaledVector(V(0, 1, 0).applyQuaternion(qH), L.pelvisSpine);
  const qS = baseQ(P.spine, P.fwd);
  put('Spine', sp0, qS);
  const ch0 = sp0.clone().addScaledVector(P.spine.clone().normalize(), L.spine);
  const cf = P.chestFwd || P.fwd;
  const qC = baseQ(P.chest, cf);
  put('Spine1', ch0, qC);
  const n0 = ch0.clone().addScaledVector(P.chest.clone().normalize(), L.chest);
  const qN = baseQ(P.head, cf);
  put('Neck', n0, qN);
  put('Head', n0.clone().addScaledVector(P.head.clone().normalize(), L.neck), qN.clone());
  for (const [lado, s, k] of [['Left', 1, 'L'], ['Right', -1, 'R']]) {
    // brazo
    const c0 = ch0.clone().addScaledVector(V(0, 1, 0).applyQuaternion(qC), L.clavY);
    const cl = (P.clav && P.clav[k]) || V(s, 0.1, -0.15);
    const clW = cl.clone().normalize().applyQuaternion(qC);
    put(lado + 'Shoulder', c0, baseQ(clW, V(0, 0, 1).applyQuaternion(qC)));
    const hombro = c0.clone().addScaledVector(clW, L.clav);
    const m = P.mano[k];
    const muneca = m.grip.clone().addScaledVector(m.dir.clone().normalize(), -L.palm);
    const polo = P.codo[k];
    const { medio: codo, fin } = ik2(hombro, muneca, L.arm, L.fore, polo);
    const ant = polo.clone().negate();
    put(lado + 'Arm', hombro, baseQ(codo.clone().sub(hombro), ant));
    put(lado + 'ForeArm', codo, baseQ(fin.clone().sub(codo), ant));
    put(lado + 'Hand', fin, m.eje ? baseQX(m.dir, m.eje) : baseQ(m.dir, ant));
    // pierna
    const cadera = P.pelvis.clone().add(V(s * L.hipW, -L.hipDown, 0).applyQuaternion(qH));
    const pie = P.pie[k], rp = P.rodilla[k];
    const { medio: rodilla, fin: tob } = ik2(cadera, pie.tobillo, L.thigh, L.shin, rp);
    put(lado + 'UpLeg', cadera, baseQ(rodilla.clone().sub(cadera), rp));
    put(lado + 'Leg', rodilla, baseQ(tob.clone().sub(rodilla), rp));
    put(lado + 'Foot', tob, baseQ(pie.dir, pie.arriba || V(0, 1, 0)));
  }
  // de mundo a local (cada hueso respecto de su padre)
  const inv = new THREE.Quaternion();
  for (const b of C.huesos) {
    const w = W[b.name];
    if (!w) continue;
    const padre = b.parent && W[b.parent.name];
    if (padre) b.quaternion.copy(inv.copy(padre.q).invert().multiply(w.q));
    else { b.quaternion.copy(w.q); b.position.copy(w.p); }
  }
  return W;
}

// Ajuste en vivo (después del mixer): lleva la mano a su punto de agarre aunque el clip venga de otra fuente
const _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _qp = new THREE.Quaternion();
export function agarrar(C, lado, grip, dir, eje, polo) {
  const arm = C.H[lado + 'Arm'], fore = C.H[lado + 'ForeArm'], hand = C.H[lado + 'Hand'];
  arm.getWorldPosition(_a);
  const hombro = _a.clone();
  const muneca = grip.clone().addScaledVector(dir.clone().normalize(), -L.palm);
  const { medio: codo, fin } = ik2(hombro, muneca, L.arm, L.fore, polo);
  const ant = polo.clone().negate();
  const qA = baseQ(codo.clone().sub(hombro), ant), qF = baseQ(fin.clone().sub(codo), ant), qM = eje ? baseQX(dir, eje) : baseQ(dir, ant);
  arm.parent.getWorldQuaternion(_qp);
  arm.quaternion.copy(_q.copy(_qp).invert().multiply(qA));
  fore.quaternion.copy(_q.copy(qA).invert().multiply(qF));
  hand.quaternion.copy(_q.copy(qF).invert().multiply(qM));
}
