// LODE · familias de ESPALDA y TRAPECIO (v207): dominadas, jalones, remos (barra, Smith, mancuernas, polea, máquina,
// invertido), peso muerto, hiperextensiones y encogimientos. p = 0 estirado … 1 contraído.
import * as THREE from 'three';
import {
  SPECS, V, n, lerp, suave, mano, pie, pieA, mir, enPecho, brazosP, centro, sentado, anclasEn, colgando,
  banco, caja, smith, smithGuia, barraFija, esterilla, palanca, polea, columnaPolea, barraJalon, VISTAS, TEMPO,
  apoyo, respaldo, pechera, dePie, pelvisDe, caderaRod, manosLibres, largoTronco, pegarAPiernas, brazoHacia, caminoRemo, sinBloquear, ombligo, anchoFijo
} from '../biblioteca.js';
import { soportePolea, mangos, maneralD, barraCorta, cuerda, triangulo, brazoMaquina, yugo, aColumna, viga } from '../agarres.js';
const RAD = Math.PI / 180;
const qX = (g) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), g * RAD);
const PIES = [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]];
const codosROM = (a = [150, 180], b = [45, 110], k = ['L', 'R']) => k.map((l) => ({ art: 'codo', lado: l, p0: a, p1: b }));
// ángulo de reposo del tronco (cadera → hombro) respecto de la vertical, hacia delante
const fi = (M) => Math.atan2(M.hombro.z - M.cadera.z, M.hombro.y - M.cadera.y) / RAD;

function conPila(sp, xPila, zPila, polea1) {
  sp.equipo = { tipo: 'pila' }; sp.pila = V(xPila, 0, zPila); sp._polea1 = polea1;
  sp.cables = sp.cables || function (p, A, M) { return [[this.puntoCable(p, A, M), this._polea1.clone(), V(xPila, 2.23, zPila), null]]; };
  sp.subida = function (p, A, M) { return Math.abs(this.puntoCable(p, A, M).distanceTo(this._polea1) - this.puntoCable(0, anclasEn(this, 0), M).distanceTo(this._polea1)) * (this.ratio || 1); };
  const props = sp.props;
  sp.props = function (mats, A0, M) { const g = props ? props.call(this, mats, A0, M) : new THREE.Group(); g.add(columnaPolea(mats, zPila, 2.2, xPila), soportePolea(mats, this._polea1, zPila, xPila)); return g; };
  return sp;
}
/* =====================================================================
   DOMINADAS: colgado de la barra fija, sube hasta pasar la barbilla
   ===================================================================== */
function dominadas(o = {}) {
  const yB = 2.25;
  const sp = {
    equipo: { tipo: 'corporal' }, musculos: o.supino ? [['dorsal', 'biceps'], ['romboides']] : [['dorsal'], ['romboides', 'trap_med'], ['biceps']],
    tempo: { con: 1.1, arriba: 0.4, exc: 1.8, abajo: 0.3 },
    cuerpo(p, M) {
      const q = suave(p), pitch = lerp(-4, -16, q);
      const yS = lerp(yB - M.alc(o.supino ? 179 : 170) + 0.01 - (this.alza ? this.alza(0) : 0), yB - (o.supino ? 0.3 * Math.min(1, M.alcance / 0.608) : 0.16), q); // v248: con brazos cortos el hombro sube más cerca de la barra (codo igual de cerrado)
      const off = V(0, M.hombro.y, M.hombro.z).applyQuaternion(qX(pitch));
      // v208: el cuerpo se retrasa al subir para que la cara pase junto a la barra (nunca a través) hasta que la barbilla la supera
      const atras = 0.16 * suave(Math.min(1, Math.max(0, (q - 0.05) / 0.4)));
      return { pelvis: V(0, yS - off.y, -0.02 - off.z - atras), pitch, curva: -6 * q, cabeza: -6 * q, esc: { L: [0.03 * (1 - q) - 0.01 * q, -0.015 * q], R: [0.03 * (1 - q) - 0.01 * q, -0.015 * q] } };
    },
    manos(p, A, M) {
      const r = {}, hx = Math.abs(anclasEn(this, 0.5).hombro.L.x), x = o.supino ? hx * 1.05 : hx * 1.8; // v255: la separación no cambia con las escápulas
      for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * x, yB, 0), n(s * 0.04, 1, 0.06), o.supino ? n(0, -0.1, -1) : n(0, -0.1, 1), n(s * 0.6, -1, o.supino ? 0.3 : -0.45));
      return r;
    },
    piernas(p, A, M) {
      // v208: piernas naturales, rodillas apenas flexionadas y los pies juntos un poco por detrás
      const r = { pie: {}, rodilla: { L: n(0.05, -0.1, 1), R: n(-0.05, -0.1, 1) } }, up = enPecho(A, V(0, 1, 0)), fw = enPecho(A, V(0, 0, 1));
      for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A.cadera[k]; r.pie[k] = pieA(h.clone().addScaledVector(up, -(M.muslo + M.tibia) * 0.93).addScaledVector(fw, -0.17).add(V(-s * 0.05, 0, 0)), n(0, -0.75, 0.35), n(0, 0.35, 0.9)); }
      return r;
    },
    props(mats) { return barraFija(mats, yB, 0); },
    pies: [], vistas: { lado: { az: 90, el: 8 }, frente: { az: 25, el: 10 }, atras: { az: 190, el: 14 }, arriba: { az: 60, el: 50 } },
    rom: codosROM([128, 180], [20, 95])
  };
  if (o.asistida) {
    // máquina asistida: las rodillas sobre la plataforma que la pila empuja hacia arriba
    sp.piernas = function (p, A, M) {
      const r = { pie: {}, rodilla: { L: n(0, -1, 0.2), R: n(0, -1, 0.2) } };
      for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A.cadera[k]; r.pie[k] = pieA(h.clone().add(V(0, -M.muslo * 0.98 - 0.03, -M.tibia * 0.95)), n(0, -0.6, -1), n(0, -1, 0.6)); /* v255: empeine hacia abajo (iba al revés) */ }
      return r;
    };
    // v260: la plataforma va en un carro que corre por los postes y cuelga de la polea de arriba. El contrapeso ayuda: baja cuando el
    // cuerpo sube y sube cuando baja (antes el cable tiraba de la plataforma hacia abajo y la torre rozaba los pies)
    const zT = -0.82, zC = -0.66, yPl = (A, M) => A.caderaM.y - M.muslo * 0.98 - 0.03 - M.tibiaDelante - 0.036;
    sp.puntoCable = function (p, A, M) { return V(0, yPl(A, M) - 0.05, zC); };
    sp.partes = function (mats, A0, M) {
      const g = new THREE.Group(), zP = A0.caderaM.z - M.tibia * 0.3; g.add(apoyo(caja(mats, 'tapiz', 0.42, 0.06, 0.3, 0, 0, zP, 0.025)), caja(mats, 'marco', 0.34, 0.02, 0.24, 0, -0.04, zP, 0.006));
      g.add(viga(mats, V(0, -0.075, zP + 0.1), V(0, -0.075, zC), 0.06, 0.05), caja(mats, 'marco', 0.44, 0.05, 0.045, 0, -0.075, zC, 0.008));
      for (const s of [1, -1]) g.add(caja(mats, 'marco', 0.084, 0.15, 0.084, s * 0.2, -0.075, zT + 0.1, 0.008), viga(mats, V(s * 0.2, -0.075, zC), V(s * 0.2, -0.075, zT + 0.1), 0.045, 0.05));
      return [{ obj: g, upd: (p, A) => { g.position.set(0, yPl(A, M), A.caderaM.z - A0.caderaM.z); g.children.forEach((c, i) => { if (i > 1) c.position.z = (c.userData.z0 = c.userData.z0 === undefined ? c.position.z : c.userData.z0) - g.position.z; }); } }];
    };
    conPila(sp, 0, zT, V(0, 2.2, zC));
    sp.subida = function (p, A, M) { return yPl(anclasEn(this, 1), M) - yPl(A, M); };
    return sp;
  }
  return sp;
}
SPECS.dominadas = dominadas();
SPECS.dominadasSupinas = dominadas({ supino: true });
SPECS.dominadasAsistidas = dominadas({ asistida: true });

