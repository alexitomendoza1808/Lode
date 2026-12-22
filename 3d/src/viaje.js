// LODE · caminata entre máquinas (v260).
// Al cambiar de ejercicio el avatar suelta lo que tiene, se levanta, camina hasta la otra máquina rodeando el equipo y se acomoda en
// ella. Todo se calcula con las medidas del avatar y del equipo (sirve para cualquier pareja de ejercicios):
//   · estacion():  un montaje visto desde la caminata: postura de reposo, dónde queda el peso al soltarlo y qué estorba en el suelo
//   · salida():    posturas clave desde la postura de reposo hasta quedar de pie. La ENTRADA es la misma película al revés
//   · ruta():      camino por el suelo libre (A*) suavizado
//   · andar():     paso humano: pies que se plantan y ruedan (talón → punta), cadera, tronco y brazos a contratiempo
//   · crearViaje(): el reloj de todo; el motor le pide un cuadro cada vez
// Una postura es un vector plano (E): posiciones en metros del mundo y giros en cuaterniones; así se mezclan sin tirones.
import * as THREE from 'three';
import { baseQ, baseQX, ik2 } from './cuerpo.js';
import { tronco, mano } from './biblioteca.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), Z = V(0, 0, 1), RAD = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t, c01 = (x) => Math.min(1, Math.max(0, x));
const sua = (x) => { x = c01(x); return x * x * (3 - 2 * x); }, sua5 = (x) => { x = c01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const rotY = (v, a) => V(v.x * Math.cos(a) + v.z * Math.sin(a), v.y, -v.x * Math.sin(a) + v.z * Math.cos(a));
const dAng = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
const LAD = [['L', 1, 'Left'], ['R', -1, 'Right']];
export const TOTAL = 5.2; // segundos que se busca que dure todo

/* ---------- postura como vector plano ---------- */
const PEL = 0, QH = 3, QS = 7, QC = 11, QK = 15, CLA = { L: 19, R: 22 }, MAN = { L: 25, R: 39 }, PIE = { L: 53, R: 67 };
// giros locales de brazo (brazo, antebrazo, mano) y pierna (muslo, tibia, pie, dedos): donde la mano o el pie van libres se mezclan las
// articulaciones y no la posición (en línea recta el codo o la rodilla darían la vuelta). MODO: 1 = articulaciones, 0 = mano o pie en su sitio
const HB = ['Arm', 'ForeArm', 'Hand'], HP = ['UpLeg', 'Leg', 'Foot', 'ToeBase'], ART = { L: 81, R: 93 }, ARP = { L: 105, R: 121 }, NQ = 137, MODO = { bL: 137, bR: 138, pL: 139, pR: 140 }, NE = 141;
const CUAT = [QH, QS, QC, QK, MAN.L + 3, MAN.R + 3, PIE.L + 3, PIE.L + 7, PIE.R + 3, PIE.R + 7, ...Array.from({ length: (NQ - ART.L) / 4 }, (_, i) => ART.L + i * 4)];
const p3 = (e, i, v) => { e[i] = v.x; e[i + 1] = v.y; e[i + 2] = v.z; }, p4 = (e, i, q) => { e[i] = q.x; e[i + 1] = q.y; e[i + 2] = q.z; e[i + 3] = q.w; };
const l3 = (e, i) => V(e[i], e[i + 1], e[i + 2]), l4 = (e, i) => new THREE.Quaternion(e[i], e[i + 1], e[i + 2], e[i + 3]);
function aE(P, M) {
  const e = new Float64Array(NE), cf = P.chestFwd || P.fwd;
  p3(e, PEL, P.pelvis); p4(e, QH, baseQ(P.up, P.fwd)); p4(e, QS, baseQ(P.spine, P.fwd)); p4(e, QC, baseQ(P.chest, cf)); p4(e, QK, baseQ(P.head, P.headFwd || cf));
  for (const [k, s] of LAD) {
    p3(e, CLA[k], (P.clav && P.clav[k]) || V(s, 0.1, -0.15));
    const m = P.mano[k], i = MAN[k], polo = P.codo ? P.codo[k] : m.polo;
    p3(e, i, m.grip); p4(e, i + 3, m.eje ? baseQX(m.dir, m.eje) : baseQ(m.dir, polo.clone().negate())); p3(e, i + 7, polo.clone().normalize()); e[i + 10] = m.cierre != null ? m.cierre : 1; e[i + 11] = m.radio || 0; e[i + 12] = m.fija ? 1 : 0; e[i + 13] = m.estira || 0.01;
    const f = P.pie[k], j = PIE[k], arr = f.arriba || Y, d = !f.arriba && f.dir.y < 0 && f.dir.y > -0.16 ? V(f.dir.x, 0, f.dir.z) : f.dir, q = baseQ(d, arr);
    p3(e, j, f.tobillo.clone().addScaledVector(arr, (f.alto != null ? f.alto : M.tobillo) - 0.085)); p4(e, j + 3, q); p4(e, j + 7, f.punta ? baseQ(f.punta, f.puntaArriba || Y) : q); p3(e, j + 11, P.rodilla[k].clone().normalize());
  }
  return e;
}
const eje = (v, q) => v.clone().applyQuaternion(q);
function aP(e) {
  const qH = l4(e, QH), qS = l4(e, QS), qC = l4(e, QC), qK = l4(e, QK), P = { pelvis: l3(e, PEL), up: eje(Y, qH), fwd: eje(Z, qH), spine: eje(Y, qS), chest: eje(Y, qC), chestFwd: eje(Z, qC), head: eje(Y, qK), headFwd: eje(Z, qK), clav: {}, mano: {}, codo: {}, pie: {}, rodilla: {} };
  for (const [k] of LAD) {
    P.clav[k] = l3(e, CLA[k]);
    const i = MAN[k], q = l4(e, i + 3); P.codo[k] = l3(e, i + 7).normalize(); P.mano[k] = { grip: l3(e, i), dir: eje(Y, q), eje: eje(V(1, 0, 0), q), polo: P.codo[k], cierre: e[i + 10], radio: e[i + 11] > 0.004 ? e[i + 11] : undefined, fija: c01(e[i + 12]), estira: Math.max(0.01, e[i + 13]) };
    const j = PIE[k], qf = l4(e, j + 3), qt = l4(e, j + 7); P.pie[k] = { tobillo: l3(e, j), alto: 0.085, dir: eje(Y, qf), arriba: eje(Z, qf), punta: eje(Y, qt), puntaArriba: eje(Z, qt) }; P.rodilla[k] = l3(e, j + 11).normalize();
  }
  return P;
}
// lee en «e» los giros de brazos y piernas de la postura (la pone en el esqueleto) / pone una postura mezclada
function leer(rig, e, solo) { // solo: lee sin volver a poner la postura
  if (!solo) rig.posar(aP(e)); for (const [k, , l] of LAD) { HB.forEach((h, i) => p4(e, ART[k] + i * 4, rig.H[l + h].quaternion)); HP.forEach((h, i) => { if (rig.H[l + h]) p4(e, ARP[k] + i * 4, rig.H[l + h].quaternion); else e[ARP[k] + i * 4 + 3] = 1; }); } return e;
}
function poner(rig, e) {
  const P = aP(e), H = rig.H, fk = { L: e[MODO.pL] > 0.5, R: e[MODO.pR] > 0.5 };
  const resto = () => { for (const [k, , l] of LAD) {
    if (e[MODO['b' + k]] > 0.5) rig.brazoFK(l, k, HB.map((h, i) => l4(e, ART[k] + i * 4)), P.mano[k].radio, P.mano[k].cierre);
    if (fk[k]) { HP.forEach((h, i) => { if (H[l + h]) H[l + h].quaternion.copy(l4(e, ARP[k] + i * 4)); }); H[l + 'UpLeg'].updateMatrixWorld(true); }
  } };
  rig.posar(P); resto(); let otra = false;
  for (const [k, , l] of LAD) if (fk[k]) { // un pie que va libre no atraviesa el suelo: se sube lo justo doblando la rodilla
    const t = H[l + 'Foot'].getWorldPosition(V(0, 0, 0)), d = H[l + 'ToeBase'] ? H[l + 'ToeBase'].getWorldPosition(V(0, 0, 0)) : t, sube = Math.max(0.03 - d.y, 0.055 - t.y); if (sube <= 0) continue;
    const c = H[l + 'UpLeg'].getWorldPosition(V(0, 0, 0)), r = H[l + 'Leg'].getWorldPosition(V(0, 0, 0)), n = r.sub(c.add(t).multiplyScalar(0.5)); if (n.length() > 0.02) P.rodilla[k] = n.normalize();
    P.pie[k].tobillo = t.clone().setY(t.y + sube); fk[k] = false; otra = true;
  }
  if (otra) { rig.posar(P); resto(); }
}
const alinear = (a, b) => { for (const i of CUAT) if (a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0) for (let j = 0; j < 4; j++) b[i + j] *= -1; return b; };
const normal = (e) => { for (const i of CUAT) { const L = Math.hypot(e[i], e[i + 1], e[i + 2], e[i + 3]) || 1; for (let j = 0; j < 4; j++) e[i + j] /= L; } return e; };
// las piernas de «b» (pies, giros y modo) en la postura «a»
function piernas(a, b) { for (let i = PIE.L; i < ART.L; i++) a[i] = b[i]; for (let i = ARP.L; i < NQ; i++) a[i] = b[i]; a[MODO.pL] = b[MODO.pL]; a[MODO.pR] = b[MODO.pR]; return a; }
function mezcla(a, b, k, desde = 0, hasta = NE) { // mezcla; brazos, siempre por articulaciones; los pies y sus modos, con «hasta = PIE.L» se quedan los de «a»
  if (k <= 0) return a; const r = a.slice(), c = alinear(a, b.slice()); if (hasta === PIE.L) for (let i = ART.L; i < ARP.L; i++) r[i] = a[i] + (c[i] - a[i]) * k; for (let i = desde; i < hasta; i++) r[i] = a[i] + (c[i] - a[i]) * k; r[MODO.bL] = r[MODO.bR] = 1; return normal(r);
}
const trasladar = (e, dz) => { const r = e.slice(); for (const i of [PEL, MAN.L, MAN.R, PIE.L, PIE.R]) r[i + 2] += dz; return r; };
// línea de posturas clave: cúbica monótona por canal (sin pasarse ni pararse en cada clave); los pies que cambian de sitio se levantan
function linea(cl) {
  const n = cl.length, T = cl.map((c) => c[0]), E = cl.map((c) => c[1].slice()); for (let i = 1; i < n; i++) alinear(E[i - 1], E[i]);
  const D = E.map(() => new Float64Array(NE));
  for (let c = 0; c < NE; c++) for (let i = 1; i < n - 1; i++) {
    const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], d0 = (E[i][c] - E[i - 1][c]) / h0, d1 = (E[i + 1][c] - E[i][c]) / h1;
    if (d0 * d1 > 0) { const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0; D[i][c] = (w0 + w1) / (w0 / d0 + w1 / d1); }
  }
  const alza = [];
  for (let i = 1; i < n; i++) for (const [k] of LAD) { const j = PIE[k], d = Math.hypot(E[i][j] - E[i - 1][j], E[i][j + 2] - E[i - 1][j + 2]); if (d > 0.03 && Math.abs(E[i][j + 1] - E[i - 1][j + 1]) < 0.08) alza.push([j + 1, T[i - 1], T[i], Math.min(0.09, 0.03 + d * 0.2)]); }
  const modo = []; for (let i = 0; i < n - 1; i++) { const m = {}; for (const [k] of LAD) { m[k] = 1; const j = PIE[k], a = E[i], b = E[i + 1], d = Math.hypot(b[j] - a[j], b[j + 1] - a[j + 1], b[j + 2] - a[j + 2]); m['p' + k] = d > 0.03 && Math.max(a[j + 1], b[j + 1]) > 0.2 ? 1 : 0; } modo.push(m); }
  const marcar = (r, i) => { const m = modo[i]; r[MODO.bL] = m.L; r[MODO.bR] = m.R; r[MODO.pL] = m.pL; r[MODO.pR] = m.pR; return r; };
  return (t) => {
    if (t <= T[0]) return marcar(E[0].slice(), 0); if (t >= T[n - 1]) return marcar(E[n - 1].slice(), n - 2);
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x, a = 2 * x3 - 3 * x2 + 1, b = x3 - 2 * x2 + x, c = -2 * x3 + 3 * x2, d = x3 - x2, r = new Float64Array(NE);
    for (let q = 0; q < NE; q++) r[q] = a * E[i][q] + b * h * D[i][q] + c * E[i + 1][q] + d * h * D[i + 1][q];
    for (const [q, t0, t1, al] of alza) if (t > t0 && t < t1) r[q] += al * Math.sin(Math.PI * (t - t0) / (t1 - t0));
    return marcar(normal(r), i);
  };
}

