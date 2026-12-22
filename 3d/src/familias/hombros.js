// LODE · familias de HOMBROS (v207): press por encima de la cabeza (barra, Smith, mancuernas, Arnold, máquina, tras nuca),
// elevaciones laterales y frontales, pájaros, pec deck inverso, face pull y remo al mentón. p = 0 abajo … 1 contraído.
import * as THREE from 'three';
import {
  SPECS, V, n, lerp, suave, mano, pie, mir, enPecho, brazosP, manosFueraMuslos, centro, fueraDelTronco, sentado, alturaBloqueo, anclasEn, colgando,
  caja, smith, polea, columnaPolea, VISTAS, TEMPO, apoyo, respaldo, pechera, dePie, caderaRod, pelvisDe, manosLibres, anchoFijo
} from '../biblioteca.js';
import { soportePolea, mangos, maneralD, barraCorta, cuerda, brazoMaquina, yugo, leva, aColumna } from '../agarres.js';
const RAD = Math.PI / 180;
const PIES = [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]];
const Z1 = new THREE.Vector3(0, 0, 1);
const codosROM = (a, b, k = ['L', 'R']) => k.map((l) => ({ art: 'codo', lado: l, p0: a, p1: b }));

function conPila(sp, xPila, zPila, polea1) {
  sp.equipo = { tipo: 'pila' }; sp.pila = V(xPila, 0, zPila); sp._polea1 = polea1;
  sp.cables = sp.cables || function (p, A, M) { return [[this.puntoCable(p, A, M), this._polea1.clone(), V(xPila, 2.23, zPila), null]]; };
  sp.subida = function (p, A, M) { return Math.abs(this.puntoCable(p, A, M).distanceTo(this._polea1) - this.puntoCable(0, anclasEn(this, 0), M).distanceTo(this._polea1)) * (this.ratio || 1); };
  const props = sp.props;
  sp.props = function (mats, A0, M) { const g = props ? props.call(this, mats, A0, M) : new THREE.Group(); g.add(columnaPolea(mats, zPila, 2.2, xPila), soportePolea(mats, this._polea1, zPila, xPila)); return g; };
  return sp;
}
// banco de hombro: asiento y respaldo vertical
function bancoHombro(mats, A0, M) {
  const g = new THREE.Group();
  g.add(apoyo(caja(mats, 'tapiz', 0.32, 0.07, 0.34, 0, 0.48 - 0.035, A0.caderaM.z + 0.06, 0.025)));
  g.add(respaldo(mats, A0, M, { ancho: 0.3, hasta: 0.25 }));
  g.add(caja(mats, 'marco', 0.08, 0.41, 0.08, 0, 0.205, A0.caderaM.z));
  g.add(caja(mats, 'marco', 0.42, 0.04, 0.7, 0, 0.02, A0.caderaM.z - 0.1));
  return g;
}
const piernasSentado = (A, M) => { const z = A.caderaM.z + M.muslo * 0.95; return { pie: { L: pie(0.2, z, n(0.15, 0, 1)), R: pie(-0.2, z, n(-0.15, 0, 1)) }, rodilla: { L: n(0.15, 1, 0.5), R: n(-0.15, 1, 0.5) } }; };
const piernasPie = (sep = 0.14) => ({ pie: { L: pie(sep, 0, n(0.1, 0, 1)), R: pie(-sep, 0, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } });

/* =====================================================================
   PRESS POR ENCIMA DE LA CABEZA
   ===================================================================== */
function press(o = {}) {
  const sent = !!o.sentado;
  const sp = {
    equipo: o.manc ? { tipo: 'mancuernas' } : { tipo: 'barra' },
    musculos: [['delt_ant', 'delt_lat'], ['triceps'], ['trap_sup']], tempo: { con: 1, arriba: 0.3, exc: 1.7, abajo: 0.3 },
    cuerpo(p, M) {
      if (sent) return { pelvis: sentado(M, 0.48, 0), pitch: -4, curva: -2, cabeza: o.trasNuca ? 12 * (1 - p) : 0 };
      return { pelvis: dePie(M, -2, 6), pitch: -2, curva: -3, cabeza: 0 };
    },
    ancho(A) { return Math.abs(A.hombro.L.x) * (o.manc ? 1.35 : 1.6); },
    puntos(A) {
      const sh = A.hombroM, x = this.ancho(A);
      const M = this.M, abajo = o.trasNuca ? A.detras(A.dyHombro + 0.1, 0.03) : o.manc ? V(0, sh.y + M.antebrazo * 0.72, sh.z + 0.05) : A.frente(A.dyHombro + 0.16, 0.06);
      if (o.smith) { abajo.z = Math.max(sh.z + 0.16, A.cabezaC.z + A.cabezaR + 0.045); } // ronda 3: la guía del Smith pasa por delante de la cara
      const zTop = o.smith ? abajo.z : sh.z - 0.01;
      let yTop = 9;
      for (const [k, s] of [['L', 1], ['R', -1]]) { const mn = mano(V(0, 0, 0), n(0, 1, -0.05), n(0, 0.1, 1), V(1, 0, 0)); yTop = Math.min(yTop, alturaBloqueo(this, k, A.hombro[k], mn, s * (o.manc ? x * 0.75 : x), zTop, 170)); }
      return { abajo, arriba: V(0, yTop, zTop) };
    },
    tray(p, A) {
      const { abajo, arriba } = this.puntos(A), q = suave(p);
      const pos = V(0, lerp(abajo.y, arriba.y, p), lerp(abajo.z, arriba.z, q));
      if (!o.manc && !o.smith) { // la barra rodea la cara (por delante o, tras nuca, por detrás)
        // ronda 3: holgura continua (círculo alrededor de la cabeza prolongado por su tangente) → sin saltos de la barra al pasar la frente
        const c = A.cabezaC, rr = A.cabezaR + 0.035, dy = pos.y - c.y, a0 = 0.7 * rr, z0 = Math.sqrt(rr * rr - a0 * a0), m = a0 / z0;
        const ad = Math.abs(dy), d = ad <= a0 ? Math.sqrt(rr * rr - dy * dy) : z0 - m * (ad - a0);
        const dp = A.cabezaSale ? A.cabezaSale(dy, o.trasNuca ? -1 : 1) + 0.035 : -9;   // v248: barbilla y nuca reales
        const dd = Math.max(d, dp);
        { if (o.trasNuca) pos.z = Math.min(pos.z, c.z - dd); else pos.z = Math.max(pos.z, c.z + dd); }
      }
      return { pos, eje: V(1, 0, 0) };
    },
    manos(p, A) {
      const b = this.tray(p, A).pos, x = this.ancho(A), r = {}, q = suave(p);
      for (const [k, s] of [['L', 1], ['R', -1]]) {
        if (o.arnold) {
          // Arnold: abajo las palmas miran a la cara con las manos juntas delante; giran hasta mirar al frente arriba
          const xx = s * lerp(0.15, Math.max(x * 0.75, 0.19), Math.sqrt(q)), zz = lerp(A.hombroM.z + 0.24, b.z, q * q * q); // v248: delante de la cara hasta que ya pasaron su altura
          const palma = n(-s * Math.sin(q * Math.PI), 0.1, -Math.cos(q * Math.PI));
          r[k] = mano(V(xx, b.y, zz), n(0, 1, -0.05), palma, n(s * lerp(0.2, 0.8, q), -1, lerp(0.8, 0.2, q)));
          continue;
        }
        // v248: arriba las mancuernas nunca más juntas que ~19 cm del centro (hombros estrechos: los discos tocaban la cabeza)
        const xx = o.manc ? s * lerp(Math.abs(A.hombro.L.x) + this.M.brazo * 0.85, Math.max(x * 0.75, 0.19), Math.pow(q, 1.8)) : s * x; // v255: se juntan al final; a mitad del recorrido el antebrazo iba inclinado 50°
        // ronda 3: codos debajo de las muñecas (antebrazo vertical): con mancuernas el codo sale hacia fuera; con barra, abajo y algo adelantado
        r[k] = mano(V(xx, b.y, b.z), n(0, 1, -0.05), n(0, 0.1, 1), o.manc ? n(s * 1, -0.45, 0.25) : n(s * 0.6, -1, o.trasNuca ? -0.3 : 0.45));
      }
      return r;
    },
    piernas(p, A, M) { return sent ? piernasSentado(A, M) : piernasPie(0.15); },
    props(mats, A0, M) {
      const g = sent ? bancoHombro(mats, A0, M) : new THREE.Group();
      if (o.smith) g.add(smith(mats, this.tray(0, A0).pos.z));
      return g;
    },
    pies: PIES, vistas: sent ? VISTAS.sentado : VISTAS.pie, rom: codosROM([25, 110], [150, 180])
  };
  if (!o.manc) sp.barra = function (p, A) { return this.tray(p, A); };
  return sp;
}
SPECS.pressMilitar = press();
SPECS.pressMilitarSentado = press({ sentado: true });
SPECS.pressMilitarSmith = press({ sentado: true, smith: true });
SPECS.pressTrasNuca = press({ sentado: true, trasNuca: true });
SPECS.pressHombrosMancuernas = press({ sentado: true, manc: true });
SPECS.pressMilitarMancuernas = press({ manc: true });
SPECS.pressArnold = press({ sentado: true, manc: true, arnold: true });

// press de hombros en máquina: mangos con dos palancas desde detrás de los hombros
SPECS.pressHombrosMaquina = conPila(Object.assign(press({ sentado: true, manc: true }), {
  equipo: undefined,
  puntoCable(p, A) { return centro(this.manos(p, A)).add(V(0, 0.15, -0.35)); },
  props(mats, A0, M) { const g = bancoHombro(mats, A0, M), h = A0.hombro.L, y = h.y - 0.1, z = h.z - 0.42; g.add(caja(mats, 'marco', (h.x + 0.22) * 2 + 0.06, 0.06, 0.06, 0, y, z), ...aColumna(mats, y, z, -0.85)); return g; }, // v260: travesaño de los ejes, unido a la columna
  partes(mats, A0, M) {
    const r = mangos(mats, ['L', 'R'], 0.14);
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      r.push(brazoMaquina(mats, A0.hombro[k].clone().add(V(s * 0.22, -0.1, -0.35)), k, V(s * 0.09, 0, 0), 0.14));
    }
    r.push(yugo(mats, r.slice(2, 4), 0.06));
    return r;
  }
}), 0, -0.85, V(0, 2.2, -0.5));

