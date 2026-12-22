// LODE · familias de ABDOMEN (v207): crunches (suelo, polea, máquina, con disco, inverso, oblicuo, bicicleta), planchas,
// elevaciones de piernas, rueda, russian twist, leñador, pallof press y dead bug. p = 0 inicio … 1 contraído.
import * as THREE from 'three';
import {
  SPECS, V, n, lerp, suave, mano, pie, pieA, brazoFK, brazosP, centro, sentado, tumbado, anclasEn, manosLibres, enPecho,
  altoPuntillas, enPuntillas, manoEnSuelo,
  banco, caja, polea, columnaPolea, esterilla, VISTAS, TEMPO, apoyo, respaldo, dePie, pelvisDe
} from '../biblioteca.js';
const RAD = Math.PI / 180;
const qX = (g) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), g * RAD);
const PIES = [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]];
const SUELO = 0.014; // grosor de la esterilla
const MANTENER = { con: 2, arriba: 1.2, exc: 2, abajo: 1.2 };
const VSUELO = { lado: { az: 90, el: 16 }, frente: { az: 30, el: 22 }, atras: { az: 200, el: 28 }, arriba: { az: 90, el: 70 } };

function conPila(sp, xPila, zPila, polea1) {
  sp.equipo = { tipo: 'pila' }; sp.pila = V(xPila, 0, zPila); sp._polea1 = polea1;
  sp.cables = sp.cables || function (p, A, M) { return [[this.puntoCable(p, A, M), this._polea1.clone(), V(xPila, 2.23, zPila), null]]; };
  sp.subida = sp.subida || function (p, A, M) { return Math.abs(this.puntoCable(p, A, M).distanceTo(this._polea1) - this.puntoCable(0, anclasEn(this, 0), M).distanceTo(this._polea1)) * (this.ratio || 1); };
  const props = sp.props;
  sp.props = function (mats, A0, M) { const g = props ? props.call(this, mats, A0, M) : new THREE.Group(); g.add(columnaPolea(mats, zPila, 2.2, xPila)); const pl = polea(mats); pl.position.copy(this._polea1); pl.rotation.y = Math.PI / 2; g.add(pl); return g; };
  return sp;
}
function mangos(mats, ks = ['L', 'R'], largo = 0.13) {
  return ks.map((k) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, largo, 12), mats.acero);
    return { obj: m, upd: (p, A, ag) => { const a = ag[k]; m.position.copy(a.grip); m.quaternion.setFromUnitVectors(V(0, 1, 0), a.eje); } };
  });
}
function cuerda(mats, enganche) {
  const g = new THREE.Group(), t = [];
  for (let i = 0; i < 2; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 8), mats.cable || mats.marco); g.add(c); t.push(c); }
  return { obj: g, upd: (p, A, ag) => { const e = enganche(p, A, ag); ['L', 'R'].forEach((k, i) => { const h = ag[k].grip, c = t[i]; c.position.copy(e.clone().lerp(h, 0.5)); c.scale.y = Math.max(0.01, e.distanceTo(h)); c.quaternion.setFromUnitVectors(V(0, 1, 0), h.clone().sub(e).normalize()); }); } };
}
const largoPierna = (M) => (M.muslo + M.tibia) * 0.985;
// v255: pie en el aire, relajado: a 90° de la tibia «d» (la punta hacia «punta») y con «g»° de punta. El empeine mira hacia la rodilla
// (−d); antes se pasaba +d y el pie quedaba girado 180° sobre sí mismo, con el tobillo retorcido
function pieRelajado(tob, punta, d, g = 18) { const c = Math.cos(g * RAD), s = Math.sin(g * RAD); return pieA(tob, punta.clone().multiplyScalar(c).addScaledVector(d, s), punta.clone().multiplyScalar(s).addScaledVector(d, -c)); }
// pierna tumbado boca arriba (el cuerpo hacia −z, las piernas hacia +z): muslo a «f»° del suelo, la tibia hacia «sh» (y, z)
function piernaTumbado(A, M, k, f, sy, sz, polo) {
  const s = k === 'L' ? 1 : -1, h = A.cadera[k];
  const kn = h.clone().add(V(s * 0.03, M.muslo * Math.sin(f * RAD), M.muslo * Math.cos(f * RAD)));
  const d = V(0, sy, sz).normalize();
  // ronda 4b: con el muslo vertical el polo fijo (0.1,1,0.3) queda paralelo al muslo y la pierna gira de golpe;
  // 'bisectriz' apunta la rodilla hacia fuera del ángulo muslo-tibia, que nunca es paralelo al muslo
  const rod = polo === 'bisectriz' ? V(0, Math.sin(f * RAD), Math.cos(f * RAD)).sub(d).normalize().add(V(s * 0.1, 0, 0)).normalize() : n(s * 0.1, 1, 0.3);
  return { pie: pieRelajado(kn.clone().addScaledVector(d, M.tibia * 0.97), V(0, d.z, -d.y), d), rodilla: rod };
}
const juntar = (L, R) => ({ pie: { L: L.pie, R: R.pie }, rodilla: { L: L.rodilla, R: R.rodilla } });
// rodillas dobladas y pies apoyados en el suelo (tumbado)
function piesApoyados(A, M, adelante = 0.5) {
  const z = A.caderaM.z + adelante;
  return { pie: { L: pie(0.15, z, n(0.1, 0, 1), 0.085 + SUELO), R: pie(-0.15, z, n(-0.1, 0, 1), 0.085 + SUELO) }, rodilla: { L: n(0.15, 1, 0.3), R: n(-0.15, 1, 0.3) } };
}
const mat = (z = -0.3) => (mats) => { const g = new THREE.Group(); g.add(apoyo(esterilla(mats, z))); return g; };