/* ---------- lo que estorba: mapa del suelo de una estación ---------- */
const PASO = 0.06, NX = 84, NZ = 96, X0 = -NX * PASO / 2, Z0 = -NZ * PASO / 2;
function mapa() {
  const bajo = new Float32Array(NX * NZ), alto = new Uint8Array(NX * NZ), lim = { z0: 0, z1: 0 };
  const poner = (ptos, y0, y1) => { // huella convexa
    if (y0 > 1.95 || y1 < 0.03) return;
    const c = envolvente(ptos); let a = 9, b = -9, d = 9, f = -9; for (const [x, z] of c) { a = Math.min(a, x); b = Math.max(b, x); d = Math.min(d, z); f = Math.max(f, z); }
    if (y1 > 0.12) { lim.z0 = Math.min(lim.z0, d); lim.z1 = Math.max(lim.z1, f); }
    for (let i = Math.max(0, Math.floor((a - X0) / PASO)); i <= Math.min(NX - 1, Math.floor((b - X0) / PASO)); i++) for (let j = Math.max(0, Math.floor((d - Z0) / PASO)); j <= Math.min(NZ - 1, Math.floor((f - Z0) / PASO)); j++) {
      const x = X0 + (i + 0.5) * PASO, z = Z0 + (j + 0.5) * PASO; let dentro = true;
      for (let q = 0; q < c.length; q++) { const [ax, az] = c[q], [bx, bz] = c[(q + 1) % c.length], L = Math.hypot(bx - ax, bz - az) || 1; if (((bx - ax) * (z - az) - (bz - az) * (x - ax)) / L < -PASO * 0.6) { dentro = false; break; } }
      if (!dentro) continue; const k = j * NX + i;
      if (y1 > 0.62 && y0 < 1.85) alto[k] = 1; if (y0 < 0.55) bajo[k] = Math.max(bajo[k], Math.min(y1, 0.62));
    }
  };
  const ind = (x, z) => { const i = Math.floor((x - X0) / PASO), j = Math.floor((z - Z0) / PASO); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; };
  // lo más alto que hay bajo un pie (0 = libre) y si hay algo a la altura del cuerpo a menos de «r»
  const pisa = (x, z, r = 0.06) => { let m = 0; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const k = ind(x + a, z + b); if (k >= 0) m = Math.max(m, bajo[k]); } return m; };
  const cuerpo = (x, z, r = 0.2) => { let n = 0, t = 0; for (let a = -r; a <= r + 1e-6; a += PASO) for (let b = -r; b <= r + 1e-6; b += PASO) if (a * a + b * b <= r * r) { t++; const k = ind(x + a, z + b); if (k >= 0 && alto[k]) n++; } return n / t; };
  return { poner, pisa, cuerpo, lim };
}
function envolvente(p) { // cadena monótona (antihoraria en x, z)
  p = p.map(([x, z]) => [x, z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), m = (l) => { const h = []; for (const q of l) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; };
  const r = [...m(p), ...m(p.reverse())]; return r.length ? r : p;
}
function cajaDe(m, b, mw, out) { // esquinas de la caja «b» en el mundo → huella y alturas
  let y0 = 9, y1 = -9; const P = [], v = V(0, 0, 0);
  for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(mw); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); P.push([v.x, v.z]); }
  out(P, y0, y1);
}

/* ---------- ayudas del cuerpo ---------- */
function cuerpoDe(rig) {
  const M = rig.M, Lp = M.muslo + M.tibia, yPie = M.tobillo + Lp * 0.9955 - M.cadera.y;
  // pie en el suelo: (x, z) = tobillo con la planta plana; pitch > 0 talón arriba (gira sobre la bola), < 0 punta arriba (sobre el talón)
  const pieSuelo = (o) => {
    const a = (o.pitch || 0) * RAD, f = rotY(Z, o.yaw || 0), c = Math.cos(a), s = Math.sin(a), dir = f.clone().multiplyScalar(c).addScaledVector(Y, -s), arr = Y.clone().multiplyScalar(c).addScaledVector(f, s), y = (o.y || 0) + (o.h || 0);
    const t = a >= 0 ? V(o.x, M.bola + y, o.z).addScaledVector(f, M.pieZ).addScaledVector(arr, M.tobillo - M.bola).addScaledVector(dir, -M.pieZ) : V(o.x, y, o.z).addScaledVector(f, -0.045).addScaledVector(dir, 0.045).addScaledVector(arr, M.tobillo);
    const dd = o.dedos || 0, pun = a > 0 ? f.clone().lerp(dir, dd).normalize() : dir, pa = a > 0 ? Y.clone().lerp(arr, dd).normalize() : arr;
    return { tobillo: t, alto: 0.085, dir, arriba: arr, punta: pun, puntaArriba: pa };
  };
  const brazoLibre = (A, k, s, o) => {
    const a = o.th * RAD, b = (o.th + o.fl) * RAD, c = (o.ab != null ? o.ab : 9 + (M.abreBrazos || 0)) * RAD, y = o.yaw || 0;
    const u = rotY(V(s * Math.sin(c), -Math.cos(c) * Math.cos(a), Math.sin(a)), y).normalize(), f = rotY(V(s * Math.sin(c) * 0.3, -Math.cos(b), Math.sin(b)), y).normalize();
    const m = mano(A.hombro[k], f, rotY(V(-s, 0, -0.3), y), rotY(V(s * 0.3, 0, -1), y), o.cierre != null ? o.cierre : 0.32), g = rig.manos ? rig.manos.centro(k) : rig.G[k];
    m.grip = A.hombro[k].clone().addScaledVector(u, M.brazo).addScaledVector(f, M.antebrazo * 0.995).add(g.clone().applyQuaternion(baseQX(m.dir, m.eje))); return m;
  };
  const colgando = (o) => (A, k, s, c) => brazoLibre(A, k, s, Object.assign({ yaw: c.yaw, th: 4, fl: 16 }, o));
  const muslos = (q = 0.72) => (A, k, s, c) => {
    const cad = A.cadera[k], rod = ik2(cad, c.pie[k].tobillo, M.muslo, M.tibia, c.rodilla[k]).medio, d = rod.clone().sub(cad).normalize(), n = Y.clone().addScaledVector(d, -d.y).normalize();
    return mano(cad.clone().lerp(rod, q).addScaledVector(n, M.musloDelante * 0.86), d.clone().add(rotY(V(-s * 0.25, 0, 0), c.yaw)), n.clone().negate(), rotY(V(s * 0.8, 0.2, -0.5), c.yaw), -1);
  };
  const suelo = (x, z, y = 0.002) => (A, k, s) => mano(V(s * x, y, z), V(0, 0, 1), V(0, -1, 0), V(s, 0.1, -0.7), -1);
  // o: { pelvis, yaw, pitch, curva, giro, roll, cabeza, mira, pies: {L, R}, manos }
  const postura = (o) => {
    const yaw = o.yaw || 0, T = tronco({ pelvis: o.pelvis, yaw: yaw / RAD, pitch: o.pitch || 0, roll: o.roll || 0, curva: o.curva || 0, giro: o.giro || 0, cabeza: o.cabeza || 0 }, M), A = rig.tronco(T), c = { yaw, pie: {}, rodilla: {} };
    for (const [k, s] of LAD) { const f = o.pies[k]; c.pie[k] = f.tobillo ? f : pieSuelo(f); if (o.rodilla && o.rodilla[k]) { c.rodilla[k] = o.rodilla[k]; continue; }
      // la rodilla apunta al frente con la pierna vertical y hacia arriba con la pierna tendida
      const fr = rotY(V(s * 0.12, 0, 1), f.tobillo ? yaw : yaw + dAng(yaw, f.yaw || 0) * 0.7).normalize(), d = c.pie[k].tobillo.clone().sub(A.cadera[k]).normalize(); c.rodilla[k] = fr.addScaledVector(Y, 1.2 * Math.pow(d.dot(fr), 3)).normalize(); }
    const mn = {}; for (const [k, s] of LAD) mn[k] = (o.manos && (o.manos[k] || o.manos))(A, k, s, c);
    if (o.mira != null) T.headFwd = rotY(Z, o.mira);
    const e = leer(rig, aE(Object.assign(T, { mano: mn, codo: { L: mn.L.polo, R: mn.R.polo }, pie: c.pie, rodilla: c.rodilla }), M)); e[MODO.bL] = e[MODO.bR] = 1; return e;
  };
  return { rig, M, yPie, pieSuelo, brazoLibre, colgando, muslos, suelo, postura };
}

/* ---------- estación: un ejercicio montado, visto desde la caminata ----------
   act (ya colocado en su reposo por el motor): { def, eq, props, ag (agarres usados), pose (P de reposo) } */