/* =====================================================================
   JALONES: variantes del jalón al pecho del piloto
   ===================================================================== */
const J = SPECS.jalonPecho;
function jalon(o) { return Object.assign(Object.create(J), o); }
SPECS.jalonCerrado = jalon({
  musculos: [['dorsal'], ['biceps'], ['romboides']],
  ancho(A) { return 0.07; },
  manos(p, A, M) {
    const b = this.barra(p, A, M).pos, r = {}, z = lerp(b.z, Math.max(b.z, ...[0, 0.03, 0.065, 0.09].map((d) => A.frente(d, 0.084).z)), p); // v260: el mango (13 cm) acaba tocando el pecho, no dentro
    for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * 0.07, b.y, z), n(s * 0.1, 1, 0.1), V(-s, 0, 0), n(s * 0.5, -1, 0.3));
    return r;
  },
  partes(mats, A0, M) {
    // triángulo (agarre cerrado neutro): dos mangos paralelos unidos arriba
    const g = new THREE.Group();
    g.add(triangulo(mats, 0.07, 0.115));
    return [{ obj: g, upd: (p, A, ag) => g.position.copy(ag.L.grip).add(ag.R.grip).multiplyScalar(0.5), anilla: () => g.position.clone().add(V(0, 0.115, 0)) }]; // v260: los mangos, justo dentro de los puños
  }
});
// v208: jalón UNILATERAL de verdad: un brazo tira de un maneral en D; el otro se queda quieto apoyado en el muslo
SPECS.jalonUnilateral = jalon({
  musculos: [['dorsal'], ['biceps'], ['romboides']],
  cuerpo(p, M) { const q = suave(p); return { pelvis: sentado(M, 0.48), pitch: -(6 + 4 * q), curva: -3 * q, cabeza: -2 * q, esc: { L: [0.03 * (1 - q) - 0.01 * q, -0.015 * q], R: [0, 0] } }; },
  ancho(A) { return Math.abs(A.hombro.L.x) * 0.85; },
  barra(p, A, M) {
    const A0 = this.A0 || (this.A0 = anclasEn(this, 0)), x = this.ancho(A0), h0 = A0.hombro.L, q = suave(p);
    const lat = x - Math.abs(h0.x), top = V(x, h0.y + (this.alza ? this.alza(0) * 2 : 0) + Math.sqrt(Math.max(0.01, (M.alcance * 0.97) ** 2 - lat * lat - 0.0025)), h0.z + 0.05); // v261: alza() es la media de los dos hombros y aquí solo sube uno
    // mano a la altura del hombro, codo abajo pegado al costado; ronda 3: a la distancia de un codo a ~55° (antes 8 cm del
    // hombro, imposible con este antebrazo: el codo se plegaba del todo)
    const hb = A.hombro.L, dxB = x + 0.06 - hb.x, dyB = 0.01, dzB = Math.sqrt(Math.max(0.0025, M.alc(55) ** 2 - dxB * dxB - dyB * dyB));
    const bajo = V(x + 0.06, hb.y + dyB, hb.z + dzB);
    return { pos: V(lerp(top.x, bajo.x, q), lerp(top.y, bajo.y, p), lerp(top.z, bajo.z, Math.pow(q, 0.8))), eje: V(0, 1, 0) };
  },
  manos(p, A, M) {
    const b = this.barra(p, A, M).pos, hR = A.cadera.R;
    return {
      L: mano(b, n(0.04, 1, 0.08), V(-1, 0, 0), n(lerp(0.6, 0.2, suave(p)), -1, lerp(0.1, -0.15, suave(p)))),
      R: mano(V(hR.x - 0.02, hR.y + 0.11, hR.z + 0.24), n(-0.05, -0.25, 1), n(0, -1, -0.15), n(-0.5, -0.4, -1), 0.4)
    };
  },
  polea1(M) { const A0 = this.A0 || (this.A0 = anclasEn(this, 0)); const t = this.barra(0, A0, M).pos; return V(t.x * 0.5, 2.22, t.z); },
  cables(p, A, M) { const b = this.barra(p, A, M).pos, p1 = this.polea1(M); return [[b.clone().add(V(0, 0.075, 0)), p1.clone().add(V(0, -0.05, 0)), V(0, 2.27, this.pila.z), null]]; },
  partes(mats, A0, M) {
    // maneral en D: mango vertical y estribo
    return maneralD(mats, ['L'], () => this.polea1(M)); // v260: el mango sigue el eje del puño (antes era vertical)
  },
  rom: [{ art: 'codo', lado: 'L', p0: [150, 180], p1: [30, 100] }, { art: 'codo', lado: 'R', p0: [90, 180], p1: [90, 180] }]
});
SPECS.jalonSupino = jalon({
  musculos: [['dorsal', 'biceps'], ['romboides']],
  ancho(A) { return Math.abs(A.hombro.L.x) * 1.05; },
  rom: [{ art: 'codo', lado: 'L', p0: [150, 180], p1: [30, 100] }],
  manos(p, A, M) {
    const b = this.barra(p, A, M).pos, x = this.ancho(A), r = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * x, b.y, b.z), n(s * 0.04, 1, 0.06), n(0, -0.1, -1), n(s * 0.3, -1, 0.4));
    return r;
  }
});
SPECS.jalonTrasNuca = jalon({
  musculos: [['dorsal'], ['trap_med', 'romboides'], ['delt_post']],
  cuerpo(p, M) { return { pelvis: sentado(M, 0.48), pitch: 6, curva: 0, cabeza: 14 * p, esc: { L: [0.03 * (1 - p), 0], R: [0.03 * (1 - p), 0] } }; },
  barra(p, A, M) {
    const A0 = this.A0 || (this.A0 = anclasEn(this, 0));
    const top = this.arriba(A0, M), bajo = A.detras(A.dyHombro + 0.06, 0.03);
    const pos = V(0, lerp(top.y, bajo.y, p), lerp(top.z, bajo.z, suave(p)));
    // por detrás de la cabeza (la cabeza va algo adelantada)
    const c = A.cabezaC, rr = A.cabezaR * 0.9 + 0.04, dy = pos.y - c.y;
    let d = Math.abs(dy) < rr ? Math.sqrt(rr * rr - dy * dy) : -9;
    if (A.cabezaSale) d = Math.max(d, A.cabezaSale(dy, -1) + 0.04);   // v248: la nuca real (cabeza alargada)
    if (d > -9) { const zMax = c.z - d; if (pos.z > zMax) pos.z = zMax; }
    return { pos, eje: V(1, 0, 0) };
  }
});