// v255: yemas de los dedos detrás de la oreja, codo abierto (antes la mano iba bajo la nuca y, tumbado, atravesaba el suelo)
function manoOreja(A, k) {
  const s = k === 'L' ? 1 : -1, x = enPecho(A, V(1, 0, 0));
  const g = A.cabezaC.clone().addScaledVector(x, s * (A.cabezaR + 0.04)).addScaledVector(A.nPecho, 0.01).addScaledVector(A.uPecho, -0.02);
  return mano(g, A.nPecho.clone().multiplyScalar(-0.55).addScaledVector(x, -s * 0.5).addScaledVector(A.uPecho, 0.6), x.clone().multiplyScalar(-s), x.clone().multiplyScalar(s).addScaledVector(A.uPecho, 0.2).addScaledVector(A.nPecho, 0.25), 0.2);
}

/* =====================================================================
   CRUNCH EN EL SUELO (normal, con disco, oblicuo) y bicicleta
   ===================================================================== */
function crunch(o = {}) {
  const sp = {
    equipo: o.disco ? { tipo: 'disco' } : { tipo: 'corporal' }, musculos: o.oblicuo ? [['oblicuos'], ['abs_sup']] : [['abs_sup'], ['oblicuos']],
    tempo: { con: 0.9, arriba: 0.5, exc: 1.4, abajo: 0.3 },
    cuerpo(p, M) {
      const t = tumbado(M, SUELO), q = suave(p);
      return { pelvis: t.pelvis, pitch: t.pitch + lerp(0, o.oblicuo || o.disco ? 16 : 11, q), curva: lerp(0, o.oblicuo || o.disco ? 30 : 40, q), cabeza: lerp(4, o.oblicuo ? 14 : 18, q), giro: o.oblicuo ? lerp(0, 28, q) : 0, roll: o.oblicuo ? lerp(0, -6, q) : 0 };
    },
    manos(p, A, M = this.M) {
      if (o.disco) {
        const b = this.barra(p, A), x = enPecho(A, V(1, 0, 0)), r = {};
        for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(b.pos.clone().addScaledVector(x, s * 0.1).addScaledVector(A.nPecho, 0.03), x.clone().multiplyScalar(-s).addScaledVector(A.nPecho, -0.6), A.nPecho.clone().negate(), x.clone().multiplyScalar(s).addScaledVector(A.uPecho, -0.4));
        return r;
      }
      // ronda 3 #193: crunch con los brazos cruzados sobre el pecho; #210: en el oblicuo la mano libre queda SOBRE el suelo (no lo atraviesa)
      const r = o.oblicuo ? { R: manoOreja(A, 'R') } : manosLibres(this, A, 'pecho');
      if (o.oblicuo) r.L = manoEnSuelo(A, M, 'L', V(0.75, 0, 1), 0.001); // v255: la mano, plana en el suelo (atravesaba el piso)
      return r;
    },
    piernas(p, A, M) { return piesApoyados(A, M, 0.5); },
    props: mat(-0.25), pies: PIES, vistas: VSUELO, rom: []
  };
  if (o.disco) sp.barra = function (p, A) { return { pos: A.frente(0.03, 0.045), eje: A.nPecho.clone() }; };
  return sp;
}
SPECS.crunch = crunch();
SPECS.crunchDisco = crunch({ disco: true });
SPECS.crunchOblicuo = crunch({ oblicuo: true });