function estacion(C, act) {
  const { M, rig } = C, { def, eq } = act, P = act.pose, ag = act.agFin || P.mano;
  for (const k of ['L', 'R']) if (ag[k]) P.mano[k] = Object.assign({}, ag[k], { radio: ag[k].radio || act.radio(k) });
  // los giros de brazos y piernas, tal como están ahora en el esqueleto (con el agarre ya corregido): así no hay salto al volver al ejercicio
  const est = { act, E0: leer(rig, aE(P, M), true), P, obj: [], mapa: mapa() }; est.E0[MODO.bL] = est.E0[MODO.bR] = est.E0[MODO.pL] = est.E0[MODO.pR] = 1; poner(rig, est.E0);
  /* mapa del suelo */
  const mp = est.mapa, ver = (raiz) => raiz && (raiz.updateWorldMatrix(true, true), raiz.traverse((x) => {
    if (!x.isMesh || x.isInstancedMesh || x.userData.adorno || x.visible === false) return; if (!x.geometry.boundingBox) x.geometry.computeBoundingBox(); cajaDe(x, x.geometry.boundingBox, x.matrixWorld, mp.poner);
  }));
  ver(act.props); for (const p of eq.partes || []) if (!(p.suelta || p.obj.userData.suelta || p.obj.children.some((q) => q.userData.suelta)) || eq.partes.some((x) => x.piv)) ver(p.obj);
  if (eq.tipo === 'pila' && def.pila) mp.poner([[def.pila.x - 0.2, def.pila.z - 0.12], [def.pila.x + 0.2, def.pila.z - 0.12], [def.pila.x + 0.2, def.pila.z + 0.12], [def.pila.x - 0.2, def.pila.z + 0.12]], 0, 1.9);
  // clase de postura
  const hy = P.pelvis.y, u = P.up.y, f = P.fwd.y, pie = {};
  for (const [k] of LAD) { const j = PIE[k], q = P.pie[k], y = est.E0[j + 1] - M.tobillo, qf = l4(est.E0, j + 3), d = eje(Y, qf); pie[k] = { x: est.E0[j], z: est.E0[j + 2], yaw: Math.atan2(d.x, d.z), y, piso: y < 0.05 && Math.abs(d.y) < 0.3, punta: d.y < -0.3 && y < 0.14 }; if (Math.abs(pie[k].yaw) > 1.2) pie[k].yaw = 0; void q; }
  est.pie = pie; const algun = pie.L.piso || pie.R.piso || pie.L.punta || pie.R.punta, zf = (pie.L.z + pie.R.z) / 2;
  // pies en un escalón o plataforma (piernas estiradas) no es estar colgado; agachado sin nada debajo de la cadera no es estar sentado
  const pierna = Math.min(...LAD.map(([k, s]) => Math.hypot(P.pie[k].tobillo.x - P.pelvis.x - s * M.cadera.x, P.pie[k].tobillo.y - hy - M.cadera.y, P.pie[k].tobillo.z - P.pelvis.z))) / (M.muslo + M.tibia), alta = Math.min(est.E0[MAN.L + 1], est.E0[MAN.R + 1]) > hy + 0.7;
  const tarima = !algun && !alta && u > 0.75 && pierna > 0.92 && Math.max(pie.L.y, pie.R.y) < 0.6, asiento = mp.pisa(P.pelvis.x, P.pelvis.z, 0.1) > 0.3 || mp.pisa(P.pelvis.x, P.pelvis.z - 0.12, 0.1) > 0.3;
  const bajo = zf - P.pelvis.z > -0.2 && zf - P.pelvis.z < 0.45; // los pies, debajo del cuerpo
  est.tipo = bajo && (tarima || pie.L.piso && pie.R.piso && !asiento && u > 0.3 && hy > 0.38) ? 'pie' : u > 0.75 && hy > 0.95 && !algun ? 'colgado' : hy > 0.74 && algun ? 'pie' : Math.abs(f) < 0.5 && u < 0.6 ? 'lateral' : f < -0.6 && u < 0.6 ? (hy < 0.5 || Math.max(est.E0[MAN.L + 1], est.E0[MAN.R + 1]) < 0.14 ? 'pronoSuelo' : 'pronoBanco')
    : zf < P.pelvis.z - 0.22 ? 'rodillas' : hy < 0.36 ? 'suelo' : f > 0.55 && u < 0.74 && pie.L.y > 0.1 && pie.L.y < 0.2 && hy > 0.6 ? 'pie' : 'sentado';
  if (est.tipo === 'sentado' && f > 0.45) est.recostado = true;
  est.rodBanco = est.tipo === 'pie' && u < 0.5 && Math.max(pie.L.y, pie.R.y) > 0.3 && Math.min(pie.L.y, pie.R.y) < 0.05; // remo o patada con una rodilla en el banco
  /* el equipo que se lleva en las manos */
  const G0 = {}, H0 = {}; for (const [k, , l] of LAD) { G0[k] = rig.puntoAgarre(l); H0[k] = rig.H[l + 'Hand'].getWorldQuaternion(new THREE.Quaternion()); } // el cuerpo sigue en la postura de reposo
  const cosas = eq.manc ? eq.manc.map((m) => ({ g: m.o.grupo, manos: null, k: m.k, o: m.o })) : eq.tipo === 'barra' || eq.tipo === 'disco' ? [{ g: eq.obj.grupo, o: eq.obj }] : [];
  const G = {}; for (const [k] of LAD) G[k] = l3(est.E0, MAN[k]);
  for (const c of cosas) {
    c.g0 = G0; c.h0 = H0; c.p0 = c.g.position.clone(); c.q0 = c.g.quaternion.clone(); const inv = c.q0.clone().invert(); c.rel = {};
    for (const [k] of LAD) if (P.mano[k].cierre > 0.3 && (eq.tipo !== 'mancuerna' || k === c.k || G[k].distanceTo(c.p0) < 0.3) && (eq.tipo === 'mancuerna' || G[k].clone().sub(c.p0).projectOnPlane(eje(V(1, 0, 0), c.q0)).length() < 0.12 || eq.tipo === 'disco')) c.rel[k] = { p: G[k].clone().sub(c.p0).applyQuaternion(inv), q: inv.clone().multiply(l4(est.E0, MAN[k] + 3)) };
    const L = (c.o.carga && c.o.carga.lista) || []; let R = 0.0145, X = 0.1; for (const q of L) if (!q.sale) { R = Math.max(R, (q.d || 0) / 2); X = Math.max(X, Math.abs(q.x || 0) + (q.g || 0) / 2); } c.R = R; c.X = eq.tipo === 'barra' ? 1.07 : X;
  }
  const libre = eq.tipo === 'barra' && (def.eq.smith || def._smith || def.eq.cuernos) ? false : cosas.length > 0;
  let fijo = !libre; const rk = act.props && (() => { let r = null; act.props.traverse((x) => { if (x.userData.ganchos) r = x.userData.ganchos; }); return r; })();
  if (libre && eq.tipo === 'barra' && def.barraApoyada && def.barraApoyada(est.act.pR)) fijo = true;
  est.cosas = fijo ? [] : cosas; est.quietas = fijo ? cosas : [];
  /* dónde queda cada cosa al soltarla (p1, q1), cómo la llevan las manos ahí (qm) y por dónde pasa antes (via) */
  const zPie = Math.max(pie.L.piso || pie.L.punta ? pie.L.z : -9, pie.R.piso || pie.R.punta ? pie.R.z : -9), zS = zPie > -5 ? zPie : zf, X1 = V(1, 0, 0);
  // gira «q» sobre el eje de la barra hasta que los dedos (rel) apunten hacia «d»
  const girar = (q, rel, d) => { const ax = eje(X1, q), a = eje(Y, q.clone().multiply(rel)).projectOnPlane(ax), b = d.clone().projectOnPlane(ax); if (a.length() < 0.2 || b.length() < 0.2) return q.clone(); a.normalize(); b.normalize(); return new THREE.Quaternion().setFromAxisAngle(ax, Math.atan2(a.clone().cross(b).dot(ax), a.dot(b))).multiply(q); };
  const abajo = V(0, -1, 0.12), arriba = V(0, 1, 0.05), T0 = rig.tronco(P);
  for (const c of est.cosas) {
    const ex = eje(X1, c.q0), rel = (c.rel.L || c.rel.R || {}).q; c.q1 = c.q0.clone(); c.via = []; let y = Math.max(c.R, 0.03), x = c.p0.x, z = c.p0.z, qm = null;
    if (eq.tipo === 'barra') {
      if (rk && c.p0.y > 0.5) { y = rk.y; z = rk.z; c.rack = true; }
      else if (est.recostado && c.p0.z < P.pelvis.z - 0.45) z = Math.min(c.p0.z, P.pelvis.z - 1.0);          // tumbado (press francés): detrás de la cabeza
      else if (est.tipo === 'suelo') z = zf + 0.32;
      else z = c.p0.y < c.R + 0.12 ? c.p0.z : zS + 0.13 + Math.max(0, c.R - 0.12) * 0.25;
      x = 0;
      if (!c.rack && rel && est.tipo !== 'suelo') {
        qm = girar(c.q0, rel, est.recostado ? V(0, -0.4, -1) : abajo);
        if (c.p0.y > 1.05) { // del hombro o de la espalda al suelo: (por encima de la cabeza,) por delante del cuerpo y luego abajo
          const sen = est.tipo === 'sentado', q0 = c.p0.z < T0.hombro.L.z - 0.03;
          if (q0) c.via.push({ p: V(0, T0.hombro.L.y + M.alcance * 0.93, T0.hombro.L.z + 0.06), q: girar(c.q0, rel, arriba) });
          c.via.push(sen ? { p: V(0, hy + 0.2, P.pelvis.z + 0.34), q: girar(c.q0, rel, V(0, -0.6, 1)) } : { p: V(0, 0.8, zS + 0.2), q: qm });
        }
      }
    } else if (c.o.alto) { // kettlebell: de pie sobre su base, delante
      c.q1 = baseQX(V(0, -1, 0), V(1, 0, 0)); y = c.o.alto; x = 0; z = zS + 0.2;
    } else {
      const vertical = Math.abs(ex.y) > 0.75, s = c.k === 'R' || (!c.k && x < 0) ? -1 : 1, dos = c.rel.L && c.rel.R;
      if (!rel) { x = 0; if (vertical) y = c.X + 0.005; } // sujeta con los pies: baja recta
      else if (dos) { x = est.tipo === 'suelo' || est.recostado ? 0.42 : 0; z = est.recostado ? P.pelvis.z - 0.1 : est.tipo === 'suelo' ? P.pelvis.z : zS + 0.24; if (vertical) y = c.X + 0.005; else if (eq.tipo === 'disco') { y = c.o.g / 2 + 0.004; c.q1 = new THREE.Quaternion().setFromUnitVectors(X1, Y); } if (vertical && est.tipo !== 'pie' && x === 0) z += 0.05; }
      else {
        // una en cada mano: brazo a lo largo del cuerpo, pulgar al frente, y la mancuerna queda acostada mirando al frente
        const m = mano(V(0, 0, 0), V(0, -1, 0.04), V(-s, 0, 0), V(0, 0, -1)); qm = baseQX(m.dir, m.eje).multiply(rel.clone().invert()); { const a = eje(X1, qm), h = V(a.x, 0, a.z).normalize(); qm = new THREE.Quaternion().setFromUnitVectors(a, h).multiply(qm); } c.q1 = qm;
        if (est.recostado) { x = s * 0.52; z = P.pelvis.z - 0.42; } else if (est.tipo === 'sentado') { x = s * Math.max(0.42, Math.abs(pie.L.x) + 0.21); z = zf - 0.02; }
        else if (est.tipo === 'pronoBanco') { x = s * 0.3; z = c.p0.z; } else { x = s * Math.max(0.32, Math.abs(pie[s > 0 ? 'L' : 'R'].x) + 0.2); z = zS + 0.06; }
        if (est.rodBanco) { const h = T0.hombro[c.k]; x = h.x * 1.05; z = h.z; }
        else if (c.p0.y > 1.05 && !est.recostado) c.via.push(est.tipo === 'sentado' ? { p: V(s * 0.17, hy + 0.21, P.pelvis.z + 0.36), q: qm } : { p: V(s * 0.31, 0.8, zS + 0.05), q: qm });
      }
    }
    c.p1 = V(x, y, z); c.qm = qm || c.q1; c.yaEsta = c.p0.distanceTo(c.p1) < 0.09;
  }
  /* cables: lo que cuelga del mosquetón se recoge hacia la polea al soltarlo */
  est.sueltos = [];
  if (eq.tipo === 'pila' && eq.cables.length) {
    const an = eq.partes.filter((x) => x.anilla), palanca = eq.partes.some((x) => x.piv), sueltas = palanca ? [] : eq.partes.filter((x) => x.suelta || x.obj.userData.suelta || x.obj.children.some((q) => q.userData.suelta));
    const rutas = def.cables(act.pR).map((r, i) => r.map((q, j) => (j === 0 && an[i] ? an[i].anilla() : q ? q.clone() : eq.obj.arriba(V(0, 0, 0)))));
    rutas.forEach((r, i) => {
      const pt = sueltas[i] || (rutas.length === 1 ? sueltas[0] : null); if (!pt) return;
      const a = r[0], q = r[1], d = q.clone().sub(a), hor = Math.hypot(d.x, d.z);
      const casa = d.y > 0.25 && hor < d.y * 0.7 ? V(q.x, q.y - d.length(), q.z) : q.y > 1.1 ? q.clone().add(V(0, -0.13, 0)).addScaledVector(d, -0.03) : q.clone().addScaledVector(d.clone().normalize(), -0.12).setY(Math.max(q.y, 0.1) + 0.03);
      est.sueltos.push({ objs: sueltas.length > 1 && rutas.length === 1 ? sueltas.map((x) => x.obj) : [pt.obj], ruta: r, cable: eq.cables[i], d: casa.sub(a), base: null });
    });
    for (const x of est.sueltos) x.base = x.objs.map((o) => o.position.clone());
  }
  for (const c of [...est.cosas, ...est.quietas]) {
    const p = c.p1 || c.p0, q = c.q1 || c.q0, ex = eje(V(1, 0, 0), q), X = c.X, R = c.R, caj = (a, b, r) => { const n = V(-ex.z, 0, ex.x), e = V(ex.x, 0, ex.z), P4 = []; for (const [i, j] of [[a, r], [b, r], [b, -r], [a, -r]]) P4.push([p.x + e.x * i + n.x * j, p.z + e.z * i + n.z * j]); mp.poner(P4, p.y - r, p.y + r); };
    if (eq.tipo === 'barra') { const xi = c.o.cx0 || 0.64; if (!def.eq.cuernos) caj(-X, X, 0.03); if (R > 0.03) { caj(xi, X, R); caj(-X, -xi, R); } } else caj(-X, X, Math.max(R, 0.06));
  }
  est.pesar = () => { for (const c of est.cosas) { const L = (c.o.carga && c.o.carga.lista) || []; let R = 0.0145; for (const q of L) if (!q.sale) R = Math.max(R, (q.d || 0) / 2); if (!c.rack && !c.o.alto && Math.abs(c.p1.y - Math.max(c.R, 0.03)) < 0.01) c.p1.y = Math.max(R, 0.03); c.R = R; } }; // cambió el peso con la caminata en marcha
  // coloca lo suelto en el momento x de la salida (0 = en la mano, dur = en su sitio); dz: cuánto está corrida la estación hacia atrás
  est.poses = (x, dz = 0) => {
    // lo que se lleva en la mano la sigue (el cuerpo ya está puesto); al final del tramo se asienta en su sitio exacto
    const S = est.sal.suelta, w = S > 0 ? sua5((x - S + 0.24) / 0.24) : 1, mn = {};
    if (w < 1) for (const [k, , l] of LAD) { const g = rig.puntoAgarre(l); g.z += dz; mn[k] = { p: g, q: rig.H[l + 'Hand'].getWorldQuaternion(new THREE.Quaternion()) }; }
    for (const c of est.cosas) {
      const ks = Object.keys(c.rel); let p = c.p1, q = c.q1;
      if (w < 1 && ks.length) {
        if (!c.h0) return false;
        if (ks.length > 1 && c.g0.L.distanceTo(c.g0.R) > 0.12) { // dos manos en una barra: el centro y la línea entre los dos puños
          const a0 = c.g0.L.clone().sub(c.g0.R).normalize(), a = mn.L.p.clone().sub(mn.R.p).normalize(), dq = new THREE.Quaternion().setFromUnitVectors(a0, a), m0 = c.g0.L.clone().add(c.g0.R).multiplyScalar(0.5);
          p = c.p0.clone().sub(m0).applyQuaternion(dq).add(mn.L.p.clone().add(mn.R.p).multiplyScalar(0.5)); q = dq.multiply(c.q0.clone());
        } else { p = V(0, 0, 0); q = null; for (const k of ks) { const dq = mn[k].q.clone().multiply(c.h0[k].clone().invert()); p.add(c.p0.clone().sub(c.g0[k]).applyQuaternion(dq).add(mn[k].p)); const qk = dq.multiply(c.q0.clone()); q = q ? q.slerp(qk, 0.5) : qk; } p.multiplyScalar(1 / ks.length); }
        // al soltarlo: posición y giro exactos (el giro sobre su propio eje no se ve)
        p.lerp(c.p1, w); q.slerp(c.q1, w);
      } else if (!ks.length) { p = c.p0.clone().lerp(c.p1, sua(x / 0.5)); q = c.q0; }
      c.g.position.copy(p); c.g.quaternion.copy(q); c.g.updateMatrixWorld(true);
    }
    const k = sua((x - 0.05) / 0.5); for (const s of est.sueltos) { s.objs.forEach((o, i) => o.position.copy(s.base[i]).addScaledVector(s.d, k)); s.cable.poner(s.ruta.map((q, j) => (j ? q : q.clone().addScaledVector(s.d, k)))); }
  };
  return est;
}

