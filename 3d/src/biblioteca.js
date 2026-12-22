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
import { barraJalonLux, cuerdaPunos, soportePolea } from './agarres.js';
import { torno, tuboCurvo, geoCaja, fundir, letrero } from './diseno.js';
export { cuerdaPunos };
import { ik2 } from './cuerpo.js';
export { banco, rack, polea, caja };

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
function suavPerfil(P) {
  const ks = [...P.keys()], k0 = Math.min(...ks), k1 = Math.max(...ks), v = [];
  for (let k = k0; k <= k1; k++) { let m = -9; for (let i = k - 2; i <= k + 2; i++) if (P.has(i)) m = Math.max(m, P.get(i)); v.push(m); }
  return { k0, k1, v };
}
export function tronco(o, M) {
  // v248: tumbado boca arriba, cada avatar puede flexionar algo más el cuello (cabeza más atrás que la espalda: no toca el banco)
  if (M && M.cabezaTumbado && (o.pitch || 0) < -60) o = Object.assign({}, o, { cabeza: (o.cabeza || 0) + M.cabezaTumbado * Math.min(1, (-(o.pitch) - 60) / 15) });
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
  const L = M.dyPecho, dz = M.dzPecho;
  // cada punto de la espalda (dy sobre Spine2, «sale» por detrás) girado θ ≈ −90° queda a y = (L+dy)·cos θ − (dz−sale)·sin θ del
  // hueso Hips; el más bajo de la espalda alta (no solo el de Spine2: con una espalda musculosa los omóplatos sobresalen 4 cm
  // más) se apoya en el banco, a −atrasHips como los glúteos
  const perfil = (M.espalda || [[0, M.espaldaZ(0)]]).filter(([dy]) => dy >= -0.05 && dy <= 0.25);
  let mejor = -90, err = 9;
  for (let t = -100; t <= -70; t += 0.25) {
    const r = t * RAD, c = Math.cos(r), s = Math.sin(r);
    let bajo = 9; for (const [dy, sale] of perfil) bajo = Math.min(bajo, (L + dy) * c - (dz - sale) * s);
    const e = Math.abs(bajo + M.atrasHips - 0.008); if (e < err) { err = e; mejor = t; } // 8 mm: la espalda alta se arquea al empujar
  }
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
  // v248: cuánto sale la cabeza por delante (+1) o por detrás (−1) a la altura dy sobre su centro (perfil real ±1,5 cm: barbilla, nuca)
  r.cabezaSale = (dy, lado = 1) => {
    // perfil continuo: máximo en ±2 cm de cada centímetro, interpolado; fuera de la cabeza cae deprisa pero sin escalón
    const P = lado > 0 ? M.cabeza.pf : M.cabeza.pb; if (!P || !P.size) return -9;
    const cache = lado > 0 ? (M.cabeza._sf || (M.cabeza._sf = suavPerfil(P))) : (M.cabeza._sb || (M.cabeza._sb = suavPerfil(P)));
    const x = dy * 100, k0 = cache.k0, k1 = cache.k1;
    if (x <= k0) return cache.v[0] - (k0 - x) * 0.03;
    if (x >= k1) return cache.v[cache.v.length - 1] - (x - k1) * 0.03;
    const i = Math.floor(x - k0), t = x - k0 - i; return cache.v[i] * (1 - t) + cache.v[Math.min(i + 1, cache.v.length - 1)] * t;
  };
  r.nPecho = nP; r.uPecho = uP; r.M = M;
  // punto de la superficie delantera del tronco a la altura dy (respecto del hueso Spine2), separado «fuera» metros
  r.frente = (dy, fuera = 0) => r.pecho.clone().addScaledVector(uP, dy).addScaledVector(nP, M.frenteZ(dy) + fuera);
  // punto de la superficie de la espalda a la altura dy (respecto de Spine2), separado «fuera» metros
  r.detras = (dy, fuera = 0) => r.pecho.clone().addScaledVector(uP, dy).addScaledVector(nP, -(M.espaldaZ(dy) + fuera));
  r.dyHombro = M.hombro.y - M.dyPecho; // altura de los hombros respecto de Spine2 (rack frontal, press)
  // barra sobre los deltoides, pegada a la clavícula (sentadilla frontal, cargada). v255: 4 cm más arriba y más atrás; quedaba colgando a media altura del pecho
  r.rack = () => { const f = r.frente(r.dyHombro + 0.07, 0.026), zS = r.hombroM.clone().sub(r.pecho).dot(r.nPecho) + 0.045, z = f.clone().sub(r.pecho).dot(r.nPecho); return f.addScaledVector(r.nPecho, Math.max(0, zS - z)); };
  r.hombroM = r.hombro.L.clone().add(r.hombro.R).multiplyScalar(0.5);
  r.caderaM = r.cadera.L.clone().add(r.cadera.R).multiplyScalar(0.5);
  return r;
}

/* ---------- hombro ---------- */
const LADO_RIT = [['L', 1], ['R', -1]], cubica = (p, q, r, s, x) => q + 0.5 * x * (r - p + x * (2 * p - 5 * q + 4 * r - s + x * (3 * (q - r) + s - p)));
// cuánto sube la clavícula (radianes) con el brazo donde lo lleva esta mano: nada hasta ~25° de elevación, ~14° con el brazo horizontal, ~30° arriba del todo
function elevacion(rig, a, m, k) {
  const M = rig.M, h = a.hombro[k], g = rig.manos ? rig.manos.centro(k) : rig.G[k], mu = m.grip.clone().addScaledVector(m.dir, -g.y), d = mu.sub(h), D = Math.min(d.length(), M.brazo + M.antebrazo - 1e-3), u = d.clone().normalize();
  const c = Math.min(1, Math.max(-1, (M.brazo ** 2 + D * D - M.antebrazo ** 2) / (2 * M.brazo * D))), pl = m.polo.clone().addScaledVector(u, -m.polo.dot(u)); const co = u.multiplyScalar(c); if (pl.lengthSq() > 1e-8) co.addScaledVector(pl.normalize(), Math.sqrt(1 - c * c));
  const th = Math.acos(Math.min(1, Math.max(-1, -co.dot(a.uPecho)))) / RAD, x = Math.min(1, Math.max(0, (th - 25) / 140)); return 31 * RAD * x * x * (3 - 2 * x);
}