// bicicleta: codo hacia la rodilla contraria con las piernas pedaleando en el aire
SPECS.bicicleta = {
  equipo: { tipo: 'corporal' }, musculos: [['oblicuos'], ['abs_sup', 'abs_inf']], tempo: { con: 0.8, arriba: 0.2, exc: 0.8, abajo: 0.2 },
  cuerpo(p, M) { const t = tumbado(M, SUELO), q = suave(p); return { pelvis: t.pelvis, pitch: t.pitch + 14, curva: 24, cabeza: 12, giro: lerp(-30, 30, q) }; },
  // ronda 3 #205: yemas de los dedos detrás de las orejas y codos abiertos (siguen el giro del tronco), sin tirar del cuello
  manos(p, A) {
    const r = {}, x = enPecho(A, V(1, 0, 0));
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const g = A.cabezaC.clone().addScaledVector(x, s * (A.cabezaR + 0.035)).addScaledVector(A.nPecho, -0.03).addScaledVector(A.uPecho, -0.02);
      r[k] = mano(g, A.nPecho.clone().negate().addScaledVector(x, -s * 0.4), x.clone().multiplyScalar(-s), x.clone().multiplyScalar(s).addScaledVector(A.uPecho, 0.2).addScaledVector(A.nPecho, 0.2), 0.3);
    }
    return r;
  },
  piernas(p, A, M) {
    const q = suave(p), pl = (k, a) => piernaTumbado(A, M, k, lerp(25, 78, a), lerp(0.25, 0, a), 1); // a = 1 rodilla al pecho
    return juntar(pl('L', q), pl('R', 1 - q));
  },
  props: mat(-0.25), pies: [], vistas: VSUELO, rom: []
};

// crunch inverso: las rodillas suben hacia el pecho despegando la pelvis del suelo
SPECS.crunchInverso = {
  equipo: { tipo: 'corporal' }, musculos: [['abs_inf'], ['abs_sup']], tempo: { con: 1, arriba: 0.4, exc: 1.6, abajo: 0.3 },
  cuerpo(p, M) { const t = tumbado(M, SUELO), q = suave(p); return { pelvis: t.pelvis.clone().add(V(0, 0.09 * q, -0.06 * q)), pitch: t.pitch - lerp(0, 24, q), curva: lerp(0, 24, q), cabeza: 4 }; }, // ronda 3 #209: los glúteos se despegan del suelo
  manos(p, A, M = this.M) { return { L: manoEnSuelo(A, M, 'L', V(0.14, 0, 1), SUELO), R: manoEnSuelo(A, M, 'R', V(-0.14, 0, 1), SUELO) }; }, // v255: palmas en el suelo (lo atravesaban)
  piernas(p, A, M) { const q = suave(p), f = lerp(72, 118, q); return juntar(piernaTumbado(A, M, 'L', f, -0.3, 1, 'bisectriz'), piernaTumbado(A, M, 'R', f, -0.3, 1, 'bisectriz')); }, // rodillas al pecho, talones cerca de los glúteos
  props: mat(-0.25), pies: [], vistas: VSUELO, rom: []
};

// dead bug: brazos al techo y piernas en mesa; se estiran el brazo derecho y la pierna izquierda
SPECS.deadBug = {
  equipo: { tipo: 'corporal' }, musculos: [['abs_sup', 'abs_inf'], ['oblicuos']], tempo: { con: 1.4, arriba: 0.5, exc: 1.4, abajo: 0.4 },
  cuerpo(p, M) { const t = tumbado(M, SUELO); return { pelvis: t.pelvis, pitch: t.pitch, curva: 2, cabeza: 6 }; },
  manos(p, A) {
    const q = suave(p), arr = V(0.08, 0.05, 1), atras = V(0.15, 0.97, 0.18);
    const L = brazosP(this, A, arr, arr, V(-1, 0, 0), { cierre: 0.3 }).L, d = arr.clone().lerp(atras, q);
    return { L, R: brazosP(this, A, d, d, V(-1, 0, 0), { cierre: 0.3 }).R };
  },
  piernas(p, A, M) { const q = suave(p); return juntar(piernaTumbado(A, M, 'L', lerp(88, 14, q), lerp(0, 0.04, q), 1), piernaTumbado(A, M, 'R', 88, 0, 1)); },
  props: mat(-0.25), pies: [], vistas: VSUELO, rom: []
};

/* =====================================================================
   CRUNCH EN POLEA (de rodillas) Y EN MÁQUINA
   ===================================================================== */