/* ---------- salida: de la postura de reposo a estar de pie al lado o delante del equipo ---------- */
function salida(C, est) {
  const { M, yPie, colgando, muslos, suelo, postura, rig } = C, { E0, P, pie, tipo, mapa: mp } = est, K = [[0, E0]], H = P.pelvis;
  let t = 0; const mas = (dt, e) => { t += dt; K.push([t, e]); return e; };
  const S = { x: 0, z: 0, yaw: 0 }; let pies, quieto = 0; // quieto: desde cuándo los pies ya no se mueven
  let suelta = 0;
  const manosEn = (donde) => (A, k, s, c) => { // manos sujetando lo suyo donde diga «donde(cosa)»
    for (const q of est.cosas) if (q.rel[k]) {
      const { p, q: r } = donde(q), qm = r.clone().multiply(q.rel[k].q);
      return { grip: q.rel[k].p.clone().applyQuaternion(r).add(p), dir: eje(Y, qm), eje: eje(V(1, 0, 0), qm), polo: rotY(V(s * 0.6, 0.1, -1), c.yaw).normalize(), cierre: P.mano[k].cierre != null ? P.mano[k].cierre : 1, radio: E0[MAN[k] + 11], fija: E0[MAN[k] + 12] > 0.5 };
    }
    return (est.cosas.length && tipo !== 'pie' ? muslos(0.7) : colgando())(A, k, s, c);
  }, manosCon = () => manosEn((c) => ({ p: c.p1, q: c.qm }));
  const nVia = est.cosas.length ? Math.max(...est.cosas.map((c) => c.via.length)) : 0;
  const pasar = (o) => { let ant = est.cosas.map((c) => c.p0); for (let i = 0; i < nVia; i++) { const p = est.cosas.map((c) => c.via[i] || c.via[c.via.length - 1]), d = Math.max(...p.map((x, j) => x.p.distanceTo(ant[j]))); mas(Math.max(0.3, Math.min(0.5, d / 2)), postura(Object.assign({ manos: manosEn((c) => c.via[i]) }, o(i)))); ant = p.map((x) => x.p); } };
  const dejar = () => { suelta = t; };
  const conCosas = est.cosas.length > 0, lejos = conCosas && est.cosas.some((c) => !c.yaEsta);
  // tronco inclinado hasta que las manos alcanzan lo que dejan en el suelo
  const alcanza = (o) => {
    let mejor = null, err = 9; const R = M.alcance * 0.965;
    for (const op of o) { const e = postura(Object.assign({ manos: manosCon() }, op)), T = rig.tronco(aP(e)); let d = 0; for (const [k] of LAD) if (est.cosas.some((c) => c.rel[k])) d = Math.max(d, T.hombro[k].distanceTo(l3(e, MAN[k])) - R); if (d < err - 0.004) { err = d; mejor = e; } if (d <= 0.05) return e; } // los últimos centímetros los baja al soltarlo
    return mejor;
  };
  const libreAqui = (x, z) => mp.pisa(x, z) + mp.cuerpo(x, z) * 4;
  const dePie = (o = {}) => postura(Object.assign({ pelvis: V(S.x, yPie - 0.004, S.z), yaw: S.yaw, pitch: 2, pies, manos: colgando() }, o));
  const piesJunto = (sep = 0.1) => { const l = rotY(V(1, 0, 0), S.yaw), f = rotY(Z, S.yaw); return { L: { x: S.x + l.x * sep - f.x * 0.03, z: S.z + l.z * sep - f.z * 0.03, yaw: S.yaw + 0.12 }, R: { x: S.x - l.x * sep - f.x * 0.03, z: S.z - l.z * sep - f.z * 0.03, yaw: S.yaw - 0.12 } }; };

  if (est.rodBanco) { // una rodilla en el banco: deja la mancuerna debajo, baja la rodilla y se pone de pie junto al banco
    const k0 = pie.L.y < pie.R.y ? 'L' : 'R', o = k0 === 'L' ? 'R' : 'L', y0 = Math.atan2(P.up.x, P.up.z), f = rotY(Z, y0), l = rotY(V(1, 0, 0), y0), s = o === 'L' ? 1 : -1, d0 = eje(Y, l4(E0, PIE[k0] + 3)), b0 = { x: pie[k0].x, z: pie[k0].z, yaw: Math.atan2(d0.x, d0.z) }; let q = 0, b = 9;
    if (lejos) { const e = E0.slice(), g = new THREE.Quaternion().setFromAxisAngle(l, 8 * RAD); e[PEL + 1] -= 0.07; for (const i of [QH, QS, QC]) p4(e, i, g.clone().multiply(l4(e, i))); for (const [k, sg] of LAD) if (est.cosas[0].rel[k]) { const m = manosCon()(null, k, sg, { yaw: y0 }); p3(e, MAN[k], m.grip); p4(e, MAN[k] + 3, baseQX(m.dir, m.eje)); } mas(0.42, leer(rig, e)); }
    dejar();
    for (const r of [0, 0.12, 0.24, 0.36]) for (const a of [0.19, 0.24]) { const c = libreAqui(b0.x + l.x * s * a - f.x * r + f.x * 0.06, b0.z + l.z * s * a - f.z * r + f.z * 0.06) + r + Math.abs(a - 0.2); if (c < b) { b = c; q = [r, a]; } }
    const p = { x: b0.x + l.x * s * q[1] - f.x * q[0], z: b0.z + l.z * s * q[1] - f.z * q[0], yaw: y0 + s * 0.1 }; pies = { [k0]: b0, [o]: p }; S.x = (b0.x + p.x) / 2 + f.x * 0.03; S.z = (b0.z + p.z) / 2 + f.z * 0.03; S.yaw = y0;
    mas(0.42, postura({ pelvis: V(lerp(H.x, S.x, 0.75), yPie - 0.03, lerp(H.z, S.z, 0.6)), yaw: y0, pitch: 30, curva: 5, cabeza: -10, pies: { [k0]: b0, [o]: Object.assign({}, p, { h: 0.24, pitch: 40 }) }, manos: colgando({ th: 26, fl: 22, ab: 12 }) })); mas(0.4, dePie()); quieto = t;
  } else if (tipo === 'pie') {
    // pies: los que están en el suelo se quedan; si uno está lejos o en alto, vuelve junto al otro
    const pp = { L: Object.assign({}, pie.L), R: Object.assign({}, pie.R) }; let mueve = false;
    const ok = (k) => pie[k].piso; let salta = null;
    if (ok('L') || ok('R') || pie.L.punta || pie.R.punta) {
      const base = ok('L') && ok('R') ? (Math.abs(pie.L.z - pie.R.z) > 0.24 ? (pie.L.z > pie.R.z ? 'L' : 'R') : null) : ok('L') ? 'L' : ok('R') ? 'R' : pie.L.z < pie.R.z ? 'L' : 'R';
      if (base) { const o = base === 'L' ? 'R' : 'L', s = o === 'L' ? 1 : -1; pp[o] = { x: pp[base].x + s * 0.22, z: pp[base].z, yaw: s * 0.12 }; mueve = true; }
    } else { // sobre una plataforma: baja al suelo por delante o por un lado
      let m = null, b = 9; for (const [dx, dz] of [[0, 0.3], [0, 0.38], [0, 0.46], [0, 0.55], [0.55, 0.1], [-0.55, 0.1], [0.7, 0], [-0.7, 0], [0, -0.45]]) { const c = libreAqui((pie.L.x + pie.R.x) / 2 + dx + 0.1, (pie.L.z + pie.R.z) / 2 + dz) + libreAqui((pie.L.x + pie.R.x) / 2 + dx - 0.1, (pie.L.z + pie.R.z) / 2 + dz + 0.05) + Math.hypot(dx, dz) * 0.3; if (c < b) { b = c; m = [dx, dz]; } }
      const cx = (pie.L.x + pie.R.x) / 2 + m[0], cz = (pie.L.z + pie.R.z) / 2 + m[1]; pp.L = { x: cx + 0.1, z: cz, yaw: 0.12 }; pp.R = { x: cx - 0.1, z: cz, yaw: -0.12 }; mueve = true;
      salta = Math.abs(m[0]) > 0.2 ? (m[0] > 0 ? 'L' : 'R') : 'L'; // primero un pie y luego el otro
    }
    for (const k of ['L', 'R']) { pp[k].y = 0; pp[k].yaw = Math.max(-0.6, Math.min(0.6, pp[k].yaw)); } pies = pp;
    S.x = (pp.L.x + pp.R.x) / 2; S.z = (pp.L.z + pp.R.z) / 2 + 0.03;
    const baja = Math.hypot(pie.L.y, pie.R.y) > 0.1;
    if (lejos && est.cosas[0].rack) { // a los ganchos: un paso atrás con la barra y se suelta
      const dz = est.cosas[0].p1.z - est.cosas[0].p0.z, dy = est.cosas[0].p1.y - est.cosas[0].p0.y; S.z += dz; const a = { L: Object.assign({}, pp.L, { z: pp.L.z + dz }), R: Object.assign({}, pp.R) }, b = { L: a.L, R: Object.assign({}, pp.R, { z: pp.R.z + dz }) }; pies = b;
      const e1 = E0.slice(), e2 = E0.slice(), pasa = (e, f, fy, p) => { for (const i of [PEL, MAN.L, MAN.R]) { e[i + 2] += dz * f; e[i + 1] += dy * fy; } for (const [k] of LAD) { const w = C.pieSuelo(p[k]); p3(e, PIE[k], w.tobillo); } return leer(rig, e); };
      mas(0.3, pasa(e1, 0.5, 0, a)); mas(0.3, pasa(e2, 1, 1, b)); dejar(); quieto = t;
      mas(0.3, postura({ pelvis: V(S.x, yPie - 0.16, S.z + 0.12), pitch: 24, cabeza: 6, pies: { L: Object.assign({}, b.L, { z: b.L.z }), R: Object.assign({}, b.R) }, manos: colgando({ th: 20, fl: 40, ab: 16 }) })); mas(0.32, dePie());
    } else if (lejos) {
      pasar(() => ({ pelvis: V(S.x, yPie - 0.01, S.z), pitch: 3, cabeza: 6, pies: pp }));
      // se agacha doblando cadera y rodillas a la vez, lo justo para que lleguen las manos
      const c = [], z = (pp.L.z + pp.R.z) / 2; for (const [py, pz, pi] of [[0.72, -0.26, 48], [0.67, -0.28, 55], [0.63, -0.29, 62], [0.6, -0.29, 69], [0.57, -0.29, 75], [0.53, -0.28, 80], [0.48, -0.27, 82]]) c.push({ pelvis: V(S.x, py * yPie / 0.95, z + pz), pitch: pi, curva: 14, cabeza: -30, pies: pp });
      mas(nVia ? 0.45 : 0.55, alcanza(c)); dejar(); quieto = mueve ? t : 0; mas(0.42, dePie());
    } else if (salta) { dejar(); const o = salta === 'L' ? 'R' : 'L', j = PIE[o], qf = l4(E0, j + 3), p1 = { [salta]: pp[salta], [o]: { tobillo: l3(E0, j), alto: 0.085, dir: eje(Y, qf), arriba: eje(Z, qf) } };
      mas(0.42, postura({ pelvis: V(lerp(H.x, S.x, 0.55), yPie - 0.05, lerp(H.z, S.z, 0.6)), pitch: 6, cabeza: 8, pies: p1, manos: colgando({ th: 10, fl: 24, ab: 14 }) })); mas(0.4, dePie()); quieto = t;
    } else { dejar(); const d = Math.abs(H.y - yPie) + (1 - P.up.y) * 0.6 + (mueve ? 0.2 : 0) + (baja ? 0.2 : 0); mas(Math.min(0.75, 0.34 + d * 0.7), dePie()); quieto = mueve ? t : 0; }
  } else if (tipo === 'sentado' || tipo === 'suelo') {
    const enSuelo = tipo === 'suelo'; let ya = H.y, z0 = H.z;
    if (est.recostado && lejos) { // tumbado: suelta el peso a los lados (o en los ganchos) antes de incorporarse
      const e = E0.slice(); for (const [k, s] of LAD) { const m = manosCon()(null, k, s, { yaw: 0 }); if (est.cosas.some((c) => c.rel[k])) { p3(e, MAN[k], m.grip); p4(e, MAN[k] + 3, baseQX(m.dir, m.eje)); p3(e, MAN[k] + 7, est.cosas[0].rack ? l3(E0, MAN[k] + 7) : V(s * 0.8, -0.3, 0.3)); } }
      mas(0.45, leer(rig, e)); dejar();
    }
    const asiento = enSuelo ? Math.max(0.12, Math.min(ya, 0.2)) : est.recostado ? Math.max(ya, Math.min(0.62, ya + 0.05)) : ya, dz = est.recostado ? 0.1 : enSuelo ? 0 : 0.04; z0 += dz;
    // pies al suelo, cerca de la cadera
    const lim = enSuelo ? 0.4 : 0.5, pp = {}; for (const [k, s] of LAD) { const q = pie[k], cerca = q.piso && q.z - z0 <= lim && q.z - z0 > 0.12; pp[k] = cerca ? { x: q.x, z: q.z, yaw: q.yaw } : { x: s * Math.max(0.14, Math.min(0.32, Math.abs(q.x))), z: z0 + (enSuelo ? 0.36 : 0.38), yaw: s * 0.14 }; }
    const zf = (pp.L.z + pp.R.z) / 2, alza = est.quietas.length && est.recostado ? 0.1 : 0;
    // por delante si está libre; si no, girando hacia un lado del asiento
    const frente = Math.max(mp.cuerpo(0, zf, 0.2), mp.cuerpo(0, zf - 0.15, 0.16) * 0.8, mp.cuerpo(0, zf + 0.3, 0.14) * 0.5) + (mp.pisa(pp.L.x, pp.L.z) > 0.04 || mp.pisa(pp.R.x, pp.R.z) > 0.04 ? 0.25 : 0);
    if (frente < 0.12 || enSuelo) {
      pies = pp; S.z = zf + 0.03;
      if (!enSuelo && lejos && !est.recostado) { pasar(() => ({ pelvis: V(0, asiento + 0.01, z0), pitch: 4, cabeza: 4, pies: pp })); const c = []; for (const pi of [40, 50, 58, 66, 74]) c.push({ pelvis: V(0, asiento + 0.01, z0 + 0.02), pitch: pi, curva: 10, cabeza: -24, pies: pp }); mas(0.5, alcanza(c)); dejar(); quieto = t; }
      else if (enSuelo) {
        if (lejos && est.act.eq.tipo === 'barra') { // con barra: estira las piernas y la rueda hasta pasar los pies
          const b = est.cosas[0], est2 = { L: { x: 0.12, z: z0 + (M.muslo + M.tibia) * 0.86, yaw: 0.1, pitch: -62 }, R: { x: -0.12, z: z0 + (M.muslo + M.tibia) * 0.86, yaw: -0.1, pitch: -62 } };
          mas(0.45, postura({ pelvis: V(0, asiento, z0), pitch: 14, curva: 16, cabeza: 0, pies: est2, manos: manosEn((c) => ({ p: V(0, Math.max(b.p1.y, 0.3), z0 + 0.44), q: c.q0 })) }));
          mas(0.45, postura({ pelvis: V(0, asiento, z0 + 0.03), pitch: 42, curva: 26, cabeza: -14, pies: est2, manos: manosCon() })); dejar(); mas(0.4, postura({ pelvis: V(0, asiento, z0), pitch: 12, curva: 16, cabeza: 0, pies: pp, manos: muslos(0.92) }));
        } else if (lejos) { mas(0.4, postura({ pelvis: V(0, asiento, z0), pitch: 6, curva: 14, cabeza: 4, pies: pp, manos: manosCon() })); dejar(); } else mas(est.P.up.y > 0.7 ? 0.32 : 0.45, postura({ pelvis: V(0, asiento, z0), pitch: 8, curva: 16, cabeza: 0, pies: pp, manos: muslos(0.92) }));
        quieto = t; mas(0.4, postura({ pelvis: V(0, 0.36, zf - 0.17), pitch: 46, curva: 14, cabeza: -22, pies: pp, manos: colgando({ th: 62, fl: 14, ab: 12 }) })); mas(0.24, postura({ pelvis: V(0, 0.6, zf - 0.16), pitch: 40, curva: 8, cabeza: -18, pies: pp, manos: muslos(0.8) }));
      } else {
        if (est.recostado) mas(0.42, postura({ pelvis: V(0, asiento, z0 + alza), pitch: 10, curva: 14, cabeza: 4, pies: pp, manos: muslos(0.7) }));
        mas(est.recostado ? 0.2 : 0.36, postura({ pelvis: V(0, asiento + 0.012, z0 + 0.05 + alza), pitch: 34, curva: 8, cabeza: -14, pies: pp, manos: muslos(0.78) })); quieto = t - 0.1;
      }
      if (!enSuelo) mas(0.27, postura({ pelvis: V(0, lerp(asiento, yPie, 0.45), zf - 0.13), pitch: 30, curva: 5, cabeza: -14, pies: pp, manos: muslos(0.72) }));
      mas(0.34, dePie());
    } else {
      let s = 1, b = 9; for (const q of [1, -1]) { const c = mp.cuerpo(q * 0.46, z0 + 0.2) * 4 + mp.pisa(q * 0.46, z0 + 0.12) + mp.pisa(q * 0.34, z0 + 0.34) + mp.cuerpo(q * 0.8, z0 + 0.2) * 2 + (q < 0 ? 0.1 : 0); if (c < b) { b = c; s = q; } }
      const ce = s > 0 ? 'L' : 'R', le = s > 0 ? 'R' : 'L', a = s * 62 * RAD;
      if (est.recostado) mas(0.42, postura({ pelvis: V(0, asiento, z0), pitch: 6, curva: 14, cabeza: 4, pies: { L: { tobillo: l3(E0, PIE.L), alto: 0.085, dir: eje(Y, l4(E0, PIE.L + 3)), arriba: eje(Z, l4(E0, PIE.L + 3)) }, R: { tobillo: l3(E0, PIE.R), alto: 0.085, dir: eje(Y, l4(E0, PIE.R + 3)), arriba: eje(Z, l4(E0, PIE.R + 3)) } }, rodilla: est.P.rodilla, manos: muslos(0.6) }));
      else if (lejos) { pasar(() => ({ pelvis: V(0, asiento + 0.01, z0), pitch: 4, cabeza: 4, pies: pp })); mas(0.45, postura({ pelvis: V(0, asiento + 0.01, z0), pitch: 56, curva: 10, cabeza: -24, pies: pp, manos: manosCon() })); dejar(); }
      pies = {}; pies[ce] = { x: s * 0.5, z: z0 + 0.12, yaw: a + s * 0.12 }; pies[le] = { x: s * 0.36, z: z0 + 0.36, yaw: a - s * 0.12 };
      const m1 = {}; m1[ce] = pies[ce]; m1[le] = { x: s * 0.2, z: z0 + 0.42, yaw: a * 0.6, h: 0.16 };
      mas(0.4, postura({ pelvis: V(s * 0.09, asiento + 0.015, z0 + 0.02), yaw: a * 0.75, pitch: 12, curva: 8, cabeza: -4, mira: a * 1.1, pies: m1, manos: muslos(0.7) }));
      mas(0.26, postura({ pelvis: V(s * 0.17, asiento + 0.02, z0 + 0.07), yaw: a, pitch: 34, curva: 8, cabeza: -14, pies, manos: muslos(0.78) })); quieto = t;
      S.x = s * 0.45; S.z = z0 + 0.25; S.yaw = a; mas(0.25, postura({ pelvis: V(s * 0.36, lerp(asiento, yPie, 0.5), z0 + 0.19), yaw: a, pitch: 28, curva: 4, cabeza: -12, pies, manos: muslos(0.74) })); mas(0.34, dePie());
    }
  } else if (tipo === 'pronoSuelo') {
    const apoya = l3(E0, MAN.L).y < 0.12 || l3(E0, MAN.R).y < 0.12, zh = apoya ? Math.max(E0[MAN.L + 2], E0[MAN.R + 2]) : H.z + 0.5, xh = Math.max(0.16, Math.abs(E0[MAN.L])), z = zh - 0.42;
    const p1 = { L: { x: 0.13, z: Math.max(pie.L.z, z - 0.62), yaw: 0, pitch: 58 }, R: { x: -0.14, z: z, yaw: -0.1 } }; pies = { L: { x: 0.13, z, yaw: 0.1 }, R: p1.R };
    mas(0.36, postura({ pelvis: V(0, 0.56, z - 0.3), pitch: 72, curva: 16, cabeza: -28, pies: p1, manos: suelo(xh, zh) })); mas(0.28, postura({ pelvis: V(0, 0.52, z - 0.2), pitch: 60, curva: 16, cabeza: -26, pies, manos: suelo(xh, zh, 0.03) })); quieto = t;
    S.z = z + 0.03; mas(0.26, postura({ pelvis: V(0, 0.7, z - 0.12), pitch: 36, curva: 8, cabeza: -16, pies, manos: muslos(0.8) })); mas(0.34, dePie());
  } else if (tipo === 'pronoBanco') {
    let s = 1, b = 9, zs = H.z - 0.25; for (const q of [1, -1]) for (const dz of [-0.25, -0.45, 0, -0.65, 0.2]) { const c = mp.cuerpo(q * 0.52, H.z + dz) * 4 + mp.pisa(q * 0.42, H.z + dz) + mp.pisa(q * 0.62, H.z + dz) + (q < 0 ? 0.1 : 0) + Math.abs(dz + 0.25) * 0.2; if (c < b - 1e-6) { b = c; s = q; zs = H.z + dz; } }
    if (lejos) { const e = E0.slice(); for (const [k, sg] of LAD) if (est.cosas.some((c) => c.rel[k])) { const m = manosCon()(null, k, sg, { yaw: 0 }); p3(e, MAN[k], m.grip); p4(e, MAN[k] + 3, baseQX(m.dir, m.eje)); } mas(0.32, leer(rig, e)); dejar(); }
    const ce = s > 0 ? 'L' : 'R', le = s > 0 ? 'R' : 'L', yb = Math.max(0.35, H.y - 0.13), ap = (A, k, sg) => mano(V(sg * 0.17 + s * 0.05, yb, H.z + 0.38), V(0, 0, 1), V(0, -1, 0), V(sg, 0.1, -0.6), -1), p1 = {};
    pies = {}; pies[ce] = { x: s * 0.62, z: zs, yaw: s * 0.2 }; pies[le] = { x: s * 0.42, z: zs, yaw: -s * 0.05 };
    p1[ce] = Object.assign({}, pies[ce]); p1[le] = { x: s * 0.2, z: zs - 0.25, yaw: 0, h: Math.max(0.2, H.y - 0.35), pitch: 45 };
    mas(0.44, postura({ pelvis: V(s * 0.26, Math.max(0.74, H.y * 0.95), zs + 0.02), pitch: 52, curva: 4, cabeza: -22, pies: p1, manos: ap })); mas(0.32, postura({ pelvis: V(s * 0.46, yPie - 0.13, zs - 0.06), pitch: 32, cabeza: -14, pies, manos: ap })); quieto = t;
    S.x = s * 0.52; S.z = zs + 0.03; mas(0.36, dePie());
  } else if (tipo === 'rodillas') {
    const zk = H.z; if (lejos) { mas(0.4, postura({ pelvis: H.clone(), pitch: 40, curva: 10, cabeza: -10, pies: { L: est.P.pie.L, R: est.P.pie.R }, rodilla: est.P.rodilla, manos: manosCon() })); dejar(); }
    const at = { L: { x: 0.12, z: zk - 0.34, yaw: 0, pitch: 62 }, R: { x: -0.13, z: zk + 0.3, yaw: -0.08 } }; pies = { L: { x: 0.11, z: zk + 0.28, yaw: 0.1 }, R: at.R };
    mas(0.42, postura({ pelvis: V(0, Math.max(0.5, H.y * 0.98), zk + 0.02), pitch: 14, cabeza: -4, pies: at, manos: { L: colgando({ th: 14, fl: 30 }), R: muslos(0.85) } })); mas(0.32, postura({ pelvis: V(0, 0.72, zk + 0.16), pitch: 28, cabeza: -12, pies: at, manos: { L: colgando({ th: 16, fl: 26 }), R: muslos(0.8) } }));
    S.z = zk + 0.31; mas(0.4, dePie()); quieto = t;
  } else if (tipo === 'colgado') {
    let z = H.z, b = 9; for (const d of [0, 0.12, 0.24, 0.36, -0.15, -0.3, 0.5]) { const c = libreAqui(0.1, H.z + d) + libreAqui(-0.1, H.z + d) + Math.abs(d) * 0.4; if (c < b) { b = c; z = H.z + d; } }
    S.z = z; pies = piesJunto(0.11); const cae = Math.max(0.2, Math.sqrt(2 * Math.max(0.05, H.y - yPie + 0.06) / 9.8));
    mas(cae * 0.62, postura({ pelvis: V(0, H.y - (H.y - yPie) * 0.42, lerp(H.z, z, 0.6)), pitch: 6, cabeza: 6, pies: { L: Object.assign({}, pies.L, { h: Math.max(0.12, pie.L.y * 0.5), pitch: 24 }), R: Object.assign({}, pies.R, { h: Math.max(0.12, pie.R.y * 0.5), pitch: 24 }) }, manos: colgando({ th: 120, fl: 30, ab: 24 }) }));
    mas(cae * 0.5, postura({ pelvis: V(0, yPie - 0.09, z), pitch: 12, cabeza: 2, pies, manos: colgando({ th: 60, fl: 40, ab: 20 }) })); quieto = t; mas(0.2, postura({ pelvis: V(0, yPie - 0.19, z - 0.05), pitch: 24, cabeza: -6, pies, manos: colgando({ th: 20, fl: 36, ab: 15 }) })); mas(0.36, dePie());
  } else { // de lado en el suelo
    const s = pie.L.x > H.x ? 1 : -1, x = H.x + s * 0.3; pies = { L: { x: x + 0.12, z: H.z + 0.36, yaw: 0.1 }, R: { x: x - 0.12, z: H.z + 0.34, yaw: -0.1 } };
    mas(0.45, postura({ pelvis: V(x, 0.17, H.z), pitch: 8, curva: 14, cabeza: 0, pies, manos: muslos(0.92) })); quieto = t; mas(0.38, postura({ pelvis: V(x, 0.38, H.z + 0.18), pitch: 46, curva: 14, cabeza: -22, pies, manos: colgando({ th: 60, fl: 16, ab: 12 }) }));
    S.x = x; S.z = H.z + 0.38; mas(0.26, postura({ pelvis: V(x, 0.62, H.z + 0.2), pitch: 38, curva: 6, cabeza: -16, pies, manos: muslos(0.8) })); mas(0.34, dePie());
  }
  const ln = linea(K);
  for (const k of ['L', 'R']) pies[k] = { x: pies[k].x, z: pies[k].z, yaw: pies[k].yaw || 0 };
  return { E: ln, dur: t, S, pies, suelta, quieto };
}

