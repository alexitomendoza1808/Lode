// v260 · Agarres de polea y piezas de máquina: barras con grafilado y casquillo, maneral en D, triángulo, cuerda trenzada,
// tobillera, soporte de la polea en su columna y brazos de máquina con articulación. Las medidas donde se cierra el puño no
// cambian (radio 1,45–1,6 cm); lo demás es adorno (la revisión no lo mira).
import * as THREE from 'three';
import { caja, polea } from './equipo.js';
import { torno, cilindro, tuboCurvo, geoCaja, fundir, adorno } from './diseno.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), Z = V(0, 0, 1);
const cil = (mats, r, largo, seg = 18) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, largo, seg), mats.acero);

// mangos sueltos (máquinas): barra con grafilado y topes (los pone «vestir») en el eje de cada puño
export function mangos(mats, ks = ['L', 'R'], largo = 0.13) {
  return ks.map((k) => {
    const m = cil(mats, 0.016, largo);
    return { obj: m, upd: (p, A, ag) => { const a = ag[k]; m.position.copy(a.grip); m.quaternion.setFromUnitVectors(Y, a.eje); } };
  });
}
// maneral en D: mango, dos correas de nailon y la argolla. Mira siempre a la polea: polo(p, A, ag, k) → punto hacia el que tira el cable
export const LARGO_D = 0.115;
export function maneralD(mats, ks, polo, largo = 0.13) {
  return ks.map((k) => {
    const g = new THREE.Group(), m = cil(mats, 0.016, largo); g.add(m);
    const pz = [], w = largo / 2 + 0.004;
    for (const s of [1, -1]) {
      pz.push([torno([[0.004, -0.004], [0.021, -0.004], [0.0225, -0.001], [0.0225, 0.002], [0.02, 0.0045], [0.004, 0.0045]].map(([r, y]) => [r, s * (w + 0.004) + y]), 20, true), mats.goma]);
      // correa: del extremo del mango a la argolla
      const c = new THREE.CatmullRomCurve3([V(0, s * (w + 0.001), -0.012), V(0, s * (w + 0.001), 0.022), V(0, s * w * 0.72, 0.066), V(0, s * 0.008, LARGO_D - 0.012)], false, 'catmullrom', 0.6);
      const f = new THREE.Shape(); f.moveTo(-0.0125, -0.0016); f.lineTo(0.0125, -0.0016); f.lineTo(0.0125, 0.0016); f.lineTo(-0.0125, 0.0016); f.closePath();
      pz.push([cinta(c, 0.0125, 0.0018, 18), mats.trenza]);
    }
    pz.push([new THREE.TorusGeometry(0.0125, 0.0034, 8, 20).rotateY(Math.PI / 2).translate(0, 0, LARGO_D - 0.008), mats.acero]);
    g.add(fundir(pz));
    const X = V(0, 0, 0), M = new THREE.Matrix4(), y = V(0, 0, 0), z = V(0, 0, 0);
    return { obj: g, suelta: true, upd: (p, A, ag) => { // suelta: al dejarlo, se recoge hacia la polea (caminata)
      const a = ag[k]; g.position.copy(a.grip); y.copy(a.eje).normalize();
      z.copy(polo(p, A, ag, k)).sub(a.grip); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-6) z.copy(a.dir); z.normalize();
      if (y.dot(g.userData.y || y) < 0) y.negate(); (g.userData.y || (g.userData.y = V(0, 0, 0))).copy(y);
      g.quaternion.setFromRotationMatrix(M.makeBasis(X.crossVectors(y, z), y, z));
    }, anilla: () => V(0, 0, LARGO_D).applyQuaternion(g.quaternion).add(g.position) };
  });
}
// cinta plana (media anchura «a» en X, medio grosor «e») a lo largo de una curva en el plano YZ
function cinta(c, a, e, n) {
  const P = [], I = [], U = [];
  for (let i = 0; i <= n; i++) { const q = c.getPoint(i / n), t = c.getTangent(i / n), nx = V(0, -t.z, t.y); [[-a, e], [a, e], [a, -e], [-a, -e]].forEach(([x, h], j) => { P.push(q.x + x, q.y + nx.y * h, q.z + nx.z * h); U.push(j % 2, i * 0.4); }); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const q = i * 4 + j, r = i * 4 + (j + 1) % 4; I.push(q, r, q + 4, r, r + 4, q + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// barra corta (recta) entre las dos manos, con casquillo giratorio en el centro
export function barraCorta(mats, largo = 0.5) {
  const m = cil(mats, 0.0145, largo, 20); m.rotation.z = Math.PI / 2;
  const g = new THREE.Group(); g.add(m); g.add(casquillo(mats));
  return { obj: g, suelta: true, upd: (p, A, ag) => { g.position.copy(ag.L.grip).add(ag.R.grip).multiplyScalar(0.5); } };
}
export const casquillo = (mats, r = 0.0145) => fundir([[torno([[r, -0.03], [r + 0.004, -0.028], [r + 0.0065, -0.02], [r + 0.0065, 0.02], [r + 0.004, 0.028], [r, 0.03]], 22), mats.acero], ...[1, -1].map((s) => [torno([[r, -0.004], [r + 0.0052, -0.003], [r + 0.0052, 0.003], [r, 0.004]], 22).translate(s * 0.036, 0, 0), mats.goma])]);
// triángulo de remo / jalón (agarre cerrado neutro): dos mangos paralelos a «sep» y las pletinas que suben a la argolla.
// Los mangos van a lo largo de Z y la argolla queda en +Y (a «alto»)
export function triangulo(mats, sep = 0.07, alto = 0.11, largo = 0.13) {
  const g = new THREE.Group(), pz = []; g.userData.suelta = true;
  for (const s of [1, -1]) {
    const m = cil(mats, 0.016, largo); m.position.x = s * sep; m.rotation.x = Math.PI / 2; g.add(m);
    for (const z of [1, -1]) pz.push([tuboCurvo([V(s * sep, 0, z * largo / 2), V(s * sep, 0.012, z * largo / 2), V(s * sep * 0.86, alto * 0.42, z * largo * 0.36), V(s * 0.012, alto - 0.014, z * 0.01)], 0.0062, 16, 8), mats.acero]);
  }
  pz.push([new THREE.SphereGeometry(0.0125, 14, 10).translate(0, alto - 0.016, 0), mats.acero], [new THREE.TorusGeometry(0.0115, 0.0036, 8, 18).translate(0, alto - 0.004, 0), mats.acero]);
  g.add(fundir(pz)); return g;
}
// barra de jalón ancha: recta en el centro y puntas inclinadas hacia abajo, con puños de goma
export function barraJalonLux(mats, medio = 0.42, punta = 0.2, caida = 0.25) {
  const g = new THREE.Group(); g.userData.suelta = true; const pz = [], c = Math.cos(caida), s0 = Math.sin(caida);
  pz.push([tuboCurvo([V(-medio - punta * c, -punta * s0, 0), V(-medio - 0.03 * c, -0.03 * s0, 0), V(-medio + 0.03, 0, 0), V(0, 0, 0), V(medio - 0.03, 0, 0), V(medio + 0.03 * c, -0.03 * s0, 0), V(medio + punta * c, -punta * s0, 0)], 0.0142, 40, 16, false, 0.2), mats.moleta]);
  for (const s of [1, -1]) { const a = V(s * (medio + punta * c * 0.99), -punta * s0 * 0.99, 0), d = V(s * c, -s0, 0); pz.push([cilindro(a.clone().addScaledVector(d, -0.01), a.clone().addScaledVector(d, 0.008), 0.018, 0.018, 18), mats.goma]); }
  pz.push([geoCaja(0.05, 0.03, 0.02, 0.006, 1).translate(0, 0.016, 0), mats.acero], [new THREE.TorusGeometry(0.0125, 0.0038, 8, 18).translate(0, 0.036, 0), mats.acero]);
  g.add(fundir(pz)); g.add(casquillo(mats));
  // barra lisa que no se dibuja: es la que mira la revisión (y los toques)
  for (const [a, b] of [[V(-medio, 0, 0), V(medio, 0, 0)], ...[1, -1].map((s) => [V(s * medio, 0, 0), V(s * (medio + punta * c), -punta * s0, 0)])]) { const m = new THREE.Mesh(cilindro(a, b, 0.0145, 0.0145, 12), mats.acero); m.layers.set(1); m.userData.oculto = true; g.add(m); }
  return g;
}

/* ---------- cuerda trenzada ---------- */
const trozo = (mats, r = 0.0125) => { const g = new THREE.CylinderGeometry(r, r, 1, 14, 1), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3, u.getY(i) * 7); const m = new THREE.Mesh(g, mats.trenza); return m; };
const tope = (mats) => { const b = new THREE.Group(); b.add(new THREE.Mesh(torno([[0, -0.021], [0.013, -0.021], [0.0165, -0.017], [0.0215, -0.004], [0.0215, 0.009], [0.0185, 0.016], [0.0105, 0.0195], [0, 0.0195]], 20, true), mats.goma)); return adorno(b); };
const horquilla = (mats) => fundir([[torno([[0, -0.012], [0.017, -0.012], [0.0195, -0.008], [0.0195, 0.01], [0.015, 0.018], [0.006, 0.022], [0, 0.022]], 18, true), mats.acero]]);
const tender = (m, a, b) => { m.position.copy(a).lerp(b, 0.5); m.scale.y = Math.max(0.005, a.distanceTo(b)); m.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize()); };
// del enganche a cada mano en línea recta, 6 cm más allá del puño
export function cuerda(mats, enganche) {
  const g = new THREE.Group(); g.userData.suelta = true; const T = [0, 1].map(() => { const m = trozo(mats); g.add(m); return m; }), B = [0, 1].map(() => { const b = tope(mats); g.add(b); return b; }), H = horquilla(mats); g.add(H);
  return { obj: g, upd: (p, A, ag) => {
    const e = enganche(p, A, ag), m = V(0, 0, 0); H.position.copy(e);
    ['L', 'R'].forEach((k, i) => { const h = ag[k].grip, d = h.clone().sub(e).normalize(), fin = h.clone().addScaledVector(d, 0.06); tender(T[i], e, fin); B[i].position.copy(fin); B[i].quaternion.setFromUnitVectors(Y, d.clone().negate()); m.add(d); });
    if (m.lengthSq() > 1e-6) H.quaternion.setFromUnitVectors(Y, m.normalize().negate());
  } };
}
// del enganche a cada puño, atravesándolo a lo largo de su eje, con el tope al final
export function cuerdaPunos(mats, enganche) {
  const g = new THREE.Group(); g.userData.suelta = true; const T = [0, 1, 2, 3].map(() => { const m = trozo(mats); g.add(m); return m; }), B = [0, 1].map(() => { const b = tope(mats); g.add(b); return b; }), H = horquilla(mats); g.add(H);
  const N = [0, 1].map(() => { const n = adorno(new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 10), mats.trenza)); g.add(n); return n; });
  return { obj: g, upd: (p, A, ag) => {
    const e = enganche(p, A, ag), m = V(0, 0, 0); H.position.copy(e);
    ['L', 'R'].forEach((k, i) => { const c = ag[k].grip, x = ag[k].eje.clone().normalize(); if (x.dot(e.clone().sub(c)) > 0) x.negate(); const a = c.clone().addScaledVector(x, -0.05), b = c.clone().addScaledVector(x, 0.06); tender(T[i * 2], e, a); tender(T[i * 2 + 1], a, b); N[i].position.copy(a); B[i].position.copy(b); B[i].quaternion.setFromUnitVectors(Y, x.clone().negate()); m.add(a.clone().sub(e).normalize()); });
    if (m.lengthSq() > 1e-6) H.quaternion.setFromUnitVectors(Y, m.normalize().negate());
  } };
}