SPECS.crunchPolea = conPila({
  musculos: [['abs_sup'], ['oblicuos']], tempo: { con: 1, arriba: 0.4, exc: 1.6, abajo: 0.3 },
  cuerpo(p, M) {
    const q = suave(p), kn = V(0, 0.07, 0), th = lerp(14, 22, q) * RAD;
    const hy = kn.y + M.muslo * Math.cos(th), hz = kn.z + M.muslo * Math.sin(th), pitch = lerp(18, 62, q);
    return { pelvis: pelvisDe(M, hy, hz, pitch), pitch, curva: lerp(0, 32, q), cabeza: lerp(5, 18, q) };
  },
  manos(p, A) {
    const r = {}, x = enPecho(A, V(1, 0, 0));
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const g = A.cabezaC.clone().addScaledVector(x, s * 0.2).addScaledVector(A.uPecho, -0.06).addScaledVector(A.nPecho, 0.13);
      r[k] = mano(g, A.uPecho.clone(), x.clone().multiplyScalar(-s), A.nPecho.clone().addScaledVector(A.uPecho, -0.8).addScaledVector(x, s * 0.4));
    }
    return r;
  },
  // ronda 5: el nudo de la cuerda queda en la línea cabeza → polea (por encima de la frente), no debajo de la cabeza: al
  // encogerse, el cable subía desde debajo de la barbilla y atravesaba la cabeza
  enganche(p, A) { const c = A.cabezaC; return c.clone().addScaledVector(this._polea1.clone().sub(c).normalize(), A.cabezaR + 0.15); },
  puntoCable(p, A) { return this.enganche(p, A); },
  partes(mats) { return [cuerda(mats, (p, A) => this.enganche(p, A))]; },
  piernas(p, A, M) {
    const r = { pie: {}, rodilla: { L: n(0.1, -0.5, 1), R: n(-0.1, -0.5, 1) } };
    for (const [k, s] of [['L', 1], ['R', -1]]) r.pie[k] = pieA(V(s * 0.13, 0.065, -M.tibia * 0.96), n(0, -0.15, -1), n(0, -1, 0.15));
    return r;
  },
  props: mat(-0.1), pies: [], vistas: { lado: { az: 90, el: 12 }, frente: { az: 35, el: 18 }, atras: { az: 200, el: 22 }, arriba: { az: 60, el: 60 } },
  rom: []
}, 0, 1.3, V(0, 2.05, 1.15)); // ronda 3 #194: la máquina más lejos → el tronco no choca con la columna al flexionarse

SPECS.crunchMaquina = conPila({
  musculos: [['abs_sup'], ['oblicuos']], tempo: { con: 1, arriba: 0.4, exc: 1.6, abajo: 0.3 },
  cuerpo(p, M) { const q = suave(p); return { pelvis: sentado(M, 0.48), pitch: lerp(-4, 22, q), curva: lerp(0, 28, q), cabeza: lerp(2, 14, q) }; },
  // v255: un yugo detrás de la nuca con un brazo a cada lado y un asa horizontal por encima del hombro (antes eran dos mangos sueltos en el
  // aire y la muñeca iba a 90°). Todo gira con el tronco. Medidas en el marco del pecho, desde el centro de los hombros
  asa(A, s) { return V(s * (Math.abs(A.hombro.L.x) + 0.015), 0.17, 0.1); },
  enYugo(A, v) { return A.hombroM.clone().add(v.clone().applyQuaternion(A.qPecho)); },
  manos(p, A) {
    const r = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(this.enYugo(A, this.asa(A, s)), enPecho(A, V(0, 1, 0.1)), enPecho(A, V(0, -0.1, 1)), enPecho(A, V(s * 0.35, -1, 0.7)));
    return r;
  },
  puntoCable(p, A) { return this.enYugo(A, V(0, 0.17, -0.2)); },
  partes(mats, A0) {
    const g = new THREE.Group(), xB = Math.abs(A0.hombro.L.x) + 0.095;
    g.add(apoyo(caja(mats, 'marco', xB * 2 + 0.035, 0.035, 0.035, 0, 0.17, -0.2, 0.01)));
    for (const s of [1, -1]) {
      g.add(apoyo(caja(mats, 'marco', 0.03, 0.035, 0.335, s * xB, 0.17, -0.05, 0.01)));
      const t = apoyo(new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.15, 16), mats.acero)); t.rotation.z = Math.PI / 2; t.position.set(s * (xB - 0.075), 0.17, 0.1); g.add(t);
    }
    return [{ obj: g, upd: (p, A) => { g.position.copy(A.hombroM); g.quaternion.copy(A.qPecho); } }];
  },
  piernas(p, A, M) { const z = A.caderaM.z + M.muslo * 0.95; return { pie: { L: pie(0.17, z, n(0.1, 0, 1)), R: pie(-0.17, z, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 1, 0.5), R: n(-0.1, 1, 0.5) } }; },
  props(mats, A0, M) {
    const g = new THREE.Group();
    g.add(apoyo(caja(mats, 'tapiz', 0.36, 0.07, 0.36, 0, 0.48 - 0.035, A0.caderaM.z + 0.04, 0.025)));
    g.add(respaldo(mats, A0, M, { ancho: 0.32, hasta: 0.05 }));
    g.add(caja(mats, 'marco', 0.08, 0.41, 0.08, 0, 0.205, A0.caderaM.z));
    g.add(caja(mats, 'marco', 0.45, 0.04, 0.6, 0, 0.02, A0.caderaM.z - 0.1));
    return g;
  },
  pies: PIES, vistas: { lado: { az: 90, el: 10 }, frente: { az: 30, el: 14 }, atras: { az: 190, el: 18 }, arriba: { az: 50, el: 55 } }, rom: []
}, 0, -0.85, V(0, 2.2, -0.5));