/* ---------- ruta por el suelo ---------- */
function ruta(costo, a, b) { // a, b = [x, z]; costo(x, z) ≥ 1
  const p = 0.09, x0 = -2.34, z0 = Math.min(a[1], b[1]) - 1.8, nx = 53, nz = Math.ceil((Math.abs(a[1] - b[1]) + 3.6) / p) + 1, N = nx * nz;
  const ix = (x) => Math.max(0, Math.min(nx - 1, Math.round((x - x0) / p))), iz = (z) => Math.max(0, Math.min(nz - 1, Math.round((z - z0) / p)));
  const C = new Float32Array(N); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) C[j * nx + i] = costo(x0 + i * p, z0 + j * p);
  const ini = iz(a[1]) * nx + ix(a[0]), fin = iz(b[1]) * nx + ix(b[0]), g = new Float32Array(N).fill(1e9), de = new Int32Array(N).fill(-1), fi = fin % nx, fj = Math.floor(fin / nx);
  const mon = [[0, ini]]; g[ini] = 0; // montículo binario
  const mete = (f, n) => { let i = mon.push([f, n]) - 1; while (i && mon[(i - 1) >> 1][0] > mon[i][0]) { const j = (i - 1) >> 1; [mon[i], mon[j]] = [mon[j], mon[i]]; i = j; } };
  const saca = () => { const r = mon[0], u = mon.pop(); if (mon.length) { mon[0] = u; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < mon.length && mon[c][0] < mon[m][0]) m = c; if (m === i) break; [mon[i], mon[m]] = [mon[m], mon[i]]; i = m; } } return r; };
  while (mon.length) {
    const [, n] = saca(); if (n === fin) break; const i = n % nx, j = (n - i) / nx;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a1 = i + di, b1 = j + dj; if (a1 < 0 || b1 < 0 || a1 >= nx || b1 >= nz) continue; const m = b1 * nx + a1, c = g[n] + Math.hypot(di, dj) * p * (C[n] + C[m]) / 2; if (c < g[m] - 1e-6) { g[m] = c; de[m] = n; mete(c + Math.hypot(a1 - fi, b1 - fj) * p, m); } }
  }
  let q = [b.slice()]; for (let n = de[fin]; n >= 0 && n !== ini; n = de[n]) q.push([x0 + (n % nx) * p, z0 + Math.floor(n / nx) * p]); q.push(a.slice()); q.reverse();
  // tensar y redondear: cada punto se acerca a la media de sus vecinos mientras no se meta en algo
  q = remuestrear(q, 0.12); for (let it = 0; it < 220; it++) { let mov = 0; for (let i = 1; i < q.length - 1; i++) { const mx = (q[i - 1][0] + q[i + 1][0]) / 2, mz = (q[i - 1][1] + q[i + 1][1]) / 2, c0 = costo(q[i][0], q[i][1]), c1 = costo(mx, mz); if (c1 <= Math.max(1.35, c0 + 0.02)) { mov += Math.abs(q[i][0] - mx) + Math.abs(q[i][1] - mz); q[i] = [mx, mz]; } } if (mov < 0.002) break; }
  return remuestrear(q, 0.05);
}
function remuestrear(q, d) {
  const L = [0]; for (let i = 1; i < q.length; i++) L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); const T = L[L.length - 1], n = Math.max(2, Math.ceil(T / d)), r = []; let j = 0;
  for (let i = 0; i <= n; i++) { const s = T * i / n; while (j < L.length - 2 && L[j + 1] < s) j++; const k = (s - L[j]) / (L[j + 1] - L[j] || 1); r.push([lerp(q[j][0], q[j + 1][0], k), lerp(q[j][1], q[j + 1][1], k)]); } return r;
}