/* ---------- de spec a definición que usa el motor ---------- */
export function definir(rig, spec) {
  const M = rig.M;
  let ultP = NaN, ultA = null, ritmo = null;
  /* v261 · ritmo escapulohumeral: al levantar el brazo, la clavícula y el omóplato suben con él (de cada 3° que sube el brazo, 1° es del
     hombro). Sin esto el brazo subía solo y el hombro se quedaba abajo, encogido. Se calcula una vez por ejercicio (17 fases) y se
     interpola; las manos se colocan ya con el hombro en su sitio. spec.ritmo: 0 = sin él, 1 = completo */
  const prepara = () => {
    if (!ritmo) {
      const kR = spec.ritmo != null ? spec.ritmo : 1;
      // spec.alza(p): metros que sube el hombro por el ritmo. Colgado de la barra o en un jalón, el cuerpo cuelga (o el maneral queda) eso más lejos y el codo se estira del todo. Dos pasadas: al colgar más bajo el brazo sube un poco más
      for (let n = 0; n < 2; n++) {
        const rr = []; for (let i = 0; i <= 16; i++) { const q = i / 16, B = tronco(spec.cuerpo(q, M), M), a = anclas(rig, B), m = spec.manos(q, a, M), tumba = B.up.y < 0.5 && B.fwd.y > 0.5 ? 0.35 : 1; rr.push(LADO_RIT.map(([k]) => elevacion(rig, a, m[k], k) * kR * tumba)); }
        ritmo = rr;
        const alzas = rr.map((g, i) => { const c = spec.cuerpo(i / 16, M), a = anclas(rig, tronco(c, M)).hombroM.y; return anclas(rig, conRitmo(i / 16, tronco(c, M))).hombroM.y - a; });
        spec.alza = (q) => { const x = Math.min(1, Math.max(0, q)) * 16, i = Math.min(15, Math.floor(x)); return alzas[i] + (alzas[i + 1] - alzas[i]) * (x - i); }; if (spec.__ac) spec.__ac.clear();
      }
    }
  };
  const conRitmo = (p, T) => {
    const x = Math.min(1, Math.max(0, p)) * 16, i = Math.min(15, Math.floor(x)), t = x - i, v = (j, c) => ritmo[Math.min(16, Math.max(0, j))][c];
    LADO_RIT.forEach(([k, s], c) => { const g = cubica(v(i - 1, c), v(i, c), v(i + 1, c), v(i + 2, c), t); if (Math.abs(g) > 1e-4) T.clav[k].normalize().applyAxisAngle(EZ, s * g); });
    return T;
  };
  const Tr = (p) => { prepara(); return conRitmo(p, tronco(spec.cuerpo(p, M), M)); };
  const A = (p) => { if (p !== ultP || !ultA) { ultA = anclas(rig, Tr(p)); ultP = p; } return ultA; };
  const def = Object.assign(Object.create(spec), {
    nuevo: true, M, A,
    equipo: spec.equipo.tipo, eq: spec.equipo,
    lineas: spec.lineas || ['L', 'R'],
    tempo: spec.tempo || { con: 1, arriba: 0.3, exc: 1.6, abajo: 0.3 },
    agarres(p) { const a = A(p); return spec.manos(p, a, M); },
    pose(p) {
      const T = Tr(p);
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
export function barraJalon(mats, ancho = 1.2) { return barraJalonLux(mats, ancho * 0.4, ancho * 0.17, 0.3); }

/* ====================================================================
   HERRAMIENTAS PARA LAS FAMILIAS DEL CATÁLOGO (v207)
   ==================================================================== */
export const mir = (v) => V(-v.x, v.y, v.z);
// mano derecha copiada de la izquierda en espejo: las barras quedan simétricas aunque los hombros del avatar difieran unos mm
// ronda 3: también refleja el codo y la muñeca de la cinemática directa (los usa pegarAPiernas; antes el brazo derecho
// recibía el codo izquierdo y saltaba)
export const espejo = (m) => Object.assign({}, m, { grip: mir(m.grip), dir: mir(m.dir), eje: mir(m.eje).negate(), polo: mir(m.polo) },
  m.codoP ? { codoP: mir(m.codoP) } : {}, m.muneca ? { muneca: mir(m.muneca) } : {});
// dirección a partir de ángulos: az (0 = +z delante, 90 = +x lado izquierdo del avatar), el (+ arriba)
export const dirAng = (az, el) => V(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD));
// vector expresado en el marco del pecho (x = izquierda del avatar, y = hacia la cabeza, z = hacia delante) → mundo
export const enPecho = (A, v) => v.clone().applyQuaternion(A.qPecho);
export const enPelvis = (A, v) => v.clone().applyQuaternion(A.qPelvis || A.qPecho);
// brazo por cinemática directa: el codo y la muñeca quedan EXACTAMENTE donde se pide (el IK del rig los reproduce),
// y el centro del puño (donde va la barra o el mango) sale de la muñeca real de la malla.
//   dB: dirección del brazo (hombro → codo), dA: del antebrazo (codo → muñeca), palma: hacia dónde mira la palma
export function brazoFK(sp, A, k, dB, dA, palma, o = {}) {
  const M = sp.M, G = sp._rig.G[k], h = A.hombro[k], lg = M.largos[k];
  const ub = dB.clone().normalize(), ua = dA.clone().normalize();
  const codo = h.clone().addScaledVector(ub, lg[0] * 0.998);
  const muneca = codo.clone().addScaledVector(ua, lg[1] * 0.998);
  const dedos = (o.dedos || ua).clone().normalize();
  const pal = palma.clone().addScaledVector(dedos, -palma.dot(dedos)).normalize();
  const eje = dedos.clone().cross(pal).normalize(), zv = eje.clone().cross(dedos).normalize();
  const grip = muneca.clone().addScaledVector(eje, G.x).addScaledVector(dedos, G.y).addScaledVector(zv, G.z);
  let polo = codo.clone().sub(h.clone().lerp(muneca, 0.5)); const uu = muneca.clone().sub(h).normalize(); polo.addScaledVector(uu, -polo.dot(uu)); // v208: solo la parte perpendicular al brazo
  // ronda 3: brazo casi recto → se conserva la DIRECCIÓN del codo de la cinemática directa (estable mientras dB/dA varían de forma
  // continua); solo con el brazo exactamente recto se usa el polo por defecto (antes el cambio era a 2 cm: el codo «saltaba»)
  if (polo.lengthSq() < 1e-10) polo = (o.polo || enPecho(A, V(0, 0, -1))).clone(); else polo.normalize();
  const m = mano(grip, dedos, pal, polo, o.cierre != null ? o.cierre : 1);
  m.codoP = codo; m.muneca = muneca;
  return m;
}
// ronda 3: brazo que lleva el puño a un PUNTO con IK de dos huesos (largos reales del avatar) y el codo hacia «polo».
// El codo se dobla en su plano natural (sin giros falsos); la muñeca se corrige para que el centro del puño caiga en «grip».
export function brazoHacia(sp, A, k, grip, polo, palma, o = {}) {
  const h = A.hombro[k], lg = sp.M.largos[k];
  const w = grip.clone();
  let m = null;
  for (let i = 0; i < 4; i++) {
    const { medio, fin } = ik2(h, w, lg[0] * 0.998, lg[1] * 0.998, polo);
    m = brazoFK(sp, A, k, medio.clone().sub(h), fin.clone().sub(medio), palma, Object.assign({ polo }, o));
    w.add(grip.clone().sub(m.grip));
  }
  // brazo casi recto: el polo de la cinemática directa es ruido → se mezcla de forma continua con el polo pedido
  {
    const u = m.muneca.clone().sub(h).normalize(), e = m.codoP.clone().sub(h), perp = e.addScaledVector(u, -e.dot(u)), L = perp.length(), f = Math.min(1, L / 0.05);
    const pp = polo.clone().addScaledVector(u, -polo.dot(u)).normalize();
    m.polo = pp.multiplyScalar(1 - f).add(L > 1e-6 ? perp.normalize().multiplyScalar(f) : V(0, 0, 0)).normalize();
  }
  return m;
}
// ronda 3: trayectoria de un remo: del agarre colgando (brazo extendido) al punto final pegado al tronco, con un arco «alto»
// (en metros, hacia fuera del tronco) para no rozar piernas ni abdomen por el camino
export function caminoRemo(ini, fin, q, fuera, arco = 0.04) {
  return ini.clone().lerp(fin, q).addScaledVector(fuera, arco * Math.sin(Math.PI * q));
}
// abajo el codo queda apenas flexionado (≈ 96 % del alcance): sin bloquear y sin que el IK se vuelva hipersensible al arrancar
// ronda 3: punto delante del OMBLIGO (≈ 12 cm por encima de la línea de las caderas, sobre la superficie del abdomen)
export const ombligo = (A, fuera = 0, sobre = 0.12) => A.frente(A.caderaM.clone().addScaledVector(A.uPecho, sobre).sub(A.pecho).dot(A.uPecho), fuera);
export const sinBloquear = (A, k, g, f = 0.96) => A.hombro[k].clone().lerp(g, f);
// dos manos en una barra: la izquierda por cinemática directa y la derecha en espejo
export const parFK = (sp, A, dB, dA, palma, o) => { const L = brazoFK(sp, A, 'L', dB, dA, palma, o); return { L, R: espejo(L) }; };
// centro entre las dos manos (dónde va la barra)
export const centro = (m) => m.L.grip.clone().add(m.R.grip).multiplyScalar(0.5);
// v208: z de la superficie DELANTERA de la pierna k (muslo o tibia) a la altura y; -Infinity si esa altura no toca la pierna
export function frentePierna(sp, p, A, M, k, y) {
  const P = sp.piernas(p, A, M), t = P.pie[k].tobillo, h = A.cadera[k], pol = P.rodilla[k];
  const d = t.clone().sub(h), Ld = d.length(), a = M.muslo, b = M.tibia, x = Math.min(Ld, a + b - 1e-4);
  const ca = Math.max(-1, Math.min(1, (a * a + x * x - b * b) / (2 * a * x))), u = d.clone().normalize();
  const w = pol.clone().sub(u.clone().multiplyScalar(pol.dot(u))).normalize();
  const rod = h.clone().addScaledVector(u, a * ca).addScaledVector(w, a * Math.sqrt(1 - ca * ca));
  let z = -Infinity, zTop = -Infinity;
  // cada segmento es un cilindro de radio «off» (lo que sobresale por delante): el punto más adelantado de su superficie a la altura y
  for (const [p0, p1, off] of [[h, rod, M.musloDelante], [rod, t, M.tibiaDelante]]) {
    const sg = p1.clone().sub(p0), L = sg.length(), u0 = sg.clone().normalize();
    const e1 = Math.abs(u0.x) < 0.9 ? V(1, 0, 0).cross(u0).normalize() : V(0, 1, 0).cross(u0).normalize(), e2 = u0.clone().cross(e1);
    // v252: corte exacto del cilindro a la altura y: en cada punto t del segmento, los dos ángulos cuya superficie está a esa altura
    // (antes: 32 ángulos sueltos a ± 12 mm; con un muslo grueso quedaban huecos y el frente saltaba 5 cm de un cuadro a otro)
    const Ay = Math.hypot(e1.y, e2.y), a0 = Math.atan2(e2.y, e1.y), Az = Math.hypot(e1.z, e2.z);
    if (p0 === h) zTop = Math.max(zTop, h.z + Az * off);
    const corte = (t) => {
      if (!(t >= 0 && t <= L)) return;
      const c = (y - p0.y - t * u0.y) / (off * Ay); if (!(Math.abs(c) <= 1 + 1e-9)) return;
      const q = Math.acos(Math.max(-1, Math.min(1, c)));
      for (const a of [a0 + q, a0 - q]) z = Math.max(z, p0.z + t * u0.z + off * (e1.z * Math.cos(a) + e2.z * Math.sin(a)));
    };
    let t0 = 0, t1 = L;      // tramo del segmento que corta esa altura
    if (Math.abs(u0.y) > 1e-4) { const x0 = (y - p0.y - off * Ay) / u0.y, x1 = (y - p0.y + off * Ay) / u0.y; t0 = Math.max(0, Math.min(x0, x1)); t1 = Math.min(L, Math.max(x0, x1)); }
    if (t1 >= t0) for (let i = 0; i <= 16; i++) corte(t0 + (t1 - t0) * i / 16);
  }
  // v248: por encima del muslo (brazos cortos: la barra arriba queda a la altura de la ingle) vale el frente del muslo
  // en su raíz; antes devolvía −∞ y la barra se metía en la pelvis y saltaba al cruzar esa altura
  if (z === -Infinity && y > h.y - 0.03) z = zTop;
  return z;
}
// ronda 3: punto del EJE de la pierna k (muslo o tibia) a la altura y; null si esa altura no cruza la pierna
export function ejePierna(sp, p, A, M, k, y) {
  const P = sp.piernas(p, A, M), t = P.pie[k].tobillo, h = A.cadera[k], pol = P.rodilla[k];
  const d = t.clone().sub(h), Ld = d.length(), a = M.muslo, b = M.tibia, x = Math.min(Ld, a + b - 1e-4);
  const ca = Math.max(-1, Math.min(1, (a * a + x * x - b * b) / (2 * a * x))), u = d.clone().normalize();
  const w = pol.clone().sub(u.clone().multiplyScalar(pol.dot(u))).normalize();
  const rod = h.clone().addScaledVector(u, a * ca).addScaledVector(w, a * Math.sqrt(1 - ca * ca));
  for (const [p0, p1] of [[h, rod], [rod, t]]) {
    const lo = Math.min(p0.y, p1.y), hi = Math.max(p0.y, p1.y);
    if (y < lo || y > hi || hi - lo < 1e-4) continue;
    return p0.clone().lerp(p1, (y - p0.y) / (p1.y - p0.y));
  }
  return null;
}
// ronda 3 (regla general): NINGUNA barra, cuerda o mancuerna atraviesa muslos ni tibias. Se aplica a todos los ejercicios de pie:
// si el agarre está delante del eje de la pierna pero dentro de su volumen, se desliza hacia delante hasta rozarla (pegarAPiernas,
// que además mantiene los brazos dentro de su alcance). Lo que va por detrás de las piernas o entre ellas no se toca.
export function noAtravesarMuslos(sp, p, A, M, r) {
  if (!r || !r.L || !r.R || !r.L.grip || !r.R.grip || !sp.piernas || sp.libreMuslos) return r;
  // sentado, tumbado o en cuclillas: no aplica. Ronda 3: se apaga gradualmente entre 0,72 y 0,62 m de cadera (antes un corte
  // seco a 0,7 m: en el fondo de la búlgara o la zancada la mancuerna saltaba de delante a detrás del muslo)
  const wc = Math.max(0, Math.min(1, (Math.min(A.cadera.L.y, A.cadera.R.y) - 0.62) / 0.1));
  if (wc <= 0) return r;
  const tipo = sp.equipo && sp.equipo.tipo, L = r.L, R = r.R;
  if (tipo === 'corporal') return r; // las manos van en apoyos fijos (paralelas, banco, suelo): no hay barra que apartar de los muslos
  const agarra = (m) => m.cierre == null || m.cierre >= 0.5;
  if (tipo === 'mancuernas') {
    for (const k of ['L', 'R']) {
      const m = r[k]; if (!agarra(m) || (sp.equipo.manos && !sp.equipo.manos.includes(k))) continue;
      // por encima de la cadera (búlgara abajo) no hay muslo a esa altura: se usa la cadera y el peso se apaga en 8 cm (sin saltos)
      let ax = ejePierna(sp, p, A, M, k, m.grip.y), wy = 1;
      if (!ax) { const h = A.cadera[k], dy = m.grip.y - h.y; if (dy < 0 || dy > 0.08) continue; ax = h.clone(); wy = 1 - dy / 0.08; }
      // peso continuo según cuánto se solapa en x con el muslo (sin saltos): por fuera del muslo la mancuerna cuelga libre
      const media = m.eje ? Math.abs(m.eje.x) * 0.13 : 0; // la cabeza interior de la mancuerna, si el mango va de lado a lado
      // ronda 3: solo su propia pierna, y solo si la mancuerna va por delante del eje (por detrás, p. ej. la pierna atrasada de la
      // búlgara o la zancada, cuelga libre: antes se «teletransportaba» delante del muslo al cruzar su altura)
      const wz = Math.max(0, Math.min(1, (m.grip.z - (ax.z - 0.1)) / 0.14));
      const w = Math.min(wc, wz, wy, Math.max(0, Math.min(1, (M.musloDelante + 0.1 + media - Math.abs(m.grip.x - ax.x)) / 0.1)));
      if (w <= 0) continue;
      const m2 = Object.assign({}, m, { grip: m.grip.clone() });
      pegarAPiernas(sp, p, A, M, { [k]: m2 }, 0.085, 0.015, [k], ax.z + M.musloDelante); // frente desde el eje (continuo)
      m.grip = m.grip.clone().lerp(m2.grip, w); m.polo = m.polo.clone().lerp(m2.polo, w).normalize();
    }
    return r;
  }
  if (!agarra(L) || !agarra(R) || Math.abs(L.grip.y - R.grip.y) > 0.06 || Math.abs(L.grip.z - R.grip.z) > 0.06) return r;
  const y = (L.grip.y + R.grip.y) / 2, z = (L.grip.z + R.grip.z) / 2;
  // ronda 3: peso continuo (antes «toca / no toca»): entra gradualmente cuando la barra se acerca por delante al eje del muslo
  let w = 0;
  for (const k of ['L', 'R']) {
    const ax = ejePierna(sp, p, A, M, k, y); if (!ax) continue;
    const fr = frentePierna(sp, p, A, M, k, y) + 0.0145 + 0.006, cl = (v) => Math.max(0, Math.min(1, v));
    // v247: se apaga en los 5 cm bajo la cadera (por encima no hay muslo: antes la barra saltaba 8 cm al cruzar esa altura)
    w = Math.max(w, Math.min(cl((z - (ax.z - 0.07)) / 0.05), cl((fr + 0.05 - z) / 0.05), cl((A.cadera[k].y - y) / 0.05)));
  }
  w *= wc;
  if (w <= 0) return r;
  const c = { L: Object.assign({}, L, { grip: L.grip.clone() }), R: Object.assign({}, R, { grip: R.grip.clone() }) };
  pegarAPiernas(sp, p, A, M, c);
  if (w >= 1) return c;
  for (const k of ['L', 'R']) { r[k].grip = r[k].grip.clone().lerp(c[k].grip, w); if (c[k].polo && r[k].polo) r[k].polo = r[k].polo.clone().lerp(c[k].polo, w).normalize(); }
  return r;
}

// v248 (regla general, como la de los muslos): de pie, ningún agarre atraviesa la pelvis por delante (vientre bajo, pubis,
// caderas anchas). El frente se mide en todo el ancho del tronco (M.frenteAncho); el agarre se adelanta con peso continuo
// según su altura y su x (por fuera de las caderas cuelga libre).
export function noAtravesarCadera(sp, p, A, M, r) {
  if (!r || !M.frenteAncho || !A.pelvis || !A.qPelvis || sp.libreMuslos) return r;
  const tipo = sp.equipo && sp.equipo.tipo; if (tipo === 'corporal') return r;
  const up = EY.clone().applyQuaternion(A.qPelvis).y; if (up < 0.9) return r;
  const wUp = Math.min(1, (up - 0.9) / 0.05), ancho = Math.abs(A.cadera.L.x - A.pelvis.x) + 0.07;
  // las dos manos en la misma barra (o cuerda / maneral): la barra cruza por delante del centro aunque las manos vayan abiertas
  const barra = tipo !== 'mancuernas' && r.L && r.R && r.L.grip && r.R.grip && Math.abs(r.L.grip.y - r.R.grip.y) < 0.06 && Math.abs(r.L.grip.z - r.R.grip.z) < 0.06;
  for (const k of ['L', 'R']) {
    const m = r[k]; if (!m || !m.grip || (m.cierre != null && m.cierre < 0.5)) continue;
    const dyH = m.grip.y - A.pelvis.y; if (Math.abs(dyH) > 0.16) continue;
    // v252: ventana de bordes suaves (cada altura del perfil entra y sale poco a poco): con el corte seco a ± 2,5 cm el frente
    // bajaba 6 mm de golpe y el codo saltaba (curl con cuerda e inverso en polea)
    const dy = dyH - M.dyPecho, F = M.frenteAncho.filter(([q]) => Math.abs(q - dy) <= 0.06); if (!F.length) continue;
    const fr = A.pelvis.z + Math.max(...F.map(([q, f]) => f - Math.max(0, Math.abs(q - dy) - 0.02) * 1.2)) + M.dzPecho + 0.035;
    const wx = barra ? 1 : Math.max(0, Math.min(1, (ancho - Math.abs(m.grip.x - A.pelvis.x)) / 0.05));
    const wy = Math.max(0, Math.min(1, (0.16 - Math.abs(dyH)) / 0.05));
    const wz = Math.max(0, Math.min(1, (m.grip.z - (A.pelvis.z - 0.02)) / 0.06));   // solo lo que va por delante
    const w = wUp * wx * wy * wz; if (w <= 0 || m.grip.z >= fr) continue;
    m.grip = m.grip.clone(); m.grip.z += (fr - m.grip.z) * w;
  }
  return r;
}
// v208: desplaza el agarre (barra o mancuernas colgando) para que nunca atraviese las piernas: se desliza por delante de
// muslos y tibias. Mantiene los brazos dentro de su alcance (si hace falta, la barra sube un poco).
export function pegarAPiernas(sp, p, A, M, r, rad = 0.0145, holgura = 0.006, piernas = ['L', 'R'], frenteFijo = null) {
  const ks = ['L', 'R'].filter((k) => r[k]), g = ks.map((k) => r[k].grip.clone());
  let y = g.reduce((s, v) => s + v.y, 0) / g.length, z0 = g.reduce((s, v) => s + v.z, 0) / g.length, z = z0;
  // v252: con el brazo en su límite, subir la barra la acerca y acercarla la baja: en 4 vueltas sin freno iba y venía 4 cm de un
  // cuadro a otro (sumo con brazos cortos). Desde la 3.ª se avanza a medias y se termina al estabilizarse
  for (let it = 0; it < 16; it++) {
    const yA = y, fr = frenteFijo != null ? frenteFijo : Math.max(...piernas.map((q) => frentePierna(sp, p, A, M, q, y)));
    z = Math.max(z0, fr + rad + holgura);
    let yMin = -Infinity;
    for (const [i, k] of ks.entries()) { const S = A.hombro[k], R = M.alc(174), dx = g[i].x - S.x, dz = z - S.z; yMin = Math.max(yMin, S.y - Math.sqrt(Math.max(0, R * R - dx * dx - dz * dz))); }
    y = Math.max(g.reduce((s, v) => s + v.y, 0) / g.length, yMin);
    if (Math.abs(y - yA) < 2e-4) break;
    if (it > 1) y = (y + yA) / 2;
  }
  const dy = y - g.reduce((s, v) => s + v.y, 0) / g.length, dz = z - z0;
  for (const [i, k] of ks.entries()) {
    const m = r[k]; m.grip = m.grip.clone().add(V(0, dy, dz));
    // brazo casi recto: el polo que sale de la cinemática directa es ruido → los codos miran atrás y algo afuera (sin volteos)
    const fijo = enPecho(A, V((k === 'L' ? 1 : -1) * 0.35, -0.2, -1)).normalize();
    if (!m.codoP) { m.polo = fijo; continue; }
    const h = A.hombro[k], u = m.muneca.clone().sub(h).normalize(), e = m.codoP.clone().sub(h), perp = e.addScaledVector(u, -e.dot(u)), L = perp.length();
    const f = Math.min(1, L / 0.05); // mezcla continua: recto → polo fijo; doblado → el codo real de la cinemática directa
    m.polo = fijo.multiplyScalar(1 - f).add(L > 1e-6 ? perp.normalize().multiplyScalar(f) : V(0, 0, 0)).normalize();
  }
  return r;
}
// pierna en el plano sagital: tobillo en z, tibia inclinada «a»° hacia delante, muslo «b»° respecto de la vertical
// (b = 90: muslo horizontal) → articulación de la cadera { y, z } y la rodilla
export function cadera2D(M, zTob, a, b, yPie = 0.085) {
  const yT = yPie + M.tobillo - 0.085;
  const kz = zTob + M.tibia * Math.sin(a * RAD), ky = yT + M.tibia * Math.cos(a * RAD);
  return { y: ky + M.muslo * Math.cos(b * RAD), z: kz - M.muslo * Math.sin(b * RAD), rod: V(0, ky, kz) };
}
// pelvis (hueso Hips) para que la articulación de la cadera quede en (y, z) con el tronco inclinado «pitch»
export function pelvisDe(M, y, z, pitch = 0) {
  const off = V(0, M.cadera.y, M.cadera.z).applyQuaternion(qEje(EX, pitch));
  return V(0, y - off.y, z - off.z);
}
// cadera sobre un tobillo con la rodilla a «rod»° (180 = recta), la cadera «dz» por delante (− atrás) y «dx» hacia dentro
export function caderaRod(M, zTob, rod, dz, dx = 0, yPie = 0.085) {
  const d2 = M.muslo ** 2 + M.tibia ** 2 - 2 * M.muslo * M.tibia * Math.cos(rod * RAD);
  return { y: yPie + M.tobillo - 0.085 + Math.sqrt(Math.max(1e-4, d2 - dz * dz - dx * dx)), z: zTob + dz };
}
export const largoTronco = (M) => Math.hypot(M.hombro.y, M.hombro.z);
// de pie: altura de la pelvis con las rodillas casi rectas (flex = grados de flexión de rodilla)
export function dePie(M, pitch = 0, flex = 4, zTob = 0) { const c = cadera2D(M, zTob, flex / 2, flex / 2); return pelvisDe(M, c.y, c.z, pitch); }
// pies apoyados a «sep» del centro, en z, con las puntas abiertas «abre»°
export function pies(sep = 0.12, z = 0, abre = 8, polo = null) {
  return {
    pie: { L: pie(sep, z, dirAng(abre, -8)), R: pie(-sep, z, dirAng(-abre, -8)) },
    rodilla: { L: polo ? polo.clone() : dirAng(abre + 4, 0), R: polo ? mir(polo) : dirAng(-abre - 4, 0) }
  };
}
// inclinación del tronco para que un punto a «alto» metros sobre la cadera quede encima de zObj (equilibrio sobre el pie)
export function pitchEquilibrio(zCadera, zObj, alto) { const s = (zObj - zCadera) / alto; return Math.asin(Math.max(-0.95, Math.min(0.95, s))) / RAD; }
// mano colgando con mancuerna (brazo casi recto junto al cuerpo)
// v248: abreBrazos (medidas del GLB) separa los brazos colgando con caderas anchas
export const colgando = (sp, A, k, palma, o = {}) => { const s = k === 'L' ? 1 : -1; const d = enPecho(A, V(s * ((o.abre || 0.08) + ((A.M && A.M.abreBrazos) || 0)), -1, o.adelante || 0)); return brazoFK(sp, A, k, d, d, palma || enPecho(A, V(-s, 0, 0)), o); };

// los dos brazos por cinemática directa con vectores en el marco del pecho dados para el lado IZQUIERDO (el derecho en espejo)
export function brazosP(sp, A, dB, dA, palma, o = {}) {
  const r = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const f = (v) => enPecho(A, V(s * v.x, v.y, v.z));
    r[k] = brazoFK(sp, A, k, f(dB), f(dA), f(palma), Object.assign({}, o, o.dedos ? { dedos: f(o.dedos) } : {}));
  }
  return r;
}
// la barra que sube o baja pegada al cuerpo (remo al mentón…) pasa siempre por delante de la superficie medida del tronco:
// si el centro de las manos queda a menos de «radio + margen» de la piel, las dos manos se adelantan lo que falte
export function fueraDelTronco(A, M, r, radio = 0.0145, margen = 0.008) {
  const c = centro(r), w = c.clone().sub(A.pecho), dy = w.dot(A.uPecho);
  let fz = 0; for (let j = -8; j <= 8; j++) fz = Math.max(fz, M.frenteZ(dy + j * 0.005)); // lo que más sobresale en ±4 cm (el perfil se mide por cm, con ruido)
  const falta = fz + radio + margen - w.dot(A.nPecho);
  if (falta > 0) for (const k of ['L', 'R']) if (r[k]) r[k].grip.addScaledVector(A.nPecho, falta);
  return r;
}
// manos sin equipo: «cintura», «pecho» (cruzadas), «delante» (brazos al frente), «lados» (colgando), «nuca»
export function manosLibres(sp, A, estilo = 'lados') {
  const E = {
    lados: [V(0.12, -1, 0), V(0.05, -1, 0.1), V(-1, 0, 0.2), 0.35],
    cintura: [V(0.6, -0.6, -0.35), V(-0.3, -0.5, 0.5), V(-1, 0, 0), 0.3],
    pecho: [V(0.25, -0.6, 0.55), V(-0.9, 0.35, 0.15), V(0, 0, -1), 0.45],
    delante: [V(0.1, 0, 1), V(0.05, 0, 1), V(-0.2, -1, 0), 0.25],
    nuca: [V(0.8, 0.55, 0.05), V(-0.5, 0.3, -0.8), V(0, -0.2, -1), 0.4]
  }[estilo];
  return brazosP(sp, A, E[0], E[1], E[2], { cierre: E[3] });
}
// pie con el tobillo exacto (la articulación) y orientación libre: dir = hacia la punta, arriba = empeine
export const pieA = (tob, dir, arriba = V(0, 1, 0)) => ({ tobillo: tob.clone(), dir: dir.clone().normalize(), arriba: arriba.clone().normalize(), alto: 0.085 });
// pie apoyado en una superficie inclinada: «suela» = punto bajo el tobillo, «normal» = hacia fuera de la superficie
// v255: pie de puntillas: la bola del pie en el suelo (altura «y0»), los dedos planos y el talón levantado «ang»° (90 = pie vertical)
export const altoPuntillas = (M, ang, y0 = 0) => y0 + M.bola + M.pieZ * Math.sin(ang * RAD) + (M.tobillo - M.bola) * Math.cos(ang * RAD);
export const enPuntillas = (M, x, z, ang, y0 = 0) => Object.assign(pieA(V(x, altoPuntillas(M, ang, y0), z), V(0, -Math.sin(ang * RAD), Math.cos(ang * RAD)), V(0, Math.cos(ang * RAD), Math.sin(ang * RAD))), { punta: V(0, 0, 1), puntaArriba: V(0, 1, 0) });
// tobillo (z) con la bola del pie quieta en «zBola»: al subir el talón el tobillo avanza
export const zPuntillas = (M, zBola, ang) => zBola - M.pieZ * Math.cos(ang * RAD) + (M.tobillo - M.bola) * Math.sin(ang * RAD);
// v255: brazo casi estirado con la palma plana en el suelo (altura «y»), hacia «dir» desde el hombro
export function manoEnSuelo(A, M, k, dir, y, estira = 0.97) {
  const sh = A.hombro[k], R = estira * (M.brazo + M.antebrazo), h = sh.y - y - M.apoyo, d = Math.sqrt(Math.max(0.01, R * R - h * h)) + M.mano, u = n(dir.x, 0, dir.z);
  return mano(V(sh.x + u.x * d, y, sh.z + u.z * d), u, V(0, -1, 0), V(k === 'L' ? 1 : -1, 0.6, 0), -1);
}
// v255: en una barra las manos no resbalan: la separación queda fija durante toda la repetición (iba cambiando hasta 18 cm).
// f = en qué punto entre la separación de abajo (0) y la de arriba (1) se fija; el brazo nunca se estira más de 174°
export function anchoFijo(sp, f = 0.5) {
  const m0 = sp.manos;
  sp.manos = function (p, A, M) {
    if (this._anM !== this.M) { this._anM = this.M; const x = [0, 1].map((q) => { const r = m0.call(this, q, anclasEn(this, q), this.M); return Math.abs(r.L.grip.x - r.R.grip.x) / 2; }); this._an = lerp(x[0], x[1], f); }
    const r = m0.call(this, p, A, M), R = this.M.alc(174);
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const h = A.hombro[k], c = r[k].grip; c.x = s * this._an;
      const dx = c.x - h.x, yz = Math.hypot(c.y - h.y, c.z - h.z), tope = Math.sqrt(Math.max(0.01, R * R - dx * dx));
      if (yz > tope) { c.y = h.y + (c.y - h.y) * tope / yz; c.z = h.z + (c.z - h.z) * tope / yz; }
    }
    return r;
  };
  return sp;
}
// v255: tubo de acero del grueso de un puño entre dos puntos
export function tubo(mats, a, b, r = 0.0145) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 16), mats.acero); m.position.copy(a).lerp(b, 0.5); m.scale.y = a.distanceTo(b);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return m;
}
// v255: asas a los lados del asiento, justo donde se cierran los puños (antes quedaban 9–17 cm más abajo o no existían)
export function asasAsiento(mats, sp, A0, M, asiento, dentro = 0.18) {
  const g = new THREE.Group(), ag = sp.manos(0, A0, M);
  for (const k of ['L', 'R']) {
    const c = ag[k].grip, e = ag[k].eje.clone(); if (e.z < 0) e.negate();
    const a = c.clone().addScaledVector(e, -0.075), b = c.clone().addScaledVector(e, 0.085), y = asiento - 0.05;
    g.add(tubo(mats, a, b)); g.add(tubo(mats, b, V(b.x, y, b.z), 0.0125)); g.add(tubo(mats, V(b.x, y, b.z), V(Math.sign(b.x) * dentro, y, b.z), 0.0125));
  }
  return apoyo(g);
}
export const pieSobre = (M, suela, normal, dir) => pieA(suela.clone().addScaledVector(normal, M.tobillo), dir, normal);
// interpola claves [{p, ...valores numéricos o Vector3}] en p
export function claves(p, L) {
  let i = 0; while (i < L.length - 2 && p > L[i + 1].p) i++;
  const a = L[i], b = L[i + 1], t = suave(Math.max(0, Math.min(1, (p - a.p) / (b.p - a.p || 1))));
  const r = {};
  for (const k in a) { if (k === 'p') continue; const x = a[k], y = b[k] != null ? b[k] : x; r[k] = x && x.isVector3 ? x.clone().lerp(y, t) : typeof x === 'number' ? lerp(x, y, t) : (t < 0.5 ? x : y); }
  return r;
}
// recorrido s ≥ 0 a lo largo de «u» desde P para que |P + s·u − Q| = d
export function recorrido(P, u, Q, d) {
  const w = P.clone().sub(Q), b = w.dot(u), c = w.lengthSq() - d * d, D = b * b - c;
  if (D < 0) return Math.max(0, -b);
  const s1 = -b - Math.sqrt(D), s2 = -b + Math.sqrt(D);
  return s1 >= 0 ? s1 : Math.max(0, s2); // el primer cruce hacia delante
}
export const distRod = (M, rod) => Math.sqrt(M.muslo ** 2 + M.tibia ** 2 - 2 * M.muslo * M.tibia * Math.cos(rod * RAD));