/* ---------- jalón con brazos rectos / pullover en polea alta: de pie, cadera algo flexionada, brazos rectos ---------- */
SPECS.jalonBrazosRectos = conPila({
  musculos: [['dorsal'], ['triceps']], tempo: TEMPO.aislado,
  cuerpo(p, M) { const pitch = 24; return { pelvis: dePie(M, pitch, 18, -0.05), pitch, curva: -3, cabeza: -10 }; },
  manos(p, A) {
    const q = suave(p), th = 24 * RAD;
    const top = V(0.18, 0.55, 0.82), bot = V(0.12, -Math.cos(th), Math.sin(th) + 0.25);
    const d = top.clone().lerp(bot, q);
    return brazosP(this, A, d, d.clone().add(V(-0.05, 0, 0.05)), V(0, 0.2, -1).lerp(V(0, -Math.sin(th), -Math.cos(th)), q), { cierre: 1 });
  },
  barra(p, A) { const m = this.manos(p, A); return { pos: centro(m), eje: V(1, 0, 0) }; },
  piernas() { return { pie: { L: pie(0.14, -0.05, n(0.12, 0, 1)), R: pie(-0.14, -0.05, n(-0.12, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } }; },
  puntoCable(p, A) { return centro(this.manos(p, A)); },
  partes(mats, A0, M) { return [barraCorta(mats, 0.66)]; },
  pies: PIES, vistas: VISTAS.pie, rom: [{ art: 'codo', lado: 'L', p0: [140, 180], p1: [140, 180] }]
}, 0, 1.05, V(0, 2.1, 0.92));
anchoFijo(SPECS.jalonBrazosRectos, 0.35);

// v208 NUEVO: pullover en polea con cuerda — como el de barra corta, pero agarre neutro (palmas enfrentadas) y al final
// los extremos de la cuerda se separan junto a los muslos
const POLEA_PULL = V(0, 2.1, 0.92);
SPECS.pulloverCuerda = conPila({
  musculos: [['dorsal'], ['triceps']], tempo: TEMPO.aislado,
  cuerpo(p, M) { const pitch = 24; return { pelvis: dePie(M, pitch, 18, -0.05), pitch, curva: -3, cabeza: -10 }; },
  manos(p, A) {
    const q = suave(p), th = 24 * RAD;
    const top = V(0.1, 0.55, 0.82), bot = V(0.17, -Math.cos(th), Math.sin(th) + 0.18);
    const d = top.clone().lerp(bot, q);
    return brazosP(this, A, d, d.clone().add(V(lerp(-0.1, 0.02, q), 0, 0.04)), V(-1, 0, 0), { cierre: 1 });
  },
  enganche(p, A, ag) { const c = centro(ag || this.manos(p, A)); const dir = POLEA_PULL.clone().sub(c).normalize(); return c.addScaledVector(dir, lerp(0.14, 0.2, suave(p))); },
  barra(p, A) { return { pos: this.enganche(p, A), eje: V(1, 0, 0) }; },
  piernas() { return { pie: { L: pie(0.14, -0.05, n(0.12, 0, 1)), R: pie(-0.14, -0.05, n(-0.12, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } }; },
  puntoCable(p, A) { return this.enganche(p, A); },
  partes(mats, A0, M) { return [cuerda(mats, (p, A, ag) => this.enganche(p, A, ag))]; },
  pies: PIES, vistas: VISTAS.pie, rom: [{ art: 'codo', lado: 'L', p0: [140, 180], p1: [140, 180] }]
}, 0, 1.05, POLEA_PULL.clone());

/* =====================================================================
   REMOS
   ===================================================================== */
// remo inclinado con barra (o Smith): tronco a ~45° (Pendlay: horizontal y desde el suelo), la barra sube al ombligo
function remoBarra(o = {}) {
  const th = o.pendlay ? 80 : o.th || 45, st = 0.15;
  const sp = {
    equipo: { tipo: 'barra' }, musculos: [['dorsal', 'romboides'], ['trap_med', 'delt_post'], ['biceps']],
    tempo: o.pendlay ? { con: 0.7, arriba: 0.2, exc: 1.2, abajo: 0.6 } : { con: 1, arriba: 0.4, exc: 1.6, abajo: 0.3 },
    cuerpo(p, M) { const c = caderaRod(M, 0, o.pendlay ? 140 : 155, -0.2 - (o.pendlay ? 0.08 : 0), st - M.cadera.x - 0.02); return { pelvis: pelvisDe(M, c.y, c.z, th), pitch: th, curva: -3, cabeza: -th * 0.45, esc: { L: [0, lerp(0.025, -0.02, suave(p))], R: [0, lerp(0.025, -0.02, suave(p))] } }; },
    // ronda 3: el agarre recorre una trayectoria (colgando → ombligo; Pendlay → parte baja del pecho) y el codo se resuelve con IK
    // de dos huesos hacia atrás y algo afuera: se dobla de forma natural, sin giros falsos, y no atraviesa piernas ni abdomen
    extremos(p, A, M) {
      const c = Math.cos(th * RAD), s = Math.sin(th * RAD);
      const cuelga = V(0.14, -c, s);
      const ini = pegarAPiernas(this, p, A, M, brazosP(this, A, cuelga, cuelga, V(0, -s, -c), { cierre: 1 }));
      const fin = {};
      for (const [k, sg] of [['L', 1], ['R', -1]]) { const f = o.pendlay ? A.frente(-M.dyPecho * 0.3, 0.0145 + 0.012) : ombligo(A, 0.0145 + 0.012); f.x = sg * (Math.abs(A.hombro[k].x) + 0.03); fin[k] = f; }
      return { ini, fin, c, s };
    },
    manos(p, A, M) {
      M = M || this.M;
      const q = suave(p), e = this.extremos(p, A, M), r = {};
      for (const [k, sg] of [['L', 1], ['R', -1]]) {
        const g = caminoRemo(sinBloquear(A, k, e.ini[k].grip), e.fin[k], q, A.nPecho, 0.03);
        if (o.smith) g.z = this.guia(M).z0;
        r[k] = brazoHacia(this, A, k, g, enPecho(A, V(sg * 0.35, -0.5, -1)), V(0, -e.s, -e.c), { cierre: 1 });
      }
      return r;
    },
    barra(p, A, M) { const m = this.manos(p, A, M); const b = centro(m); if (o.smith) b.z = this.guia(M || this.M).z0; return { pos: b, eje: V(1, 0, 0) }; },
    // Smith: carril vertical en la z más adelantada de los dos extremos (así no atraviesa muslos abajo ni abdomen arriba)
    guia(M) { if (!this._g || this._gM !== M) { this._gM = M; const e0 = this.extremos(0, anclasEn(this, 0), M), e1 = this.extremos(1, anclasEn(this, 1), M); const z = Math.max(centro(e0.ini).z, (e1.fin.L.z + e1.fin.R.z) / 2); this._g = { incl: 0, z0: z, en: () => z }; } return this._g; },
    piernas() { return { pie: { L: pie(st, 0, n(0.12, -0.05, 1)), R: pie(-st, 0, n(-0.12, -0.05, 1)) }, rodilla: { L: n(0.12, 0, 1), R: n(-0.12, 0, 1) } }; },
    props(mats, A0, M) { const g = new THREE.Group(); if (o.smith) { const gu = this.guia(M); g.add(smith(mats, gu.z0, 2.1, gu.incl)); } return g; },
    pies: PIES, vistas: { lado: { az: 90, el: 10 }, frente: { az: 35, el: 14 }, atras: { az: 205, el: 20 }, arriba: { az: 70, el: 55 } },
    rom: codosROM([150, 180], [40, 110])
  };
  return sp;
}
SPECS.remoBarra = anchoFijo(remoBarra(), 0.45);
SPECS.remoPendlay = remoBarra({ pendlay: true });
SPECS.remoSmith = anchoFijo(remoBarra({ smith: true }), 0.45);
// remo en T (barra anclada en un extremo, agarre neutro estrecho): el tronco más inclinado, las manos juntas
SPECS.remoT = Object.assign(remoBarra({ th: 50 }), {
  // ronda 3: agarre neutro estrecho; el mango sube por una trayectoria hasta la parte baja del pecho/abdomen y los codos se
  // doblan con IK hacia atrás, pegados al cuerpo
  manos(p, A, M) {
    M = M || this.M;
    const q = suave(p), c = Math.cos(50 * RAD), s = Math.sin(50 * RAD), cuelga = V(-0.02, -c, s);
    const ini = pegarAPiernas(this, p, A, M, brazosP(this, A, cuelga, cuelga, V(-1, 0, 0), { cierre: 1 })), r = {};
    for (const [k, sg] of [['L', 1], ['R', -1]]) {
      const f = ombligo(A, 0.05, 0.2); f.x = sg * 0.06;
      r[k] = brazoHacia(this, A, k, caminoRemo(sinBloquear(A, k, ini[k].grip), f, q, A.nPecho, 0.03), enPecho(A, V(sg * 0.15, -0.5, -1)), V(-sg, 0, 0), { cierre: 1 });
    }
    return r;
  },
  barra(p, A, M) { const m = this.manos(p, A, M); return { pos: centro(m), eje: V(1, 0, 0) }; }
});

// remo con dos mancuernas con el pecho apoyado en un banco inclinado
SPECS.remoBancoInclinado = {
  equipo: { tipo: 'mancuernas' }, musculos: [['dorsal', 'romboides'], ['delt_post', 'trap_med'], ['biceps']], tempo: { con: 1, arriba: 0.4, exc: 1.6, abajo: 0.3 },
  cuerpo(p, M) { const pitch = 55; const c = caderaRod(M, -0.32, 150, 0.22, 0.12 - M.cadera.x); return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: -2, cabeza: -18, esc: { L: [0, lerp(0.025, -0.02, suave(p))], R: [0, lerp(0.025, -0.02, suave(p))] } }; },
  // ronda 3 #109: las mancuernas suben por una trayectoria hasta los lados de la cintura (codos atrás, pegados) con IK
  manos(p, A, M) {
    M = M || this.M;
    const q = suave(p), c = Math.cos(55 * RAD), s = Math.sin(55 * RAD), cuelga = V(0.12, -c, s);
    const ini = brazosP(this, A, cuelga, cuelga, V(-1, 0, 0), { cierre: 1 }), r = {};
    for (const [k, sg] of [['L', 1], ['R', -1]]) {
      const f = A.hombro[k].clone().addScaledVector(A.uPecho, -0.24).add(V(0, -0.18, 0)); f.x = sg * 0.30;
      r[k] = brazoHacia(this, A, k, caminoRemo(sinBloquear(A, k, ini[k].grip), f, q, V(sg, 0, 0), 0.03), enPecho(A, V(sg * 0.2, -0.5, -1)), V(-sg, 0, 0), { cierre: 1 });
    }
    return r;
  },
  piernas() { return { pie: { L: pie(0.14, -0.32, n(0.1, 0, 1)), R: pie(-0.14, -0.32, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } }; },
  props(mats, A0, M) {
    const g = new THREE.Group();
    g.add(pechera(mats, A0, M, { dy: -0.06, largo: 0.5, ancho: 0.3 }));
    const f = A0.frente(-0.18, 0.1); g.add(caja(mats, 'marco', 0.07, f.y - 0.1, 0.07, 0, (f.y - 0.1) / 2, f.z - 0.05));
    return g;
  },
  pies: PIES, vistas: { lado: { az: 90, el: 10 }, frente: { az: 35, el: 14 }, atras: { az: 205, el: 20 }, arriba: { az: 70, el: 55 } },
  rom: codosROM([140, 180], [55, 110])
};

// remo en polea baja sentado: tronco de algo adelantado a vertical, el mango llega al abdomen
function remoPolea(o = {}) {
  const asiento = 0.2;
  const sp = {
    musculos: o.abierto ? [['romboides', 'trap_med'], ['delt_post'], ['dorsal']] : [['dorsal'], ['romboides', 'trap_med'], ['biceps']], tempo: { con: 1, arriba: 0.4, exc: 1.6, abajo: 0.3 },
    cuerpo(p, M) { const pitch = lerp(18, -6, suave(p)); return { pelvis: sentado(M, asiento, -0.05), pitch, curva: -3, cabeza: -pitch * 0.3, esc: { L: [0, lerp(0.03, -0.02, suave(p))], R: [0, lerp(0.03, -0.02, suave(p))] } }; },
    // ronda 3 (#110–#114): el agarre va del brazo estirado al OMBLIGO por un arco que pasa por encima de las rodillas; codos con
    // IK (cerrado: pegados al cuerpo; abierto: hacia fuera). Unilateral: solo trabaja el brazo izquierdo, el derecho descansa.
    manos(p, A, M) {
      M = M || this.M;
      const q = suave(p), r = {}, uni = !!o.unilateral;
      for (const [k, sg] of [['L', 1], ['R', -1]]) {
        if (uni && k === 'R') { r.R = mano(V(A.cadera.R.x - 0.02, A.cadera.R.y + 0.12, A.caderaM.z + M.muslo * 0.6), n(0.12, -0.3, 1), V(0, -1, -0.3), V(-0.35, -0.1, -1), 0.15); continue; }
        const xi = o.abierto ? 0.28 : uni ? Math.abs(A.hombro.L.x) - 0.02 : 0.06;
        const h = A.hombro[k], ini = h.clone().add(n(0, -0.22, 1).multiplyScalar(M.alc(158) * 0.97)); // ronda 4: codo nunca del todo recto (el plano del codo giraba de golpe al empezar: salto de 4 cm)
        ini.x = sg * xi; // v255: estaba dentro del comentario de arriba: las manos empezaban separadas del maneral
        const fin = ombligo(A, o.abierto ? 0.06 : 0.05); fin.x = sg * (o.abierto ? 0.28 : uni ? Math.abs(A.hombro.L.x) - 0.02 : 0.06);
        const g = caminoRemo(ini, fin, q, V(0, 1, 0), 0.06);
        const polo = o.abierto ? V(sg * 0.9, -0.1, -0.6) : V(sg * 0.3, -0.4, -1);
        r[k] = brazoHacia(this, A, k, g, polo, o.abierto ? V(0, -1, 0) : V(-sg, 0, 0), { cierre: 1 });
      }
      return r;
    },
    piernas(p, A, M) { const h = A.caderaM, z = h.z + M.pierna * 0.92; return { pie: { L: pieA(V(0.13, 0.22, z), n(0.05, 0.6, 1), n(0, 1, -0.6)), R: pieA(V(-0.13, 0.22, z), n(-0.05, 0.6, 1), n(0, 1, -0.6)) }, rodilla: { L: n(0.1, 1, 0.1), R: n(-0.1, 1, 0.1) } }; },
    puntoCable(p, A) { const m = this.manos(p, A); return o.unilateral ? m.L.grip.clone().add(V(0, -0.012, 0.062)) : centro(m); },
    partes(mats, A0, M) {
      if (o.abierto) return [barraCorta(mats, 0.8)];
      if (o.unilateral) { // v255: maneral en D con el mango dentro del puño (era un aro 4 cm por delante de la mano)
        return maneralD(mats, ['L'], () => this._polea1);
      }
      const g = new THREE.Group(), t = triangulo(mats, 0.06, 0.12); t.rotation.x = Math.PI / 2; g.add(t); // mangos verticales, argolla hacia la polea
      return [{ obj: g, upd: (p, A, ag) => g.position.copy(centro(ag)), anilla: () => g.position.clone().add(V(0, 0, 0.12)) }];
    },
    props(mats, A0, M) {
      const g = new THREE.Group(), h = A0.caderaM;
      g.add(apoyo(caja(mats, 'tapiz', 0.34, 0.07, 0.5, 0, asiento - 0.035, h.z, 0.025)));
      g.add(caja(mats, 'marco', 0.3, 0.04, 2.0, 0, 0.02, h.z + 0.7));
      // v255: placa inclinada pegada a las plantas (se había quedado dentro de un comentario y los pies no apoyaban en nada)
      const dP = n(0, 0.6, 1), uP = n(0, 1, -0.6), pl = apoyo(caja(mats, 'marco', 0.5, 0.03, 0.34, 0, 0, 0, 0.01));
      pl.position.copy(V(0, 0.22, h.z + M.pierna * 0.92).addScaledVector(dP, 0.07).addScaledVector(uP, -M.tobillo - 0.016)); pl.rotation.x = -Math.atan(0.6); g.add(pl);
      return g;
    },
    pies: [], vistas: VISTAS.sentado, rom: codosROM([140, 180], o.abierto ? [60, 125] : [50, 125]) // v248: brazos cortos llegan al ombligo con el codo menos cerrado
  };
  return conPila(sp, 0, 1.6, V(0, 0.4, 1.45));
}
SPECS.remoPoleaBaja = remoPolea();
SPECS.remoPoleaAbierto = anchoFijo(remoPolea({ abierto: true }), 1);
SPECS.remoPoleaUnilateral = Object.assign(remoPolea({ unilateral: true }), { lineas: ['L'], rom: codosROM([140, 180], [50, 125], ['L']) });

// remo en máquina: sentado con el pecho en la almohadilla, mangos neutros
SPECS.remoMaquina = conPila({
  musculos: [['dorsal', 'romboides'], ['trap_med', 'delt_post'], ['biceps']], tempo: { con: 1, arriba: 0.4, exc: 1.6, abajo: 0.3 },
  cuerpo(p, M) { return { pelvis: sentado(M, 0.48), pitch: 6, curva: -2, cabeza: -2, esc: { L: [0, lerp(0.03, -0.02, suave(p))], R: [0, lerp(0.03, -0.02, suave(p))] } }; },
  // ronda 3 (regla de remos): agarre neutro, las manos terminan a los lados del abdomen (a la altura del ombligo/costillas bajas), codos atrás pegados
  manos(p, A, M) {
    M = M || this.M;
    const q = suave(p), r = {};
    for (const [k, sg] of [['L', 1], ['R', -1]]) {
      const ini = sinBloquear(A, k, A.hombro[k].clone().add(n(0, -0.2, 1).multiplyScalar(M.alc(170)))); ini.x = sg * 0.2;
      const fin = ombligo(A, 0.12, 0.2); fin.x = sg * 0.24;
      r[k] = brazoHacia(this, A, k, caminoRemo(ini, fin, q, V(0, 1, 0), 0.03), V(sg * 0.4, -0.4, -1), V(-sg, 0, 0), { cierre: 1 });
    }
    return r;
  },
  piernas(p, A, M) { const z = A.caderaM.z + M.muslo * 0.95; return { pie: { L: pie(0.17, z, n(0.1, 0, 1)), R: pie(-0.17, z, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 1, 0.5), R: n(-0.1, 1, 0.5) } }; },
  puntoCable(p, A) { return centro(this.manos(p, A)).add(V(0, 0.4, 0.2)); },
  partes(mats, A0, M) {
    const r = mangos(mats);
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      r.push(brazoMaquina(mats, A0.hombro[k].clone().add(V(s * 0.05, 0.6, 0.75)), k, V(0, 0.1, 0), 0.13));
    }
    r.push(yugo(mats, r.slice(2, 4), 0.12));
    return r;
  },
  props(mats, A0, M) {
    const g = new THREE.Group(), h = A0.caderaM;
    g.add(apoyo(caja(mats, 'tapiz', 0.42, 0.07, 0.36, 0, 0.48 - 0.035, h.z + 0.04, 0.025)));
    g.add(pechera(mats, A0, M, { dy: -0.02 }));
    const f = A0.frente(-0.02, 0.1); g.add(caja(mats, 'marco', 0.06, f.y, 0.06, 0, f.y / 2, f.z + 0.05));
    g.add(caja(mats, 'marco', 0.25, 0.41, 0.3, 0, 0.205, h.z));
    g.add(caja(mats, 'marco', 0.9, 0.06, 0.06, 0, A0.hombroM.y + 0.6, A0.hombroM.z + 0.75), ...aColumna(mats, A0.hombroM.y + 0.6, A0.hombroM.z + 0.75, 1.25));
    return g;
  },
  pies: PIES, vistas: VISTAS.sentado, rom: codosROM([140, 180], [50, 110])
}, 0, 1.25, V(0, 2.2, 1.0));

// remo invertido: tumbado bajo una barra, talones en el suelo y el cuerpo recto sube hasta tocar la barra con el pecho
SPECS.remoInvertido = {
  equipo: { tipo: 'corporal' }, musculos: [['dorsal', 'romboides'], ['biceps'], ['delt_post']], tempo: TEMPO.normal,
  yB: 0.86,
  // ronda 3 #116: la barra llega a la parte baja del pecho / boca del estómago (no al cuello): el punto del tronco que queda bajo la barra está ~0.22 m por debajo del hombro
  geo(p, M) {
    if (!this._g || this._gM !== M) {
      this._gM = M;
      // v248: con brazos cortos la barra baja (si no, ni con el cuerpo en el suelo se estiran los codos)
      this.yB = 0.86 - Math.max(0, 0.608 - M.alcance) * 1.1;
      const Lb = M.pierna + Math.hypot(M.hombro.y - M.cadera.y, M.hombro.z - M.cadera.z) - 0.02, yT = M.altoTalon(66), Lc = Lb - 0.22, grosor = 0.135;
      const th1 = Math.asin(Math.min(0.99, (this.yB - 0.0145 - grosor - yT) / Lc)), zB = 0.55 - Lc * Math.cos(th1);
      const hom = (th) => V(0, yT + Lb * Math.sin(th), 0.55 - Lb * Math.cos(th));
      // v260: abajo los brazos quedan casi estirados (codo a ~168°), contando desde la muñeca de verdad (antes el codo se quedaba a 90°)
      const mu = this.muneca(0).negate().multiplyScalar(this._rig.G.L.y).add(V(Math.abs(M.hombro.x) * 0.5, this.yB, zB)), dist = (th) => hom(th).distanceTo(mu), meta = Math.sqrt(M.brazo ** 2 + M.antebrazo ** 2 - 2 * M.brazo * M.antebrazo * Math.cos(168 * RAD));
      let a = 0.02, b = th1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (dist(m) > meta) a = m; else b = m; }
      this._g = { Lb, yT, th0: b, th1, zB, hom };
    }
    const G = this._g, th = lerp(G.th0, G.th1, suave(p)), h = G.hom(th);
    return { th, z: h.z - 0.55, yS: h.y, zB: G.zB };
  },
  cuerpo(p, M) { const g = this.geo(p, M), pitch = -(90 - g.th / RAD) - fi(M); const off = V(0, M.hombro.y, M.hombro.z).applyQuaternion(qX(pitch)); return { pelvis: V(0, g.yS - off.y, 0.55 + g.z - off.z), pitch, curva: 0, cabeza: 8 }; },
  manos(p, A, M) { M = M || this.M; const g = this.geo(0, M), r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * Math.abs(A.hombro.L.x) * 1.5, this.yB, g.zB), this.muneca(p), n(0, 0, 1), V(s, -1, 0.2)); return r; },
  muneca(p) { return n(0, 1, lerp(0.5, 0.05, suave(p))); }, // la mano sigue al antebrazo (la palma mira a los pies)
  piernas(p, A, M) { const r = { pie: {}, rodilla: { L: V(0, 1, 0), R: V(0, 1, 0) } }; for (const [k, s] of [['L', 1], ['R', -1]]) r.pie[k] = pieA(V(s * 0.1, M.altoTalon(66), 0.55), n(s * 0.1, 1, 0.45), n(0, 0.45, -1)); /* v255: talón en el suelo y empeine hacia la rodilla (iba al revés) */ return r; },
  props(mats, A0, M) { const g = new THREE.Group(); const m = this.geo(0, M); g.add(smith(mats, m.zB)); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 1.3, 14), mats.acero); b.rotation.z = Math.PI / 2; b.position.set(0, this.yB, m.zB); g.add(b); g.add(esterilla(mats, 0.2)); return g; },
  pies: [], vistas: { lado: { az: 90, el: 10 }, frente: { az: 30, el: 16 }, atras: { az: 210, el: 22 }, arriba: { az: 70, el: 60 } },
  rom: codosROM([140, 180], [35, 110])
};