/* ---------- andar: del punto S0 (pies f0) al S1 (pies f1) por «q» en Tw segundos ---------- */
function andar(C, q, o) {
  const { M, yPie, postura, brazoLibre, pieSuelo } = C, L = [0]; for (let i = 1; i < q.length; i++) L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const largo = L[L.length - 1], { Tw, yaw0, yaw1, f0, f1, suelo } = o, v0 = Math.min(0.9, (o.v0 || 0)); void v0;
  // velocidad: arranca y frena en ~0,7 s
  const ra = Math.min(0.42, 0.72 / Tw), vm = largo / (Tw * (1 - ra)), rampa = (x) => x * x * x * (x * (x * 0.0 - 0.5) + 1) * 2 / 2, I = (x) => { x = c01(x); return x * x * x - x * x * x * x / 2; }; void rampa; // I = ∫ smoothstep
  const s = (t) => { t = Math.max(0, Math.min(Tw, t)); const R = ra * Tw; if (t < R) return vm * R * I(t / R); if (t > Tw - R) return largo - vm * R * I((Tw - t) / R); return vm * (R * 0.5 + t - R); }, vel = (t) => (t <= 0 || t >= Tw ? 0 : vm * sua(Math.min(t, Tw - t) / (ra * Tw)));
  const enS = (x) => { let i = 0; if (x >= largo) return q[q.length - 1]; let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= x) a = m; else b = m; } i = a; const k = (x - L[i]) / (L[i + 1] - L[i] || 1); return [lerp(q[i][0], q[i + 1][0], k), lerp(q[i][1], q[i + 1][1], k)]; };
  // rumbo: la tangente del camino suavizada; al principio y al final se mezcla con hacia dónde mira el cuerpo parado
  const nR = Math.ceil(Tw / 0.02), Ru = new Float64Array(nR + 1), Cu = []; for (let i = 0; i <= nR; i++) { const x = s(i * Tw / nR), a = enS(Math.max(0, x - 0.16)), b = enS(Math.min(largo, x + 0.22)); Cu.push(Math.atan2(b[0] - a[0], b[1] - a[1])); }
  { let ant = yaw0; for (let i = 0; i <= nR; i++) { Cu[i] = ant + dAng(ant, Cu[i]); ant = Cu[i]; } const y1 = Cu[nR] + dAng(Cu[nR], yaw1), g0 = Math.min(0.85, 0.35 + Math.abs(dAng(yaw0, Cu[0])) * 0.33), g1 = Math.min(1.0, 0.4 + Math.abs(y1 - Cu[nR]) * 0.36);
    for (let i = 0; i <= nR; i++) { const t = i * Tw / nR; let r = lerp(yaw0, Cu[i], sua(t / g0)); r = lerp(r, y1, sua((t - (Tw - g1)) / g1)); Ru[i] = r; } for (let v = 0; v < 6; v++) { const c = Ru.slice(); for (let i = 1; i < nR; i++) Ru[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4; } }
  const rumbo = (t) => { const x = c01(t / Tw) * nR, i = Math.min(nR - 1, Math.floor(x)); return lerp(Ru[i], Ru[i + 1], x - i); };
  // pasos: n pisadas alternas; la última pareja cae en los pies de llegada
  const t0 = Math.min(0.5, Tw * 0.3), tF = Tw - 0.06; let n = Math.max(2, Math.round((tF - t0) / 0.5) + 1, Math.ceil(largo / 0.7)); const Tp = (tF - t0) / (n - 1), ds = Tp * 0.2;
  const dir0 = rumbo(Math.min(0.5, Tw * 0.4)), av = (f) => f.x * Math.sin(dir0) + f.z * Math.cos(dir0), dl = av(f0.L) - av(f0.R), giro = dAng(yaw0, dir0);
  let k0 = Math.abs(dl) > 0.07 ? (dl < 0 ? 'L' : 'R') : giro > 0.15 ? 'L' : giro < -0.15 ? 'R' : 'R';
  const lado = (k) => (k === 'L' ? 1 : -1), otro = (k) => (k === 'L' ? 'R' : 'L'), P = [];
  for (let i = 0; i < n; i++) {
    const k = i % 2 ? otro(k0) : k0, t = t0 + i * Tp, tm = Math.min(Tw, t + (Tp + ds) / 2), sube = i === 0 ? t0 * 0.3 : t0 + (i - 1) * Tp + ds; let p;
    if (i >= n - 2) p = Object.assign({}, f1[k]); else {
      const c = enS(s(tm)), y = rumbo(tm), f = rotY(Z, y), l = rotY(V(1, 0, 0), y), sg = lado(k); p = { x: c[0] + l.x * sg * 0.078 - f.x * 0.03, z: c[1] + l.z * sg * 0.078 - f.z * 0.03, yaw: y + sg * 0.1 };
      // no pisa discos ni patas: busca el hueco más cercano
      const ocup = (x, z) => Math.max(suelo(x + f.x * 0.12, z + f.z * 0.12), suelo(x - f.x * 0.03, z - f.z * 0.03)); if (ocup(p.x, p.z) > 0.03) { let b = 9, m = p; for (const df of [0, 0.08, -0.08, 0.16, -0.16, 0.24, -0.24]) for (const dl2 of [0, 0.06, 0.12, -0.05]) { const x = p.x + f.x * df + l.x * sg * dl2, z = p.z + f.z * df + l.z * sg * dl2, c2 = Math.abs(df) + Math.abs(dl2) * 1.4 + (ocup(x, z) > 0.03 ? 2 + ocup(x, z) : 0); if (c2 < b) { b = c2; m = { x, z, yaw: p.yaw }; } } p = m; }
    }
    const prev = [...P].reverse().find((u) => u.k === k), de = prev ? prev.p : f0[k]; let h = 0; for (let x = 0.12; x < 0.95; x += 0.08) h = Math.max(h, suelo(lerp(de.x, p.x, x) + Math.sin(p.yaw) * 0.1, lerp(de.z, p.z, x) + Math.cos(p.yaw) * 0.1));
    const d = Math.hypot(p.x - de.x, p.z - de.z); P.push({ k, t, sube, p, de, h: Math.min(0.6, h > 0.03 ? h + 0.05 : 0) + Math.min(0.045, 0.012 + d * 0.05), d });
  }
  const s0 = lado(k0), W = (t) => Math.min(1, vel(t) / 1.05), tabla = [[0, 1], [0.12, 1.12], [0.32, 0.72], [0.6, 0.02], [0.85, -0.3], [1, -0.32]], curvaPie = (x) => { let i = 0; while (i < 4 && x > tabla[i + 1][0]) i++; const [a, u] = tabla[i], [b, v] = tabla[i + 1]; return lerp(u, v, sua((x - a) / (b - a))); };
  const pieEn = (k, t) => {
    let u = null, sig = null; for (const x of P) if (x.k === k) { if (x.sube <= t) u = x; else { sig = x; break; } }
    const paso = (x) => Math.min(1, x.d / 0.9);
    if (u && t < u.t) { const x = (t - u.sube) / (u.t - u.sube), e = x - Math.sin(2 * Math.PI * x) / (2 * Math.PI), a = 50 * paso(u); return pieSuelo({ x: lerp(u.de.x, u.p.x, e), z: lerp(u.de.z, u.p.z, e), yaw: u.de.yaw + dAng(u.de.yaw, u.p.yaw) * sua(x), pitch: a * curvaPie(x), h: u.h * Math.pow(Math.sin(Math.PI * Math.pow(x, 0.85)), 1.3), dedos: sua(x / 0.3) }); }
    const base = u ? u.p : f0[k]; let pi = 0; if (u) pi = -16 * paso(u) * (1 - sua((t - u.t) / 0.11));
    if (sig) { const an = Math.max(0.03, Math.min(0.28, Tp * 0.55, sig.sube - (u ? u.t + 0.1 : 0))), x = c01((t - (sig.sube - an)) / an); if (x > 0) pi = lerp(pi, 50 * paso(sig), sua(x)); }
    return pieSuelo({ x: base.x, z: base.z, yaw: base.yaw, pitch: pi });
  };
  const LP = (M.muslo + M.tibia) * 0.998;
  return { largo, Tw, vm, pasos: P, E(t) {
    const w = W(t), fi = (t - t0) / Tp, c = enS(s(t)), y = rumbo(t), l = rotY(V(1, 0, 0), y), a = (vel(t + 0.05) - vel(t - 0.05)) / 0.1, co = Math.cos(Math.PI * fi), pies = { L: pieEn('L', t), R: pieEn('R', t) };
    const sw = 0.02 * w * s0 * Math.sin(Math.PI * (fi - 0.1)), pel = V(c[0] + l.x * sw, yPie - 0.004 - 0.008 * w - 0.026 * w * (0.5 + 0.5 * Math.cos(2 * Math.PI * (fi - 0.1))), c[1] + l.z * sw), yp = -s0 * 6 * w * co, ro = s0 * 2.6 * w * Math.sin(Math.PI * (fi - 0.05)), pitch = 2 + 2 * w + Math.max(-3, Math.min(4, a * 1.6));
    // la pierna de apoyo siempre llega al suelo: la cadera baja lo justo (límite suave)
    { const qH = new THREE.Quaternion().setFromAxisAngle(Y, y + yp * RAD); let m = 9; for (const [k, sg] of LAD) { const h = V(sg * Math.abs(M.cadera.x), 0, M.cadera.z || 0).applyQuaternion(qH), tb = pies[k].tobillo, d = Math.hypot(pel.x + h.x - tb.x, pel.z + h.z - tb.z); m = Math.min(m, tb.y + Math.sqrt(Math.max(0.05, LP * LP - d * d)) - M.cadera.y); } const x = pel.y - m + 0.012; if (x > 0) pel.y -= x < 0.024 ? x * x / 0.048 : x - 0.012; }
    const bra = {}; for (const [k, sg] of LAD) { const f = -sg * s0 * Math.cos(Math.PI * (fi - 0.07)); bra[k] = (A) => brazoLibre(A, k, sg, { yaw: y + yp * RAD * -0.4, th: 4 + (f > 0 ? 18 : 17) * f * w, fl: 15 + (f + 1) * 8.5 * w, ab: 9 + (M.abreBrazos || 0) - 1.5 * w }); }
    return postura({ pelvis: pel, yaw: y + yp * RAD, pitch, roll: ro, giro: -yp * 2.1, curva: -1, cabeza: -pitch * 0.6, mira: rumbo(Math.min(Tw, t + 0.3)), pies, manos: bra });
  } };
}