/* =====================================================================
   PLANCHAS
   ===================================================================== */
// plancha sobre antebrazos: cuerpo recto de los tobillos a los hombros (respiración suave)
SPECS.plancha = {
  equipo: { tipo: 'corporal' }, musculos: [['abs_sup', 'abs_inf'], ['oblicuos']], tempo: MANTENER,
  geo(p, M) {
    const Lb = M.pierna + Math.hypot(M.hombro.y - M.cadera.y, M.hombro.z - M.cadera.z) - 0.02, yT = altoPuntillas(M, 98, SUELO);
    const y = SUELO + 0.05 + M.largos.L[0] + 0.12, th = Math.asin(Math.min(0.99, (y - yT) / Lb));
    return { th, zS: Lb * Math.cos(th) - 0.6, y, yT };
  },
  cuerpo(p, M) {
    const g = this.geo(p, M), pitch = 90 - g.th / RAD - Math.atan2(M.hombro.z - M.cadera.z, M.hombro.y - M.cadera.y) / RAD;
    const off = V(0, M.hombro.y, M.hombro.z).applyQuaternion(qX(pitch));
    return { pelvis: V(0, g.y - off.y, g.zS - off.z), pitch, curva: lerp(-1, 2, suave(p)), cabeza: -16 };
  },
  manos(p, A, M) {
    const g = this.geo(0, M), r = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * 0.16, SUELO + 0.035, g.zS + 0.27), n(-s * 0.1, 0, 1), V(0, -1, 0), V(s * 0.2, -1, -0.3), 0.35);
    return r;
  },
  piernas(p, A, M) {
    const g = this.geo(p, M), r = { pie: {}, rodilla: { L: V(0, -1, 0), R: V(0, -1, 0) } };
    for (const [k, s] of [['L', 1], ['R', -1]]) r.pie[k] = enPuntillas(M, s * 0.1, -0.6, 98, SUELO);
    return r;
  },
  props: mat(-0.2), pies: [], vistas: { lado: { az: 90, el: 12 }, frente: { az: 30, el: 18 }, atras: { az: 210, el: 25 }, arriba: { az: 60, el: 60 } }, rom: []
};

// plancha lateral sobre el antebrazo derecho: el cuerpo de lado (cabeza hacia −x), la cadera sube y baja un poco
SPECS.planchaLateral = {
  equipo: { tipo: 'corporal' }, musculos: [['oblicuos'], ['abs_sup']], tempo: MANTENER, lineas: [],
  rot(r, v) { const c = Math.cos(r * RAD), s = Math.sin(r * RAD); return V(v.x * c - v.y * s, v.x * s + v.y * c, v.z); },
  base(M) { return V(0, SUELO + 0.05 + M.largos.R[0] + 0.01, 0); }, // hombro derecho sobre el codo
  pelvisCon(r, M) { return this.base(M).sub(this.rot(r, V(-Math.abs(M.hombro.x), M.hombro.y, M.hombro.z))); },
  tobillos(r, M) {
    const pe = this.pelvisCon(r, M), d = this.rot(r, V(0, -1, 0)), L = largoPierna(M), o = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) o[k] = pe.clone().add(this.rot(r, V(s * Math.abs(M.cadera.x), M.cadera.y, M.cadera.z))).addScaledVector(d, L);
    return o;
  },
  r1(M) { if (this._r1 && this._r1.M === M) return this._r1.v; let best = 70, err = 9; for (let r = 50; r <= 89; r += 0.25) { const e = Math.abs(this.tobillos(r, M).R.y - (SUELO + 0.07)); if (e < err) { err = e; best = r; } } this._r1 = { M, v: best }; return best; },
  cuerpo(p, M) { const r = this.r1(M) - 6 * (1 - suave(p)); return { pelvis: this.pelvisCon(r, M), pitch: 0, roll: r, curva: 0, cabeza: 0 }; },
  manos(p, A, M) {
    // v255: el antebrazo y la palma apoyados (los dedos atravesaban la esterilla)
    const sh = A.hombro.R, R = mano(V(sh.x, SUELO + 0.001, sh.z + M.largos.R[1] * 0.985 + M.mano), V(0, 0, 1), V(0, -1, 0), V(0, -1, -0.3), -1);
    return { R, L: manosLibres(this, A, 'cintura').L };
  },
  piernas(p, A, M) {
    const r = this.r1(M), t = this.tobillos(r, M), up = this.rot(r, V(0, 1, 0)), res = { pie: {}, rodilla: { L: V(0, 0, 1), R: V(0, 0, 1) } };
    for (const k of ['L', 'R']) res.pie[k] = pieA(t[k], V(0, 0, 1), up);
    return res;
  },
  props(mats) { const g = new THREE.Group(), e = apoyo(esterilla(mats, 0)); e.rotation.y = Math.PI / 2; e.position.x = 0.75; g.add(e); return g; },
  pies: [], vistas: { lado: { az: 0, el: 10 }, frente: { az: 35, el: 18 }, atras: { az: 180, el: 22 }, arriba: { az: 0, el: 65 } }, rom: []
};