/* ---------- hiperextensiones a 45° (y extensión lumbar): cadera sobre la almohadilla, el tronco sube hasta la línea de las piernas ---------- */
SPECS.hiperextension = {
  equipo: { tipo: 'corporal' }, musculos: [['gluteos', 'isquios'], ['dorsal']], tempo: TEMPO.lento,
  pierna(M) { const e = 45 * RAD; const tob = V(0, 0.32, -0.55); return { tob, cad: tob.clone().add(V(0, Math.sin(e) * (M.pierna - 0.01), Math.cos(e) * (M.pierna - 0.01))) }; },
  cuerpo(p, M) { const c = this.pierna(M).cad, a = lerp(140, 45, suave(p)), pitch = a - fi(M); return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: lerp(8, -2, p), cabeza: lerp(-10, -20, p) }; },
  manos(p, A) { return manosLibres(this, A, 'pecho'); },
  piernas(p, A, M) { const t = this.pierna(M).tob, e = 45 * RAD; const r = { pie: {}, rodilla: { L: n(0, -Math.cos(e), Math.sin(e)), R: n(0, -Math.cos(e), Math.sin(e)) } }; for (const [k, s] of [['L', 1], ['R', -1]]) r.pie[k] = pieA(t.clone().add(V(s * 0.1, 0, 0)), n(0, -0.4, 1), n(0, 1, 0.4)); return r; },
  props(mats, A0, M) {
    const g = new THREE.Group(), e = 45 * RAD, d = V(0, Math.sin(e), Math.cos(e)), nn = V(0, Math.cos(e), -Math.sin(e)).negate();
    const c = this.pierna(M).cad;
    // almohadilla bajo la parte alta de los muslos (delante de las caderas) y rodillo detrás de los tobillos
    const pad = apoyo(caja(mats, 'tapiz', 0.4, 0.24, 0.07, 0, 0, 0, 0.025)); pad.position.copy(c.clone().addScaledVector(d, -0.27).addScaledVector(nn, M.musloDelante + 0.035 + 0.012)); pad.rotation.x = Math.PI / 2 - e; g.add(pad); // ronda 3 #119: almohadilla a lo largo del muslo, por delante y por debajo del pliegue de la cadera
    const t = this.pierna(M).tob, rod = apoyo(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 16), mats.tapiz)); rod.rotation.z = Math.PI / 2; rod.position.copy(t.clone().add(V(0, 0.09, -0.06))); g.add(rod);
    const viga = caja(mats, 'marco', 0.07, 0.07, 1.25, 0, 0.35, -0.25); viga.rotation.x = -0.35; g.add(viga);
    // v260: postes hasta la base, estribo del rodillo, plataforma para los pies y asas
    const en = (s) => V(0, 0.35 + Math.sin(0.35) * s, -0.25 + Math.cos(0.35) * s), rp = rod.position;
    for (const s of [0.36, -0.3]) { const q = en(s); g.add(caja(mats, 'marco', 0.07, q.y - 0.05, 0.07, 0, (q.y - 0.05) / 2 + 0.02, q.z)); }
    { const q = en(Math.max(-0.6, (rp.z + 0.25) / Math.cos(0.35))); g.add(caja(mats, 'marco', 0.045, Math.max(0.05, rp.y - q.y), 0.045, 0, (rp.y + q.y) / 2, rp.z - 0.01)); }
    { const pz = pad.position, q = en((pz.z + 0.25) / Math.cos(0.35)); if (pz.y - q.y > 0.12) g.add(caja(mats, 'marco', 0.05, pz.y - q.y - 0.06, 0.05, 0, (pz.y + q.y) / 2 - 0.02, pz.z + 0.02)); }
    g.add(caja(mats, 'marco', 0.5, 0.04, 1.0, 0, 0.02, -0.25));
    return g;
  },
  pies: [], vistas: VISTAS.pie, rom: []
};