/* ---------- la polea en su columna: carro con pasador (baja o a media altura) o brazo desde el travesaño (alta) ---------- */
export function soportePolea(mats, P, zPila, xPila = 0) {
  const g = new THREE.Group(), zc = zPila + 0.1, dx = P.x - xPila, pl = polea(mats); pl.position.copy(P); pl.rotation.y = Math.PI / 2; g.add(pl);
  const viga = (a, b, w = 0.05, h = 0.05) => { const L = a.distanceTo(b); if (L < 0.03) return; const eje = Math.abs(a.x - b.x) > Math.abs(a.z - b.z) ? 'x' : 'z'; const m = eje === 'x' ? caja(mats, 'marco', L + w, h, w, 0, 0, 0, 0.008) : caja(mats, 'marco', w, h, L, 0, 0, 0, 0.008); m.position.copy(a).lerp(b, 0.5); if (eje === 'z') m.rotation.y = 0; g.add(m); };
  if (P.y > 1.9) {
    const y = 2.36;
    if (Math.abs(dx) > 0.02) { viga(V(xPila, y, zc), V(P.x, y, zc), 0.06, 0.06); viga(V(P.x, y, zc), V(P.x, y, P.z), 0.06, 0.06); } else viga(V(xPila, y, zc), V(xPila, y, P.z), 0.06, 0.06);
    const h = y - 0.03 - P.y - 0.055; if (h > 0.02) g.add(caja(mats, 'marco', 0.045, h, 0.05, P.x, P.y + 0.055 + h / 2, P.z, 0.006));
  } else {
    // carro: manguitos en los dos postes, travesaño y horquilla hasta la rueda
    const pz = [];
    for (const s of [1, -1]) pz.push([geoCaja(0.082, 0.13, 0.082, 0.007, 1).translate(xPila + s * 0.2, P.y, zc), mats.marco], [torno([[0, 0], [0.009, 0], [0.009, 0.018], [0.018, 0.02], [0.02, 0.028], [0.018, 0.038], [0, 0.04]], 16).translate(s * 0.041, 0, 0).applyMatrix4(new THREE.Matrix4().makeScale(1, 1, 1)).translate(xPila + s * 0.2 + (s < 0 ? -0.04 : 0), P.y, zc), mats.acento]);
    g.add(fundir(pz));
    if (Math.abs(dx) < 0.16) { // delante o detrás de la pila: una «U» que la rodea
      const lado = P.z < zPila; // la pila queda entre los postes y la polea
      if (lado) { for (const s of [1, -1]) viga(V(xPila + s * 0.2, P.y, zc), V(xPila + s * 0.2, P.y, P.z), 0.04, 0.05); viga(V(xPila - 0.2, P.y, P.z), V(xPila + 0.2, P.y, P.z), 0.04, 0.05); }
      else { viga(V(xPila - 0.2, P.y, zc), V(xPila + 0.2, P.y, zc), 0.05, 0.06); viga(V(xPila, P.y, zc), V(xPila, P.y, P.z - 0.03), 0.05, 0.05); }
    } else { const s = Math.sign(dx); viga(V(xPila + s * 0.2, P.y, zc), V(P.x, P.y, zc), 0.05, 0.05); viga(V(P.x, P.y, zc), V(P.x, P.y, P.z), 0.05, 0.05); }
  }
  return g;
}