/* =====================================================================
   ELEVACIONES DE PIERNAS (colgado y en banco)
   ===================================================================== */
SPECS.elevacionPiernasColgado = (() => {
  const D = SPECS.dominadas;
  return Object.assign(Object.create(D), {
    musculos: [['abs_inf'], ['abs_sup']], tempo: { con: 1.1, arriba: 0.4, exc: 1.7, abajo: 0.4 },
    cuerpo(p, M) { const c = D.cuerpo.call(this, 0, M); const q = suave(p); c.curva = lerp(0, 30, q); c.pitch -= lerp(0, 14, q); return c; }, // ronda 3 #199: más flexión de columna (la pelvis bascula hacia arriba)
    manos(p, A, M) { return D.manos.call(this, 0, A, M); },
    piernas(p, A, M) {
      const q = suave(p), a = lerp(4, 92, q) * RAD, d = V(0, -Math.cos(a), Math.sin(a)), L = largoPierna(M), r = { pie: {}, rodilla: {} };
      for (const [k, s] of [['L', 1], ['R', -1]]) { r.pie[k] = pieA(A.cadera[k].clone().add(V(s * 0.01, 0, 0)).addScaledVector(d, L * 0.98), V(0, Math.sin(a), Math.cos(a)), V(0, Math.cos(a), -Math.sin(a))); r.rodilla[k] = V(0, Math.sin(a), Math.cos(a)); }
      return r;
    },
    rom: []
  });
})();

SPECS.elevacionPiernasBanco = {
  equipo: { tipo: 'corporal' }, musculos: [['abs_inf'], ['abs_sup']], tempo: { con: 1.1, arriba: 0.4, exc: 1.8, abajo: 0.3 },
  cuerpo(p, M) { const t = tumbado(M, 0.44), q = suave(p), w = suave(Math.max(0, (p - 0.45) / 0.55)); return { pelvis: t.pelvis.clone().add(V(0, 0.08 * w, -0.05 * w)), pitch: t.pitch - lerp(0, 20, w), curva: lerp(0, 22, q), cabeza: lerp(4, 10, q) }; }, // ronda 3 #200: al final la pelvis bascula y los glúteos se despegan del banco
  manos(p, A) {
    const r = {}, z = A.cabezaC.z - 0.04;
    for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * 0.165, 0.42, z), n(-s * 0.3, -1, 0), V(-s, 0, 0), V(s * 0.6, 1, 0.3));
    return r;
  },
  piernas(p, A, M) {
    const q = suave(p), a = lerp(10, 96, q) * RAD, d = V(0, Math.sin(a), Math.cos(a)), L = largoPierna(M), r = { pie: {}, rodilla: {} };
    for (const [k, s] of [['L', 1], ['R', -1]]) { r.pie[k] = pieRelajado(A.cadera[k].clone().addScaledVector(d, L * 0.98), V(0, Math.cos(a), -Math.sin(a)), d); r.rodilla[k] = n(s * 0.05, Math.cos(a), -Math.sin(a)); }
    return r;
  },
  props(mats) { const g = new THREE.Group(); const b = banco(mats, 1.22); b.position.z = -0.12; b.children[0].userData.apoyo = true; g.add(b); return g; },
  pies: [], vistas: VISTAS.tumbado, rom: []
};

/* =====================================================================
   RUEDA ABDOMINAL: de rodillas, la rueda rueda hacia delante con los brazos rectos
   ===================================================================== */