/* ---------- muebles y máquinas genéricos ---------- */
// Smith cuya guía pasa por la barra en p = 0 y p = 1 (la barra corre recta por ella): devuelve { props, barra(p) }
export function smithGuia(b0, b1) {
  const incl = Math.atan2(b1.z - b0.z, b1.y - b0.y), z0 = b0.z - Math.tan(incl) * b0.y;
  return { incl, z0, en: (y) => z0 + Math.tan(incl) * y };
}
// marca una pieza que toca el cuerpo a propósito: «apoyo» (almohadillas: la revisión tolera 1,8 cm) o «contacto»
// (tobilleras, cuerdas entre las piernas: la revisión no la mira)
export const apoyo = (o) => { o.userData.apoyo = true; return o; };
export const contacto = (o) => { o.userData.contacto = true; return o; };
// respaldo plano apoyado en la espalda medida (toca la parte que más sobresale), desde encima del asiento hasta los hombros
export function respaldo(mats, A0, M, o = {}) {
  const g = apoyo(caja(mats, 'tapiz', o.ancho || 0.42, 1, 0.07, 0, 0, 0, 0.025));
  colocarRespaldo(g, A0, M, o);
  return g;
}
export function colocarRespaldo(g, A, M, o = {}) {
  const b = o.desde != null ? o.desde : -M.dyPecho + 0.06, t = o.hasta != null ? o.hasta : 0.2;
  let maxE = 0; for (const [y, z] of M.espalda) if (y > b && y < t) maxE = Math.max(maxE, z);
  g.scale.y = t - b + (o.extra || 0);
  g.position.copy(A.pecho.clone().addScaledVector(A.uPecho, (b + t) / 2 + (o.extra || 0) / 2).addScaledVector(A.nPecho, -(maxE + 0.035 + (o.hueco != null ? o.hueco : 0.006))));
  g.quaternion.copy(A.qPecho);
}
// pecho apoyado (remo en máquina, curl araña): almohadilla delante del pecho
export function pechera(mats, A0, M, o = {}) {
  const dy = o.dy != null ? o.dy : -0.02;
  const g = apoyo(caja(mats, 'tapiz', o.ancho || 0.36, o.largo || 0.42, 0.07, 0, 0, 0, 0.025));
  // v248: el acolchado es plano: se apoya en lo que más sale en todo su largo y ancho (pecho de mujer fuera de la línea media)
  const L = o.largo || 0.42, F = (M.frenteAncho || []).filter(([y]) => Math.abs(y - dy) <= L / 2);
  const extra = F.length ? Math.max(0, Math.max(...F.map(([, z]) => z)) - M.frenteZ(dy)) : 0;
  g.position.copy(A0.frente(dy, 0.035 + 0.008 + extra)); g.quaternion.copy(A0.qPecho);
  return g;
}
// cuerpo boca abajo sobre un banco: pecho y cadera apoyados (inclinación que deja los dos tocando)
export function bocaAbajo(M, banco, z = 0) {
  // v248: lo que más sobresale por delante en todo el ancho (muslos y vientre abajo, pecho arriba), no solo la línea media
  const mx = (a, b, f) => { const L = (M.frenteAncho || []).filter(([dy]) => dy >= a && dy <= b); return L.length ? Math.max(f, ...L.map(([, z]) => z)) : f; };
  const fH = mx(-M.dyPecho - 0.14, -M.dyPecho + 0.06, M.frenteZ(-M.dyPecho)) + M.dzPecho, fP = mx(-0.1, 0.06, M.frenteZ(-0.02));
  let mejor = 90, err = 9;
  for (let t = 75; t <= 105; t += 0.25) {
    const r = t * RAD, yP = banco + fH * Math.sin(r);
    const yC = yP + M.dyPecho * Math.cos(r) - M.dzPecho * Math.sin(r) - fP * Math.sin(r);
    if (Math.abs(yC - banco) < err) { err = Math.abs(yC - banco); mejor = t; }
  }
  return { pelvis: V(0, banco + fH * Math.sin(mejor * RAD) + 0.006, z), pitch: mejor };
}
// banco con respaldo inclinado: asiento horizontal y respaldo a «ang» grados (0 = plano, + inclinado, - declinado)
export function bancoInclinado(mats, ang, alto = 0.44, zAsiento = 0.15) {
  const g = new THREE.Group();
  const asiento = caja(mats, 'tapiz', 0.3, 0.07, 0.34, 0, alto - 0.035, zAsiento, 0.025); g.add(asiento);
  const resp = new THREE.Group(); resp.position.set(0, alto, zAsiento - 0.17); resp.rotation.x = ang * RAD;
  const pad = caja(mats, 'tapiz', 0.3, 0.07, 0.95, 0, -0.035, -0.475, 0.025); resp.add(pad);
  g.add(resp);
  g.add(caja(mats, 'marco', 0.08, alto - 0.07, 0.08, 0, (alto - 0.07) / 2, zAsiento - 0.15));
  g.add(caja(mats, 'marco', 0.42, 0.04, 0.08, 0, 0.02, zAsiento - 0.15));
  const h = Math.max(0.08, alto + Math.sin(ang * RAD) * 0.75 - 0.08);
  g.add(caja(mats, 'marco', 0.07, h, 0.07, 0, h / 2, zAsiento - 0.17 - Math.cos(ang * RAD) * 0.75));
  g.add(caja(mats, 'marco', 0.42, 0.04, 0.08, 0, 0.02, zAsiento - 0.17 - Math.cos(ang * RAD) * 0.75));
  return g;
}
// Smith: dos guías verticales con la barra entre ellas (la barra solo sube y baja)
export function smith(mats, z = 0, alto = 2.1, incl = 0) {
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    g.add(caja(mats, 'marco', 0.07, alto, 0.07, s * 0.72, alto / 2, z - 0.1));
    const gu = caja(mats, 'acero', 0.03, alto - 0.1, 0.03, s * 0.62, alto / 2, z + Math.tan(incl) * alto / 2); gu.rotation.x = incl; g.add(gu);
    g.add(caja(mats, 'marco', 0.1, 0.04, 0.5, s * 0.67, 0.02, z));
  }
  g.add(caja(mats, 'marco', 1.5, 0.07, 0.07, 0, alto, z - 0.1));
  // v260: guías cromadas con sus soportes, clavijas de seguridad en los postes, topes y cartela con el logo
  const pz = [], zg = (y) => z + Math.tan(incl) * y;
  for (const s of [1, -1]) {
    for (const y of [0.1, alto - 0.07]) pz.push([geoCaja(0.05, 0.05, Math.abs(zg(y) - z + 0.1) + 0.05, 0.006, 1).translate(s * 0.63, y, (zg(y) + z - 0.1) / 2), mats.marco], [geoCaja(0.12, 0.05, 0.05, 0.006, 1).translate(s * 0.67, y, z - 0.1), mats.marco]);
    for (let y = 0.35; y < alto - 0.25; y += 0.15) pz.push([torno([[0, 0], [0.0095, 0], [0.0095, 0.045], [0.0125, 0.046], [0.0125, 0.052], [0, 0.053]], 14, true).rotateX(Math.PI / 2).translate(s * 0.72, y, z - 0.066), mats.acero]);
    pz.push([torno([[0.016, 0], [0.032, 0.002], [0.034, 0.012], [0.034, 0.045], [0.028, 0.055], [0.016, 0.056]], 20, true).translate(s * 0.62, 0.125, zg(0.15)), mats.goma]);
  }
  pz.push([geoCaja(0.36, 0.1, 0.012, 0.005, 1).translate(0, alto, z - 0.058), mats.marco]);
  g.add(fundir(pz)); const L = letrero(mats, 0.27); L.position.set(0, alto + 0.002, z - 0.0505); g.add(L);
  g.userData.smith = { incl };
  return g;
}
// barra fija para dominadas / colgarse
export function barraFija(mats, y, z = 0, ancho = 1.3) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, ancho, 16), mats.acero); b.rotation.z = Math.PI / 2; b.position.set(0, y, z); g.add(b);
  for (const s of [1, -1]) { g.add(caja(mats, 'marco', 0.07, y + 0.1, 0.07, s * (ancho / 2 + 0.04), (y + 0.1) / 2, z)); g.add(caja(mats, 'marco', 0.1, 0.04, 0.9, s * (ancho / 2 + 0.04), 0.02, z)); }
  return g;
}
// paralelas para fondos
export function paralelas(mats, y, sep = 0.27, z = 0) {
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 16), mats.acero); b.rotation.x = Math.PI / 2; b.position.set(s * sep, y, z); g.add(b);
    for (const zz of [-0.26, 0.26]) g.add(caja(mats, 'marco', 0.05, y, 0.05, s * sep, y / 2, z + zz));
  }
  return g;
}
// caja / step
export const cajon = (mats, alto, x = 0, z = 0, ancho = 0.5, fondo = 0.4) => caja(mats, 'tapiz', ancho, alto, fondo, x, alto / 2, z, 0.02);
// esterilla
export const esterilla = (mats, z = 0, largo = 1.8) => caja(mats, 'tapiz', 0.6, 0.012, largo, 0, 0.006, z, 0.004);
// columna de polea con su pila: devuelve { grupo, pila (posición de la pila), polea (punto de salida del cable) }
export function columnaPolea(mats, zPila, yPolea, xPila = 0) {
  const g = new THREE.Group();
  for (const s of [1, -1]) g.add(caja(mats, 'marco', 0.07, 2.4, 0.07, xPila + s * 0.2, 1.2, zPila + 0.1));
  g.add(caja(mats, 'marco', 0.47, 0.07, 0.07, xPila, 2.36, zPila + 0.1));
  g.add(caja(mats, 'marco', 0.5, 0.04, 0.4, xPila, 0.02, zPila));
  const pl = polea(mats); pl.position.set(xPila, 2.18, zPila); pl.rotation.y = Math.PI / 2; g.add(pl);
  // v260: cabecera con el logo por las dos caras, refuerzos y tope de la pila
  g.add(fundir([[geoCaja(0.33, 0.13, 0.012, 0.005, 1).translate(xPila, 2.15, zPila + 0.128), mats.marco], [geoCaja(0.47, 0.05, 0.05, 0.008, 1).translate(xPila, 0.075, zPila + 0.1), mats.marco], [geoCaja(0.33, 0.006, 0.013, 0.002, 1).translate(xPila, 2.083, zPila + 0.1285), mats.acento]]));
  const L = letrero(mats, 0.27); L.position.set(xPila, 2.152, zPila + 0.1355); g.add(L);
  return g;
}
// palanca de máquina: un brazo que gira alrededor de «pivote» (eje x) y apunta al punto que devuelve punto(p, A, ag)
export function palanca(mats, pivote, punto, o = {}) {
  const g = new THREE.Group(); g.position.copy(pivote);
  const largo = o.largo || 0.5;
  const brazo = caja(mats, 'marco', 0.05, 0.05, largo, o.x || 0, 0, largo / 2); g.add(brazo);
  if (o.rodillo !== false) { const r = new THREE.Mesh(new THREE.CylinderGeometry(o.r || 0.05, o.r || 0.05, o.ancho || 0.3, 20), mats.tapiz); r.rotation.z = Math.PI / 2; r.position.set(0, 0, largo); g.add(r); }
  const eje = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 16), mats.acero); eje.rotation.z = Math.PI / 2; eje.position.x = o.x || 0; g.add(eje);
  g.add(fundir([[torno([[0, -0.056], [0.03, -0.056], [0.048, -0.046], [0.048, 0.046], [0.03, 0.056], [0, 0.056]], 28).translate(o.x || 0, 0, 0), mats.marco], ...[1, -1].map((s) => [torno([[0, -0.003], [0.02, -0.003], [0.022, 0], [0.02, 0.003], [0, 0.003]], 20).translate((o.x || 0) + s * 0.058, 0, 0), mats.acero])]));
  return { obj: g, upd: (p, A, ag) => { const q = punto(p, A, ag); const d = q.clone().sub(pivote); g.rotation.x = Math.atan2(-d.y, d.z); const s = d.length() / largo; brazo.scale.z = s; brazo.position.z = largo * s / 2; if (g.children[1] && o.rodillo !== false) g.children[1].position.z = largo * s; } };
}
// vistas de cámara por defecto según la postura
export const VISTAS = {
  pie: { lado: { az: 90, el: 10 }, frente: { az: 25, el: 12 }, atras: { az: 200, el: 18 }, arriba: { az: 60, el: 55 } },
  tumbado: { lado: { az: 90, el: 18 }, frente: { az: 20, el: 25 }, atras: { az: 200, el: 30 }, arriba: { az: 90, el: 72 } },
  sentado: { lado: { az: 90, el: 10 }, frente: { az: 30, el: 14 }, atras: { az: 190, el: 18 }, arriba: { az: 115, el: 60 } }
};
export const TEMPO = { normal: { con: 1, arriba: 0.3, exc: 1.8, abajo: 0.3 }, lento: { con: 1.2, arriba: 0.5, exc: 2, abajo: 0.4 }, aislado: { con: 1, arriba: 0.5, exc: 1.6, abajo: 0.3 }, explosivo: { con: 0.6, arriba: 0.2, exc: 1.2, abajo: 0.3 } };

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
  cuerpo(p, M) { const t = tumbado(M, 0.44); return { pelvis: t.pelvis, pitch: t.pitch, giro: M.giroHombros, curva: -3 - 2 * p, cabeza: 4, esc: { L: [0, -0.012 * p], R: [0, -0.012 * p] } }; },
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
    g.add(rack(mats, -0.62)); // ganchos a la altura de siempre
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
    // v255: la mano libre se apoya de verdad en el banco (quedaba 15 cm en el aire): el tronco baja lo justo para que el brazo llegue
    if (this._pM !== M) {
      this._pM = M; this._pitch = 104;
      const yMax = this.banco + M.apoyo + 0.985 * (M.brazo + M.antebrazo) - 0.02; // −2 cm: la curva de la espalda sube el hombro
      for (let g = 80; g < 104; g += 0.5) if (y + M.hombro.y * Math.cos(g * RAD) - M.hombro.z * Math.sin(g * RAD) <= yMax) { this._pitch = g; break; }
    }
    return { pelvis: V(0, y, 0.32), pitch: this._pitch, yaw: 180, curva: -5, cabeza: 2, giro: -4 * p,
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
      L: mano(V(lerp(A.cadera.L.x, shL.x, 0.55), this.banco + 0.001, shL.z - 0.09), n(0, 0, -1), V(0, -1, 0), n(-0.6, 0.3, 1), -1)
    };
  },
  banco: 0.48,
  piernas(p, A, M) {
    const hL = A.cadera.L;
    return {
      // rodilla izquierda sobre el banco (bajo la cadera) y espinilla apoyada hacia atrás; pie derecho en el suelo
      // v255: el pie cuelga con el empeine hacia el banco (llevaba el empeine hacia arriba y el tobillo se retorcía)
      pie: { L: pieA(V(hL.x + 0.02, this.banco + M.tibiaDelante + 0.02, hL.z + M.tibia * 0.97), n(0, -1, 0.8), n(0, -0.8, -1)), R: pie(0.38, A.cadera.R.z + 0.3, n(0.25, 0, -1)) },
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
    return V(0, A0.hombroM.y + (this.alza ? this.alza(0) : 0) + Math.sqrt(Math.max(0.01, (M.alcance * 0.97) ** 2 - lat * lat - 0.0025)), A0.hombroM.z + 0.05);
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
    return [{ obj: g, upd: (p, A) => { g.position.copy(this.barra(p, A, M).pos); }, anilla: () => g.position.clone().add(V(0, 0.046, 0)) }];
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
    g.add(columnaPolea(mats, this.pila.z, 2.22), soportePolea(mats, this.polea1(M), this.pila.z));
    return g;
  },
  pies: [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]],
  sombrasFijas: [[0, 0, -0.02, 0.3, 0.3, 0.55], [0, 0, 1.02, 0.32, 0.18, 0.5]],
  vistas: { lado: { az: 90, el: 8 }, frente: { az: 32, el: 12 }, atras: { az: 180, el: 16 }, arriba: { az: 115, el: 62 } },
  rom: [{ art: 'codo', lado: 'L', p0: [150, 180], p1: [50, 100] }, { art: 'barraCabeza', min: 0.02 }]
};
// puntos del cuerpo en p = 0 sin depender del orden de las llamadas (se recalcula con el rig guardado en la spec)
function definirA0(spec, M) { return spec._rig ? anclas(spec._rig, tronco(spec.cuerpo(0, M), M)) : null; }
// puntos del cuerpo en otra fase (memorizado por spec): p. ej. la barra del Smith sigue la vertical de la fase 1
export function anclasEn(spec, p) {
  const c = spec.__ac || (spec.__ac = new Map());
  if (!c.has(p)) c.set(p, anclas(spec._rig, tronco(spec.cuerpo(p, spec.M), spec.M)));
  return c.get(p);
}