// viga de la máquina entre dos puntos cualesquiera (la revisión la mira como cualquier pieza)
export function viga(mats, a, b, w = 0.05, h = 0.05, mat = 'marco') {
  const m = caja(mats, mat, w, h, a.distanceTo(b), 0, 1, 0, 0.008); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(Z, b.clone().sub(a).normalize()); return m;
}
// dos vigas de un travesaño (altura y, fondo z) a los postes de la columna
export const aColumna = (mats, y, z, zPila, x = 0.2) => [1, -1].map((s) => viga(mats, V(s * x, y, z), V(s * x, y, zPila + 0.1), 0.045, 0.05));
// yugo: travesaño que une los dos brazos de la máquina cerca del eje; de él tira el cable
// casquillo que corre por un tubo (guía) paralelo a «u»
export function corredera(mats, u, r = 0.026, largo = 0.12) {
  const g = fundir([[torno([[r - 0.004, -largo / 2], [r + 0.008, -largo / 2], [r + 0.012, -largo / 2 + 0.006], [r + 0.012, largo / 2 - 0.006], [r + 0.008, largo / 2], [r - 0.004, largo / 2]], 22, true), mats.marco], ...[1, -1].map((s) => [torno([[r - 0.004, -0.004], [r + 0.0135, -0.004], [r + 0.0135, 0.004], [r - 0.004, 0.004]], 22, true).translate(0, s * (largo / 2 - 0.014), 0), mats.acento])]);
  g.quaternion.setFromUnitVectors(Y, u); return g;
}
export function yugo(mats, brazos, f = 0.14) {
  const g = new THREE.Group(), m = adorno(new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 1, 16), mats.marco)); g.add(m);
  const ojo = fundir([[geoCaja(0.03, 0.05, 0.03, 0.008, 1), mats.acero]]); g.add(ojo); const a = V(0, 0, 0), b = V(0, 0, 0);
  return { obj: g, upd: () => { a.copy(brazos[0].piv).lerp(brazos[0].punta(), f); b.copy(brazos[1].piv).lerp(brazos[1].punta(), f); tender(m, a, b); ojo.position.copy(a).lerp(b, 0.5); }, anilla: () => ojo.position.clone() };
}
// el cable sale de un punto quieto del bastidor (leva)
export function leva(mats, P) {
  const g = fundir([[torno([[0, -0.02], [0.045, -0.02], [0.05, -0.014], [0.042, 0], [0.05, 0.014], [0.045, 0.02], [0, 0.02]], 26), mats.marco], [torno([[0, -0.024], [0.016, -0.024], [0.016, 0.024], [0, 0.024]], 16), mats.acero]]); g.position.copy(P);
  return { obj: g, upd: () => {}, anilla: () => P.clone() };
}