// ronda 3 #120: extensión lumbar en MÁQUINA: sentado con la cadera sujeta, el rodillo apoyado en la parte alta de la espalda;
// el tronco pasa de inclinado adelante (≈40°) a recto/ligeramente atrás empujando el rodillo, brazos cruzados sobre el pecho
SPECS.extensionLumbarMaquina = conPila({
  musculos: [['dorsal'], ['gluteos', 'isquios']], tempo: TEMPO.lento,
  cuerpo(p, M) { const q = suave(p); return { pelvis: sentado(M, 0.48), pitch: lerp(38, -6, q), curva: lerp(6, -2, q), cabeza: lerp(-12, 0, q) }; },
  manos(p, A) { return manosLibres(this, A, 'pecho'); },
  piernas(p, A, M) { const z = A.caderaM.z + M.muslo * 0.95; return { pie: { L: pie(0.15, z, n(0.08, 0, 1)), R: pie(-0.15, z, n(-0.08, 0, 1)) }, rodilla: { L: n(0.08, 1, 0.5), R: n(-0.08, 1, 0.5) } }; },
  rodillo(A) { return A.detras(-0.06, 0.055); },
  puntoCable(p, A) { return this.rodillo(A).clone().add(V(0, 0.05, -0.08)); },
  partes(mats, A0, M) {
    const g = new THREE.Group(), rod = apoyo(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 18), mats.tapiz)); rod.rotation.z = Math.PI / 2; g.add(rod);
    const brazos = [1, -1].map((s) => { const b = caja(mats, 'marco', 0.035, 0.035, 1, 0, 0, 0, 0.01); g.add(b); return [s, b]; });
    const piv = A0.caderaM.clone().add(V(0, 0.02, -0.16));
    return [{ obj: g, upd: (p, A) => { const r = this.rodillo(A); rod.position.copy(r); for (const [s, b] of brazos) { const e = r.clone().add(V(s * 0.24, 0, 0)), o = piv.clone().add(V(s * 0.24, 0, 0)); b.position.copy(o.clone().lerp(e, 0.5)); b.scale.z = o.distanceTo(e); b.lookAt(e); } } }];
  },
  props(mats, A0, M) {
    const g = new THREE.Group(), h = A0.caderaM;
    g.add(apoyo(caja(mats, 'tapiz', 0.42, 0.07, 0.36, 0, 0.48 - 0.035, h.z + 0.03, 0.025)));   // v252: 5 cm menos por delante (tocaba la corva)
    g.add(caja(mats, 'marco', 0.25, 0.41, 0.3, 0, 0.205, h.z));
    // v260: eje de la palanca, unido al asiento
    g.add(caja(mats, 'marco', 0.54, 0.05, 0.05, 0, h.y + 0.02, h.z - 0.16 - 0.03), caja(mats, 'marco', 0.06, 0.05, 0.2, 0, 0.385, h.z - 0.17), caja(mats, 'marco', 0.06, h.y - 0.4, 0.05, 0, (h.y + 0.41) / 2 - 0.01, h.z - 0.245));
    return g;
  },
  pies: PIES, vistas: VISTAS.sentado, rom: []
}, 0, -0.9, V(0, 1.3, -0.6));