SPECS.ruedaAbdominal = {
  equipo: { tipo: 'corporal' }, musculos: [['abs_sup', 'abs_inf'], ['dorsal']], tempo: { con: 1.2, arriba: 0.3, exc: 1.8, abajo: 0.4 },
  RUEDA: 0.09,
  // ronda 3 #201: rueda DE PIE, apoyado en las PUNTAS de los pies con las piernas rectas (no de rodillas). La pierna gira sobre
  // el tobillo: estirado (p = 0) el cuerpo queda casi horizontal; recogido (p = 1) la cadera sube en «V» invertida.
  geo(p, M) {
    const q = suave(p), th = lerp(66, 30, q) * RAD, beta = lerp(16, 74, q) * RAD, tob = V(0, altoPuntillas(M, 98, SUELO), 0), Lp = largoPierna(M) * 0.99;
    const hy = tob.y + Lp * Math.cos(th), hz = tob.z + Lp * Math.sin(th), alc = M.alc(171), yW = SUELO + this.RUEDA;
    let best = 60, err = 9, S = null;
    for (let pt = 20; pt <= 140; pt += 0.5) {
      const pe = pelvisDe(M, hy, hz, pt), s = pe.clone().add(V(0, M.hombro.y, M.hombro.z).applyQuaternion(qX(pt)));
      const e = Math.abs(s.y - yW - alc * Math.sin(beta)); if (e < err) { err = e; best = pt; S = s; }
    }
    const dy = S.y - yW;
    return { pitch: best, pelvis: pelvisDe(M, hy, hz, best), W: V(0, yW, S.z + Math.sqrt(Math.max(0, alc * alc - dy * dy))), tob };
  },
  cuerpo(p, M) { const g = this.geo(p, M); return { pelvis: g.pelvis, pitch: g.pitch, curva: lerp(-2, 8, suave(p)), cabeza: -8 }; },
  manos(p, A, M) {
    const g = this.geo(p, M), r = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) { const gr = V(s * 0.16, g.W.y, g.W.z), d = gr.clone().sub(A.hombro[k]).normalize(); r[k] = mano(gr, d, V(0, -1, 0).addScaledVector(d, d.y), V(s * 0.3, 1, -0.2)); }
    return r;
  },
  piernas(p, A, M) {
    const g = this.geo(p, M), r = { pie: {}, rodilla: { L: V(0, -1, 0.2), R: V(0, -1, 0.2) } };
    for (const [k, s] of [['L', 1], ['R', -1]]) r.pie[k] = enPuntillas(M, s * 0.1, g.tob.z, 98, SUELO);
    return r;
  },
  partes(mats) {
    const g = new THREE.Group(), R = this.RUEDA;
    const w = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.07, 28), mats.tapiz); w.rotation.z = Math.PI / 2; g.add(w);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 12), mats.acero); h.rotation.z = Math.PI / 2; g.add(h);
    return [{ obj: g, upd: (p, A, ag) => { const c = centro(ag); g.position.set(0, c.y, c.z); w.rotation.x = c.z / R; } }];
  },
  props: mat(0.55), pies: [], vistas: { lado: { az: 90, el: 12 }, frente: { az: 35, el: 18 }, atras: { az: 210, el: 25 }, arriba: { az: 60, el: 60 } }, rom: []
};

/* =====================================================================
   ROTACIONES: russian twist, leñador, pallof press
   ===================================================================== */
function twist(o = {}) {
  const sp = {
    equipo: o.disco ? { tipo: 'disco' } : { tipo: 'corporal' }, musculos: [['oblicuos'], ['abs_sup']], tempo: { con: 0.8, arriba: 0.15, exc: 0.8, abajo: 0.15 },
    cuerpo(p, M) { return { pelvis: sentado(M, SUELO), pitch: -38, curva: 10, cabeza: 6, giro: lerp(-34, 34, suave(p)) }; },
    centro(A) { return A.frente(0.02, 0.24); },
    manos(p, A) {
      const c = this.centro(A), x = enPecho(A, V(1, 0, 0)), r = {}, sep = o.disco ? 0.1 : 0.03;
      for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(c.clone().addScaledVector(x, s * sep), A.nPecho.clone().addScaledVector(x, -s * 0.5), x.clone().multiplyScalar(-s), x.clone().multiplyScalar(s).addScaledVector(A.uPecho, -1));
      return r;
    },
    piernas(p, A, M) { const z = A.caderaM.z + 0.52; return { pie: { L: pie(0.13, z, n(0.1, 0, 1), 0.085 + SUELO + 0.02), R: pie(-0.13, z, n(-0.1, 0, 1), 0.085 + SUELO + 0.02) }, rodilla: { L: n(0.1, 1, 0.3), R: n(-0.1, 1, 0.3) } }; },
    props: mat(0.1), pies: [], vistas: { lado: { az: 70, el: 14 }, frente: { az: 15, el: 20 }, atras: { az: 200, el: 25 }, arriba: { az: 60, el: 60 } }, rom: []
  };
  if (o.disco) sp.barra = function (p, A) { return { pos: this.centro(A), eje: A.nPecho.clone() }; };
  return sp;
}
SPECS.russianTwist = twist();
SPECS.russianTwistDisco = twist({ disco: true });