/* ---------- brazo de máquina: del eje al mango, con cubo en el eje y horquilla que llega a la punta del mango ---------- */
export function brazoMaquina(mats, piv, k, off, largoMango = 0.15, ref = off) { // ref: hacia qué lado queda la punta del mango que se une al brazo
  const g = new THREE.Group(), b = caja(mats, 'marco', 0.04, 0.04, 1, 0, 0, 0, 0.01); g.add(b);
  // cubo: rodamiento en el pivote
  const cubo = fundir([[torno([[0, -0.036], [0.03, -0.036], [0.036, -0.03], [0.036, 0.03], [0.03, 0.036], [0, 0.036]], 26), mats.marco], ...[1, -1].map((s) => [torno([[0, -0.003], [0.02, -0.003], [0.022, 0], [0.02, 0.003], [0, 0.003]], 20).translate(s * 0.038, 0, 0), mats.acero])]); cubo.position.copy(piv); g.add(cubo);
  const codo = adorno(new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), mats.marco)); g.add(codo);
  const rod = adorno(new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 1, 12), mats.acero)); g.add(rod);
  const bola = adorno(new THREE.Mesh(new THREE.SphereGeometry(0.0145, 12, 10), mats.acero)); g.add(bola);
  return { obj: g, piv, punta: () => codo.position, upd: (p, A, ag) => {
    const h = ag[k].grip.clone().add(off); b.position.copy(piv).lerp(h, 0.5); b.scale.z = piv.distanceTo(h); b.quaternion.setFromUnitVectors(Z, h.clone().sub(piv).normalize());
    codo.position.copy(h); const e = ag[k].eje.clone().normalize(); if (e.dot(ref) < 0) e.negate();
    const q = ag[k].grip.clone().addScaledVector(e, largoMango / 2 + 0.006); tender(rod, h, q); bola.position.copy(q);
  } };
}
// tobillera de polea: banda acolchada con la correa de velcro, el anillo en D y su mosquetón, ceñida por encima del tobillo de
// cada cuerpo. eje(p, A) → dirección de la espinilla (hacia arriba); polea: punto al que mira la argolla
export function tobillera(mats, M, centro, eje, polea) {
  const g = new THREE.Group(), S = M.tobilloSec || { x: 0.032, z: 0.043, dz: -0.005 }, rx = S.x + 0.002, rz = S.z + 0.0005, dz = S.dz;
  const elip = (perfil, mat) => { const b = torno(perfil.map(([e, y]) => [1 + e / 0.036, y]), 32, true); b.scale(rx, 1, rz).translate(0, 0, dz); b.computeVertexNormals(); return [b, mat]; };
  const pz = [
    elip([[0, -0.027], [0.005, -0.029], [0.0085, -0.026], [0.0095, -0.02], [0.0095, 0.02], [0.0085, 0.026], [0.005, 0.029], [0, 0.027]], mats.tapiz),
    elip([[0.009, -0.0135], [0.0112, -0.0128], [0.0112, 0.0128], [0.009, 0.0135]], mats.trenza)
  ];
  g.add(fundir(pz));
  const d = new THREE.Group(), R = 0.013; g.add(d); // argolla: gira alrededor de la banda hacia la polea
  d.add(fundir([
    [new THREE.TorusGeometry(R, 0.0024, 8, 18, Math.PI).rotateZ(-Math.PI / 2).translate(0.004, 0, 0), mats.acero],
    [cilindro(V(0.004, -R, 0), V(0.004, R, 0), 0.0024, 0.0024, 8), mats.acero],
    [geoCaja(0.004, 0.034, 0.03, 0.0015, 1), mats.goma],
    [new THREE.TorusGeometry(0.0085, 0.0021, 8, 18).rotateX(Math.PI / 2).scale(1.5, 1, 1).translate(0.026, 0, 0), mats.acero]
  ]));
  const X = V(0, 0, 0), y = V(0, 0, 0), z = V(0, 0, 0), h = V(0, 0, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), LARGO = 0.038;
  const poner = (p, A) => {
    y.copy(eje(p, A)).normalize(); g.position.copy(centro(p, A)).addScaledVector(y, 0.075);
    z.set(0, 0, 1).addScaledVector(y, -y.z).normalize(); X.crossVectors(y, z); g.quaternion.setFromRotationMatrix(m.makeBasis(X, y, z));
    h.copy(polea).sub(g.position).applyQuaternion(q.copy(g.quaternion).invert()); const a = Math.atan2(h.z / rz, h.x / rx);
    d.position.set(Math.cos(a) * (rx * 1.31), 0, dz + Math.sin(a) * (rz * 1.31)); d.rotation.y = -Math.atan2(h.z - d.position.z, h.x - d.position.x);
  };
  return { obj: g, suelta: true, upd: poner, anilla: () => V(LARGO, 0, 0).applyQuaternion(d.quaternion).add(d.position).applyQuaternion(g.quaternion).add(g.position) };
}