/* =====================================================================
   TRAPECIO: encogimientos (barra, mancuernas, Smith, polea; de pie o sentado)
   ===================================================================== */
function encogimiento(o = {}) {
  const sp = {
    equipo: o.manc ? { tipo: 'mancuernas' } : { tipo: 'barra' }, musculos: [['trap_sup'], ['trap_med']], tempo: { con: 0.8, arriba: 0.8, exc: 1.2, abajo: 0.3 },
    cuerpo(p, M) {
      const e = lerp(-0.01, 0.055, suave(p));
      if (o.sentado) return { pelvis: sentado(M, 0.48), pitch: 2, curva: 0, cabeza: 0, esc: { L: [e, 0], R: [e, 0] } };
      return { pelvis: dePie(M, 3, 6), pitch: 3, curva: -2, cabeza: 0, esc: { L: [e, 0], R: [e, 0] } };
    },
    manos(p, A) {
      if (o.manc) return { L: colgando(this, A, 'L', null, { abre: 0.12 }), R: colgando(this, A, 'R', null, { abre: 0.12 }) };
      // ronda 3 #121/#123/#126: brazos algo adelantados → la barra cuelga por DELANTE de la cadera y de los muslos (no los atraviesa)
      const d = V(0.1, -1, o.polea ? 0.36 : 0.3);
      return brazosP(this, A, d, d, V(0, 0, -1), { cierre: 1 });
    },
    piernas(p, A, M) {
      if (o.sentado) { const z = A.caderaM.z + M.muslo * 0.95; return { pie: { L: pie(0.17, z, n(0.1, 0, 1)), R: pie(-0.17, z, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 1, 0.5), R: n(-0.1, 1, 0.5) } }; }
      return { pie: { L: pie(0.14, 0, n(0.1, 0, 1)), R: pie(-0.14, 0, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } };
    },
    props(mats, A0, M) {
      const g = new THREE.Group();
      if (o.sentado) { g.add(apoyo(caja(mats, 'tapiz', 0.3, 0.07, 0.34, 0, 0.48 - 0.035, A0.caderaM.z + 0.04, 0.025))); g.add(caja(mats, 'marco', 0.08, 0.41, 0.08, 0, 0.205, A0.caderaM.z)); }
      if (o.smith) { const b0 = this.barra(0, A0).pos; g.add(smith(mats, b0.z)); }
      return g;
    },
    pies: o.sentado ? [] : PIES, vistas: VISTAS.pie, rom: []
  };
  if (!o.manc) sp.barra = function (p, A) { const m = this.manos(p, A); const b = centro(m); if (o.smith) b.z = centro(this.manos(0, anclasEn(this, 0))).z; return { pos: b, eje: V(1, 0, 0) }; };
  if (o.polea) {
    delete sp.barra;
    sp.puntoCable = function (p, A) { return centro(this.manos(p, A)); };
    sp.partes = function (mats) { return [barraCorta(mats, 0.6)]; };
    return conPila(sp, 0, 0.55, V(0, 0.12, 0.42));
  }
  return sp;
}
SPECS.encogimientoBarra = encogimiento();
SPECS.encogimientoMancuernas = encogimiento({ manc: true });
SPECS.encogimientoSmith = encogimiento({ smith: true });
SPECS.encogimientoSentado = encogimiento({ manc: true, sentado: true });
SPECS.encogimientoPolea = encogimiento({ polea: true });

// v255: vistas en las que ni la columna de la polea ni los postes tapan el cuerpo
for (const k of ['jalonBrazosRectos', 'pulloverCuerda', 'encogimientoPolea']) SPECS[k].vistas = Object.assign({}, SPECS[k].vistas, { frente: { az: 50, el: 14 } });
for (const k of ['dominadas', 'dominadasSupinas', 'dominadasAsistidas', 'remoSmith', 'encogimientoSmith']) SPECS[k].vistas = Object.assign({}, SPECS[k].vistas, { lado: { az: 54, el: 10 } });