/* ---------- el viaje completo ---------- */
export function crearViaje(rig) {
  const C = cuerpoDe(rig);
  const api = {
    estacion(act) { const e = estacion(C, act); e.sal = salida(C, e); return e; },
    poner: (e) => poner(rig, e), mezcla, trasladar,
    // de una postura cualquiera andando: dónde está el cuerpo y cada pie en el suelo (para seguir desde ahí hacia otro sitio)
    parada(e) { const f = eje(Z, l4(e, QH)), p = {}; for (const [k] of LAD) { const d = eje(Y, l4(e, PIE[k] + 3)); p[k] = { x: e[PIE[k]], z: e[PIE[k] + 2], yaw: Math.atan2(d.x, d.z) }; } return { S: { x: e[PEL], z: e[PEL + 2], yaw: Math.atan2(f.x, f.z) }, pies: p }; },
    // A → B: A queda en z = −D; B en el origen. desde: { t } si A ya estaba a medio salir
    plan(A, B, op = {}) {
      const su = op.suelto, D = op.D || Math.min(4.8, Math.max(2.5, A.mapa.lim.z1 - B.mapa.lim.z0 + 0.85)), sa = A.sal, sb = B.sal;
      const est = [[A, -D], [B, 0]], alto = (x, z) => Math.max(...est.map(([e, o]) => e.mapa.pisa(x, z - o, 0.05)));
      const costo = (x, z) => { let c = 1 + (x < -0.2 ? 0.06 : 0); for (const [e, o] of est) { const p = e.mapa.pisa(x, z - o, 0.13), a = e.mapa.cuerpo(x, z - o, 0.3), b = e.mapa.cuerpo(x, z - o, 0.46); c += p > 0.3 ? 9 : p > 0.12 ? 3 : p > 0.03 ? 0.5 : 0; c += a * 70 + b * 1.6; } return c; };
      const bajaZ = (p) => ({ x: p.x, z: p.z - D, yaw: p.yaw }), S0 = su ? bajaZ(su.S) : { x: sa.S.x, z: sa.S.z - D, yaw: sa.S.yaw }, f0 = su ? { L: bajaZ(su.pies.L), R: bajaZ(su.pies.R) } : { L: { x: sa.pies.L.x, z: sa.pies.L.z - D, yaw: sa.pies.L.yaw }, R: { x: sa.pies.R.x, z: sa.pies.R.z - D, yaw: sa.pies.R.yaw } };
      const q = ruta(costo, [S0.x, S0.z], [sb.S.x, sb.S.z]); let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
      const x0 = su ? 0 : (op.x0 || 0), dA = su ? 0 : sa.dur - x0, sol = (s, d) => Math.min(0.3, d * 0.7, Math.max(0.02, s.dur - s.quieto), Math.max(0.02, s.dur - s.suelta - 0.2)), ovA = su ? 0 : sol(sa, dA), ovB = sol(sb, sb.dur);
      const Tw = Math.min(L / 0.8 + 0.5, Math.max(L / 1.62 + 0.62, (op.total || TOTAL) - (op.tf || 0) - dA - sb.dur + ovA + ovB)), W = andar(C, q, { Tw, yaw0: S0.yaw, yaw1: sb.S.yaw, f0, f1: sb.pies, suelo: alto });
      const tw0 = dA - ovA, te0 = tw0 + Tw - ovB, T = te0 + sb.dur;
      return { D, T, Tw, W, L, q, tw0, te0, dA, x0, ovA, ovB,
        // un cuadro: postura del cuerpo y coloca lo suelto de cada estación
        en(t) {
          const xa = Math.min(sa.dur, x0 + t), tw = t - tw0, te = t - te0, xb = Math.min(sb.dur, Math.max(0, sb.dur - te)); this.cosas = () => { A.poses(su ? sa.dur : xa, D); B.poses(te > 0 ? xb : sb.dur); };
          let e; if (tw <= 0) return trasladar(sa.E(xa), -D); if (te >= Tw * 0 + ovB + 0.2) return sb.E(xb);
          e = W.E(Math.min(Tw, tw)); if (!su && tw < ovA + 0.2) { const w0 = e; e = mezcla(trasladar(sa.E(xa), -D), w0, sua5(tw / (ovA + 0.2)), 0, PIE.L); piernas(e, w0); } /* los pies, siempre los del paso */ if (te > 0) { const b = sb.E(xb); e = mezcla(e, b, sua5(te / (ovB + 0.2)), 0, PIE.L); if (tw >= Tw) piernas(e, b); } return e;
        },
        pasos: W.pasos, vel: W.vm,
        // para las pruebas: por dónde roza el camino y qué se pisa
        roce: Math.max(0, ...q.map(([x, z]) => Math.max(...est.map(([e, o]) => e.mapa.cuerpo(x, z - o, 0.16))))), pisado: Math.max(0, ...W.pasos.map((s) => alto(s.p.x + Math.sin(s.p.yaw) * 0.08, s.p.z + Math.cos(s.p.yaw) * 0.08))) };
    }
  };
  return api;
}