/* =====================================================================
   ELEVACIONES
   ===================================================================== */
// laterales: los brazos casi rectos suben por los lados hasta la horizontal, el meñique algo alto
function laterales(o = {}) {
  const sp = {
    equipo: { tipo: 'mancuernas' }, musculos: [['delt_lat'], ['trap_sup']], tempo: TEMPO.aislado,
    cuerpo(p, M) { return o.sentado ? { pelvis: sentado(M, 0.48), pitch: 4, curva: -2, cabeza: 0 } : { pelvis: dePie(M, 6, 8), pitch: 6, curva: -2, cabeza: -2 }; },
    manos(p, A) {
      const q = suave(p);
      const dB = V(lerp(0.2, 1, q), lerp(-1, 0.02, q), lerp(0.1, 0.12, q)), dA = V(lerp(0.15, 0.95, q), lerp(-1, -0.05, q), lerp(0.25, 0.3, q));
      return manosFueraMuslos(A, this.M, brazosP(this, A, dB, dA, V(lerp(-1, 0, q), lerp(0, -1, q), 0), { cierre: 1 }), 0.08, 0.078); // v248
    },
    piernas(p, A, M) { return o.sentado ? piernasSentado(A, M) : piernasPie(0.13); },
    pies: PIES, vistas: { lado: { az: 30, el: 10 }, frente: { az: 0, el: 14 }, atras: { az: 180, el: 18 }, arriba: { az: 40, el: 60 } },
    rom: codosROM([145, 180], [140, 180])
  };
  return sp;
}
SPECS.elevacionesLaterales = laterales();
// en polea baja: un brazo (el izquierdo); el cable viene de la polea del lado contrario cruzando por delante
SPECS.lateralPolea = conPila({
  musculos: [['delt_lat']], tempo: TEMPO.aislado, lineas: ['L'],
  cuerpo(p, M) { return { pelvis: dePie(M, 4, 8), pitch: 4, roll: 0, curva: -2, cabeza: 0 }; },
  manos(p, A) {
    const q = suave(p);
    const r = manosLibres(this, A, 'cintura');
    // v252: abajo la mano pasa por DELANTE del muslo por sí sola (con el avatar musculoso empezaba dentro de él)
    const L = brazosP(this, A, V(lerp(-0.25, 1, q), lerp(-1, 0.02, q), lerp(0.42, 0.15, q)), V(lerp(-0.3, 0.95, q), lerp(-1, -0.05, q), lerp(0.45, 0.25, q)), V(lerp(-1, 0, q), lerp(0, -1, q), 0), { cierre: 1 }).L;
    r.L = L; return r;
  },
  piernas() { return piernasPie(0.15); },
  puntoCable(p, A) { return this.manos(p, A).L.grip.clone(); },
  partes(mats) { return maneralD(mats, ['L'], () => this._polea1); },
  pies: PIES, vistas: { lado: { az: 20, el: 10 }, frente: { az: 0, el: 14 }, atras: { az: 180, el: 18 }, arriba: { az: 30, el: 60 } },
  rom: [{ art: 'codo', lado: 'L', p0: [140, 180], p1: [140, 180] }]
}, -0.75, 0.5, V(-0.62, 0.12, 0.45)); // ronda 3 #138: polea adelantada → el cable cruza por DELANTE del cuerpo
// en máquina: sentado, las almohadillas por fuera de los brazos (encima del codo) empujan hacia arriba
SPECS.lateralMaquina = conPila(Object.assign(laterales({ sentado: true }), {
  equipo: undefined,
  manos(p, A) {
    const q = suave(p);
    const dB = V(lerp(0.25, 1, q), lerp(-1, 0.02, q), 0.12), dA = V(lerp(0.0, 0.25, q), lerp(-0.4, -0.1, q), 1);
    return brazosP(this, A, dB, dA, V(-1, 0, 0), { cierre: 1 });
  },
  puntoCable(p, A) { return A.hombroM.clone().add(V(0, -0.15, -0.3)); },
  partes(mats, A0, M) {
    const r = mangos(mats, ['L', 'R'], 0.12);
    for (const k of ['L', 'R']) {
      const g = new THREE.Group(), pad = apoyo(caja(mats, 'tapiz', 0.07, 0.07, 0.2, 0, 0, 0, 0.025)), s0 = k === 'L' ? 1 : -1; g.add(pad);
      // v260: palanca de cada lado: eje detrás del hombro → brazo por fuera de la almohadilla → mango
      const piv = A0.hombro[k].clone().add(V(-s0 * 0.02, 0, -0.33)), T = [0.017, 0.017, 0.0125, 0.0115].map((q, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(q, q, 1, 14), i < 2 ? mats.marco : mats.acero); m.userData.adorno = true; g.add(m); return m; });
      const cubo = caja(mats, 'marco', 0.07, 0.07, 0.08, piv.x, piv.y, piv.z, 0.012); g.add(cubo);
      const une = (m, a, b) => { m.position.copy(a).lerp(b, 0.5); m.scale.y = Math.max(0.005, a.distanceTo(b)); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); };
      r.push({ obj: g, upd: (p, A, ag) => { const s = k === 'L' ? 1 : -1, cd = ag[k].codoP, h = A.hombro[k]; const out = cd.clone().sub(h).normalize(); const up = V(-out.y * s, out.x * s, 0).normalize(); pad.position.copy(cd.clone().lerp(h, 0.25).addScaledVector(up, 0.1)); pad.quaternion.setFromUnitVectors(V(1, 0, 0), out);
        const arr = pad.position.clone().addScaledVector(up, 0.05), a = arr.clone().add(V(0, 0, piv.z - arr.z + 0.03)), b = arr.clone().add(V(0, 0, 0.115)), e = ag[k].eje.clone().normalize(); if (e.dot(up) < 0) e.negate();
        const q = ag[k].grip.clone().addScaledVector(e, 0.068); une(T[0], piv.clone().add(V(0, 0, 0.03)), a); une(T[1], a, b); une(T[2], b, q.clone().lerp(b, 0.12).addScaledVector(up, 0.012)); une(T[3], T[2].localToWorld ? q.clone().lerp(b, 0.12).addScaledVector(up, 0.012) : b, q); } });
    }
    r.push(leva(mats, V(0, A0.hombroM.y + 0.075, A0.hombroM.z - 0.42)));
    return r;
  },
  props(mats, A0, M) { const g = bancoHombro(mats, A0, M), h = A0.hombroM, z = h.z - 0.4; g.add(caja(mats, 'marco', Math.abs(A0.hombro.L.x) * 2 + 0.1, 0.06, 0.06, 0, h.y, z), caja(mats, 'marco', 0.07, h.y - 0.05, 0.07, 0, (h.y - 0.05) / 2, z - 0.02)); return g; },
  rom: codosROM([60, 130], [60, 130])
}), 0, -0.8, V(0, 1.2, -0.5));