// leñador en polea alta: de arriba (derecha) a abajo (izquierda) girando el tronco, brazos casi rectos
SPECS.lenador = conPila({
  musculos: [['oblicuos'], ['abs_sup']], tempo: { con: 0.9, arriba: 0.3, exc: 1.5, abajo: 0.3 }, lineas: [],
  // v252: las dos manos en el MISMO maneral y los brazos casi rectos en todo el arco (antes el punto final quedaba pegado al
  // abdomen: codos a 90°, manos cruzadas y, con brazos cortos, el maneral dentro del antebrazo). El centro del maneral va de
  // arriba a la derecha a la cadera izquierda, a la distancia en que el brazo más lejano queda a ~160°
  P(p, A) {
    const q = suave(p), D = V(lerp(-0.51, 0.59, q), lerp(0.26, -0.7, q), lerp(0.82, 0.4, q)).normalize(), L = this.M.alc(168);
    const R = ['L', 'R'].map((k) => { const w = A.hombroM.clone().sub(A.hombro[k]), b = D.dot(w); return -b + Math.sqrt(Math.max(0, b * b - w.lengthSq() + L * L)); });
    return A.hombroM.clone().addScaledVector(D, -0.02 * Math.log(Math.exp(-R[0] / 0.02) + Math.exp(-R[1] / 0.02))); // el menor de los dos, sin quiebre
  },
  cuerpo(p, M) { const q = suave(p); return { pelvis: dePie(M, lerp(4, 20, q), lerp(10, 28, q)), pitch: lerp(4, 20, q), giro: lerp(-34, 38, q), roll: lerp(-6, 5, q), curva: lerp(0, 8, q), cabeza: 0 }; },
  manos(p, A) {
    const P = this.P(p, A), d = P.clone().sub(A.hombroM).normalize(), palma = V(0, -1, -0.4).addScaledVector(d, 0.3), eje = d.clone().cross(palma).normalize(), r = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(P.clone().addScaledVector(eje, s * 0.047), d, palma, V(s * 0.7, -0.7, -0.1));
    return r;
  },
  puntoCable(p, A) { return centro(this.manos(p, A)); },
  partes(mats) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.21, 12), mats.acero); return [{ obj: m, upd: (p, A, ag) => { m.position.copy(centro(ag)); m.quaternion.setFromUnitVectors(V(0, 1, 0), ag.R.eje); } }]; },
  piernas() { return { pie: { L: pie(0.24, 0, n(0.3, 0, 1)), R: pie(-0.24, 0, n(-0.3, 0, 1)) }, rodilla: { L: n(0.3, 0, 1), R: n(-0.3, 0, 1) } }; },
  pies: PIES, vistas: { lado: { az: 40, el: 12 }, frente: { az: 0, el: 12 }, atras: { az: 180, el: 18 }, arriba: { az: 30, el: 60 } }, rom: []
}, -1.0, 0.15, V(-0.78, 2.0, 0.22));

// pallof press: de lado a la polea, las manos empujan desde el pecho al frente resistiendo el giro
SPECS.pallof = conPila({
  musculos: [['oblicuos'], ['abs_sup']], tempo: { con: 1, arriba: 1, exc: 1, abajo: 0.4 }, lineas: [],
  cuerpo(p, M) { return { pelvis: dePie(M, 2, 16), pitch: 2, curva: -2, cabeza: 0 }; },
  P(p, A) { const q = suave(p), sh = A.hombroM; return V(0, sh.y - lerp(0.14, 0.1, q), sh.z + lerp(0.23, 0.46, q)); },
  manos(p, A) {
    const P = this.P(p, A), r = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(P.clone().add(V(s * 0.025, 0, 0)), n(0, 0.3, 1), V(-s, 0, 0), V(s * 0.5, -1, -0.3));
    return r;
  },
  puntoCable(p, A) { return centro(this.manos(p, A)); },
  partes(mats) { return mangos(mats, ['R'], 0.12); },
  piernas() { return { pie: { L: pie(0.22, 0, n(0.15, 0, 1)), R: pie(-0.22, 0, n(-0.15, 0, 1)) }, rodilla: { L: n(0.2, 0, 1), R: n(-0.2, 0, 1) } }; },
  pies: PIES, vistas: { lado: { az: 90, el: 12 }, frente: { az: 0, el: 12 }, atras: { az: 180, el: 18 }, arriba: { az: 30, el: 60 } }, rom: []
}, -1.1, 0.35, V(-0.88, 1.2, 0.35));

/* =====================================================================
   ELEVACIONES EN Y (deltoide posterior / trapecio medio): inclinado, los brazos rectos suben en Y
   ===================================================================== */
SPECS.elevacionesY = {
  equipo: { tipo: 'mancuernas' }, musculos: [['trap_med', 'delt_post'], ['romboides']], tempo: TEMPO.aislado,
  cuerpo(p, M) { return SPECS.pajaros.cuerpo.call(this, p, M); },
  manos(p, A) {
    const q = suave(p), c = Math.cos(70 * RAD), s = Math.sin(70 * RAD);
    const d = V(0.12, -c, s).lerp(V(0.55, 0.82, 0.12), q);
    return brazosP(this, A, d, d, V(-1, 0, 0).lerp(V(-0.2, 0, 1), q), { cierre: 1 });
  },
  piernas(p, A, M) { return SPECS.pajaros.piernas.call(this, p, A, M); },
  pies: PIES, vistas: SPECS.pajaros.vistas, rom: [{ art: 'codo', lado: 'L', p0: [150, 180], p1: [150, 180] }, { art: 'codo', lado: 'R', p0: [150, 180], p1: [150, 180] }]
};