/* ---------- v247 · movimiento natural: el tronco ya no es un bloque rígido ----------
   Capa común a todos los ejercicios (la usan la pose y las anclas, así barra, banco y manos siguen coincidiendo):
   · respiración: exhala al subir el peso (p → 1) e inhala al bajarlo: el pecho se abre y los hombros suben un poco;
   · de pie, el tronco acompaña el esfuerzo (se echa un poco atrás al contraer, como al equilibrar el peso);
   · la cabeza compensa parte de la inclinación del tronco (la mirada se queda al frente, no clavada al pecho).
   Se apaga sola tumbado o boca abajo; una spec con «quieto: true» la evita. */
const c01 = (x) => Math.min(1, Math.max(0, x)), sv = (x) => { x = c01(x); return x * x * (3 - 2 * x); };
export function vivo(o, p, sp) {
  if (!o || !o.pelvis || (sp && sp.quieto)) return o;
  const r = Object.assign({}, o), pit = o.pitch || 0;
  const vertical = 1 - sv((Math.abs(pit) - 45) / 30);       // 1 de pie o sentado, 0 tumbado
  const dePie = sv((o.pelvis.y - 0.6) / 0.2) * (1 - sv((Math.abs(pit) - 2) / 4)); // de pie y erguido (no en bisagra: peso muerto, remo…)
  const ciclo = sp && sp.tempo && sp.tempo.ciclo;
  const b = ciclo ? 0.5 + 0.5 * Math.cos(2 * Math.PI * p * ciclo) : 1 - p; // aire en los pulmones (periódico en los ciclos)
  const e = ciclo ? 0.5 - 0.5 * Math.cos(2 * Math.PI * p * ciclo) : p;     // esfuerzo
  // de pie, el pecho se echa un poco atrás al contraer: lo hace la columna (la pelvis no gira y no empuja la barra)
  r.curva = (o.curva || 0) - 1.6 * b * vertical - 3 * e * dePie * vertical;
  const esc = o.esc || {};
  r.esc = { L: [(esc.L ? esc.L[0] : 0) + 0.0025 * b * vertical, esc.L ? esc.L[1] : 0], R: [(esc.R ? esc.R[0] : 0) + 0.0025 * b * vertical, esc.R ? esc.R[1] : 0] };
  // de pie, al hacer fuerza las rodillas ceden un poco (la cadera no se adelanta: la barra o las mancuernas rozarían los muslos)
  r.pelvis = o.pelvis.clone(); r.pelvis.y -= 0.004 * e * dePie * vertical;
  r.cabeza = (o.cabeza || 0) - 0.35 * Math.min(Math.max(pit - 15, 0), 45) * vertical; // solo en bisagra (> 15°): con poca inclinación se mira abajo
  return r;
}