// frontales: brazos rectos por delante hasta la altura de los hombros (mancuernas, barra o polea baja entre los pies)
function frontales(o = {}) {
  const sp = {
    equipo: o.manc ? { tipo: 'mancuernas' } : { tipo: 'barra' }, musculos: [['delt_ant'], ['pecho_sup']], tempo: TEMPO.aislado,
    cuerpo(p, M) { return { pelvis: dePie(M, 2, 8), pitch: 2, curva: -3, cabeza: 0 }; },
    manos(p, A) {
      const q = suave(p), x = o.manc ? 0.14 : 0.1;
      const dB = V(x, lerp(-1, 0.02, q), lerp(0.2, 1, q)), dA = V(x * 0.6, lerp(-1, 0, q), lerp(0.3, 1, q));
      return brazosP(this, A, dB, dA, V(0, lerp(0, -1, q), lerp(-1, 0, q)), { cierre: 1 });
    },
    piernas() { return piernasPie(0.15); },
    pies: PIES, vistas: VISTAS.pie, rom: codosROM([150, 180], [150, 180])
  };
  if (!o.manc) sp.barra = function (p, A) { return { pos: centro(this.manos(p, A)), eje: V(1, 0, 0) }; };
  if (o.polea) {
    delete sp.barra;
    sp.puntoCable = function (p, A) { return centro(this.manos(p, A)); };
    sp.partes = function (mats) { return [barraCorta(mats, 0.62)]; };
    return conPila(sp, 0, -0.55, V(0, 0.12, -0.4));
  }
  return sp;
}
SPECS.frontalesMancuernas = frontales({ manc: true });
SPECS.frontalesBarra = anchoFijo(frontales());
SPECS.frontalesPolea = anchoFijo(frontales({ polea: true }));

/* =====================================================================
   DELTOIDE POSTERIOR: pájaros, pec deck inverso, face pull
   ===================================================================== */
SPECS.pajaros = {
  equipo: { tipo: 'mancuernas' }, musculos: [['delt_post'], ['romboides', 'trap_med']], tempo: TEMPO.aislado,
  cuerpo(p, M) { const c = caderaRod(M, 0, 155, -0.22, 0.13 - M.cadera.x); return { pelvis: pelvisDe(M, c.y, c.z, 70), pitch: 70, curva: -3, cabeza: -30 }; },
  manos(p, A) {
    const q = suave(p), c = Math.cos(70 * RAD), s = Math.sin(70 * RAD);
    const dB = V(lerp(0.15, 1, q), lerp(-c, 0.02, q), lerp(s, 0.1, q)), dA = V(lerp(0.05, 0.9, q), lerp(-c, -c * 0.6, q), lerp(s + 0.2, s * 0.6, q));
    return brazosP(this, A, dB, dA, V(-1, 0, 0).lerp(V(0, -c, s), q), { cierre: 1 });
  },
  piernas() { return piernasPie(0.14); },
  pies: PIES, vistas: { lado: { az: 70, el: 14 }, frente: { az: 20, el: 25 }, atras: { az: 190, el: 30 }, arriba: { az: 60, el: 65 } },
  rom: codosROM([130, 180], [130, 180])
};
SPECS.pecDeckInverso = conPila({
  musculos: [['delt_post'], ['romboides', 'trap_med']], tempo: TEMPO.aislado,
  cuerpo(p, M) { return { pelvis: sentado(M, 0.48), pitch: 10, curva: -2, cabeza: 0 }; },
  manos(p, A) {
    const q = suave(p);
    const dB = V(lerp(0.12, 1, q), -0.08, lerp(1, -0.05, q)), dA = V(lerp(0.0, 0.95, q), -0.05, lerp(1, 0.15, q));
    const dd = V(lerp(0.05, 0.9, q), 0, lerp(1, 0.25, q)); // ronda 4b: palma siempre ⟂ a los dedos (antes a mitad casi paralelas: la mano se volteaba)
    return brazosP(this, A, dB, dA, V(-dd.z, 0, dd.x), { cierre: 1, dedos: dd });
  },
  piernas(p, A, M) { return piernasSentado(A, M); },
  puntoCable(p, A) { return A.hombroM.clone().add(V(0, 0.3, 0.6)); },
  // ronda 3 #144: máquina completa: dos brazos giratorios que bajan desde un eje vertical delante de cada hombro, travesaño
  // superior, brazo superior unido a la columna de placas delante
  pivote(A0, k) { const s = k === 'L' ? 1 : -1; return A0.hombro[k].clone().add(V(-s * 0.04, 0.3, 0.32)); },
  partes(mats, A0, M) {
    const r = mangos(mats, ['L', 'R'], 0.16);
    for (const k of ['L', 'R']) {
      r.push(brazoMaquina(mats, this.pivote(A0, k), k, V(0, 0.11, 0), 0.16));
    }
    r.push(leva(mats, V(0, this.pivote(A0, 'L').y + 0.13, this.pivote(A0, 'L').z + 0.3)));
    return r;
  },
  props(mats, A0, M) {
    const g = new THREE.Group(), h = A0.caderaM;
    g.add(apoyo(caja(mats, 'tapiz', 0.42, 0.07, 0.36, 0, 0.48 - 0.035, h.z + 0.04, 0.025)));
    g.add(pechera(mats, A0, M, { dy: -0.05, largo: 0.5, ancho: 0.26 })); // v248: más estrecho: los antebrazos pasan a sus lados
    const f = A0.frente(-0.05, 0.1); g.add(caja(mats, 'marco', 0.06, f.y, 0.06, 0, f.y / 2, f.z + 0.04));
    g.add(caja(mats, 'marco', 0.25, 0.41, 0.3, 0, 0.205, h.z));
    const pL = this.pivote(A0, 'L'), pR = this.pivote(A0, 'R'), zc = pL.z + 0.08, yT = pL.y + 0.05;
    g.add(caja(mats, 'marco', pL.x - pR.x + 0.1, 0.06, 0.08, 0, yT, zc));                       // travesaño de los ejes
    for (const p of [pL, pR]) g.add(caja(mats, 'marco', 0.05, 0.1, 0.05, p.x, p.y + 0.02, p.z)); // cubos de giro
    g.add(caja(mats, 'marco', 0.07, 0.07, 1.05 - zc, 0, yT, (zc + 1.05) / 2));                     // brazo superior hasta la columna de placas
    return g;
  },
  pies: PIES, vistas: { lado: { az: 70, el: 14 }, frente: { az: 200, el: 20 }, atras: { az: 160, el: 30 }, arriba: { az: 0, el: 70 } },
  rom: codosROM([140, 180], [140, 180])
}, 0, 1.05, V(0, 2.2, 0.8));
// ronda 4: FACE PULL (tirón a la cara) rehecho: polea alta a la altura de la cara, cuerda con dos cabos de largo fijo. Al tirar,
// los codos suben y se abren a la altura de los hombros, los antebrazos giran hacia arriba (rotación externa) y las manos se
// separan y acaban a los lados de la cabeza. El nudo de la cuerda queda siempre delante de la cara: cada cabo mide CABO y
// el nudo está en la recta hacia la polea, así los cabos pasan por delante y nunca por la cabeza.
const CABO = 0.3;
SPECS.facePull = conPila({
  musculos: [['delt_post'], ['trap_med', 'romboides']], tempo: TEMPO.aislado,
  cuerpo(p, M) { const q = suave(p); return { pelvis: dePie(M, -4, 10, 0), pitch: lerp(-3, -6, q), curva: -2, cabeza: 0, esc: { L: [0.01 * q, -0.025 * q], R: [0.01 * q, -0.025 * q] } }; },
  manos(p, A) {
    const q = suave(p), r = Math.max(0, (q - 0.35) / 0.65), rr = r * r * (3 - 2 * r); // la rotación externa llega en la 2.ª mitad
    // brazo: delante a la altura de la cara → abierto a los lados a la altura del hombro (codo alto y algo por detrás)
    const dB = V(lerp(0.2, 1, q), lerp(0.22, 0.1, q), lerp(1, -0.1, q));   // v252: 6 cm más adelante al final: la cuerda entraba en la cara
    // antebrazo: sigue al brazo → hacia arriba, hacia dentro y algo adelante: manos a la altura de las orejas y por delante de la cara
    const dA = V(lerp(0.12, -0.55, rr), lerp(0.18, 0.6, rr), lerp(1, 0.8, rr));
    // palma: mirándose (agarre neutro de la cuerda) → hacia delante y hacia dentro (rotación externa)
    return brazosP(this, A, dB, dA, V(lerp(-1, -0.45, rr), lerp(-0.25, 0, rr), lerp(0.1, 1, rr)), { cierre: 1, dedos: V(lerp(0.05, -0.15, rr), lerp(-0.1, 1, rr), lerp(1, 0.1, rr)) });
  },
  piernas() { return { pie: { L: pie(0.14, 0.12, n(0.1, 0, 1)), R: pie(-0.14, -0.15, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } }; },
  nudo(p, A) {
    const m = this.manos(p, A), c = centro(m), medio = m.L.grip.distanceTo(m.R.grip) / 2;
    const hacia = this._polea1.clone().sub(c).normalize();
    return c.addScaledVector(hacia, Math.sqrt(Math.max(0.0025, CABO * CABO - medio * medio)));
  },
  puntoCable(p, A) { return this.nudo(p, A); },
  partes(mats, A0, M) { return [cuerda(mats, (p, A) => this.nudo(p, A))]; },
  pies: PIES, vistas: { lado: { az: 90, el: 10 }, frente: { az: 200, el: 14 }, atras: { az: 160, el: 22 }, arriba: { az: 60, el: 60 } },
  rom: codosROM([140, 180], [60, 110]).concat([{ art: 'hombro', lado: 'L', p1: [75, 110] }])
}, 0, 1.45, V(0, 1.68, 1.3));

/* ---------- remo al mentón: la barra sube pegada al cuerpo hasta el pecho alto, los codos por encima de las manos ---------- */
function remoMenton(o = {}) {
  const sp = {
    equipo: { tipo: 'barra' }, musculos: [['delt_lat', 'trap_sup'], ['delt_ant'], ['biceps']], tempo: TEMPO.normal,
    cuerpo(p, M) { return { pelvis: dePie(M, 3, 8), pitch: 3, curva: -2, cabeza: 0, esc: { L: [0.025 * p, 0], R: [0.025 * p, 0] } }; },
    manos(p, A) {
      const q = suave(p);
      const dB = V(lerp(0.12, 0.85, q), lerp(-1, 0.2, q), lerp(0.15, 0.2, q)), dA = V(lerp(0.0, -0.6, q), lerp(-1, -0.55, q), lerp(0.25, 0.4, q));
      return fueraDelTronco(A, this.M, brazosP(this, A, dB, dA, V(0, 0, -1), { cierre: 1 }), 0.0145, 0.008);
    },
    barra(p, A) { return { pos: centro(this.manos(p, A)), eje: V(1, 0, 0) }; },
    piernas() { return piernasPie(0.15); },
    pies: PIES, vistas: VISTAS.pie, rom: codosROM([150, 180], [50, 110])
  };
  if (o.polea) {
    delete sp.barra;
    sp.puntoCable = function (p, A) { return centro(this.manos(p, A)); };
    sp.partes = function (mats) { return [barraCorta(mats, 0.62)]; };
    return conPila(sp, 0, 0.55, V(0, 0.12, 0.42));
  }
  return sp;
}
SPECS.remoMenton = anchoFijo(remoMenton(), 0.2);
SPECS.remoMentonPolea = anchoFijo(remoMenton({ polea: true }), 0.2);

// v255: vistas en las que ni la columna de la polea ni los postes tapan el cuerpo
SPECS.remoMentonPolea.vistas = Object.assign({}, SPECS.remoMentonPolea.vistas, { frente: { az: 50, el: 14 } });
SPECS.pressMilitarSmith.vistas = Object.assign({}, SPECS.pressMilitarSmith.vistas, { lado: { az: 54, el: 10 } });