/* ---------- registro de clips del avatar: se construyen al pedirlos (no al cargar) ---------- */
export function crearDefs(rig) {
  const out = {};
  for (const [k, s] of Object.entries(SPECS)) {
    let d = null;
    Object.defineProperty(out, k, { enumerable: true, get() { if (!d) { const sp = Object.assign(Object.create(s), { _rig: rig, M: rig.M }); if (s.manos) sp.manos = function (p, A, M) { return noAtravesarCadera(this, p, A, M || this.M, noAtravesarMuslos(this, p, A, M || this.M, s.manos.call(this, p, A, M))); }; if (s.cuerpo) sp.cuerpo = function (p, M) { return vivo(s.cuerpo.call(this, p, M), p, this); }; d = definir(rig, sp); } return d; } });
  }
  return out;
}
// v248: mancuernas colgando junto a la cadera y los muslos: la mano se aparta lo que pida el ancho medido del cuerpo
// (M.ladoX, por cm de altura) en la franja que ocupa el disco (±R en vertical) más «medial» (lo que el disco o el mango
// sobresalen hacia dentro desde el centro del puño) → el empuje en vivo, que medía por tramos y daba saltos, ya no actúa
export function manosFueraMuslos(A, M, r, R = 0.08, medial = 0.03, desde = 0.06) {
  if (!r || !M || !M.ladoX || !A.pelvis) return r;
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const m = r[k]; if (!m || !m.grip) continue;
    const dy = m.grip.y - A.pelvis.y; let need = 0;
    for (let j = -R; j <= R + 1e-6; j += 0.01) need = Math.max(need, M.ladoX(dy + j));
    need += medial;
    // se apaga de forma suave al subir la mano (el perfil solo cubre cadera y muslos: sin esto la mano saltaba al salir de él)
    const u = Math.min(1, Math.max(0, (dy - desde) / 0.14)), w = 1 - u * u * (3 - 2 * u);
    const dx = s * (m.grip.x - A.pelvis.x), falta = Math.max(0, need - dx) * w;
    if (falta > 0) r[k] = Object.assign({}, m, { grip: m.grip.clone().add(V(s * falta, 0, 0)) });
  }
  return r;
}
