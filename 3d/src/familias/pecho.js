// LODE · familias de PECHO (v207): press (barra, Smith, mancuernas; plano, inclinado, declinado), aperturas, pullover,
// pec deck, cruces de polea, press en máquina, flexiones y fondos. p = 0 estirado (abajo) … 1 contraído.
import * as THREE from 'three';
import {
  altoPuntillas, enPuntillas,
  SPECS, V, n, lerp, suave, mano, pie, pieA, mir, enPecho, brazosP, brazoFK, brazoHacia, centro, tumbado, sentado, alturaBloqueo, anclasEn,
  banco, rack, caja, smith, smithGuia, paralelas, esterilla, cajon, palanca, polea, columnaPolea, VISTAS, TEMPO,
  apoyo, respaldo, largoTronco, dePie
} from '../biblioteca.js';
const RAD = Math.PI / 180;
const qX = (g) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), g * RAD);
const VT = { lado: { az: 62, el: 22 }, frente: { az: 12, el: 24 }, atras: { az: 200, el: 30 }, arriba: { az: 90, el: 72 } };
const codosROM = (a = [45, 100], b = [155, 180]) => [{ art: 'codo', lado: 'L', p0: a, p1: b }, { art: 'codo', lado: 'R', p0: a, p1: b }];

// mango suelto (polea, máquina): un cilindro en el puño a lo largo del agarre
function mangos(mats, ks = ['L', 'R'], largo = 0.13) {
  return ks.map((k) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, largo, 12), mats.acero);
    return { obj: m, upd: (p, A, ag) => { const a = ag[k]; m.position.copy(a.grip); m.quaternion.setFromUnitVectors(V(0, 1, 0), a.eje); } };
  });
}

/* ---------- postura en el banco: plano, inclinado (ang > 0, sentado y recostado) o declinado (ang < 0) ---------- */
function postura(M, ang) {
  if (ang > 0) return { pelvis: sentado(M, 0.44, 0.15), pitch: -(90 - ang) };
  const t = tumbado(M, 0.44);
  if (ang < 0) {
    // declinado: todo el cuerpo y el banco giran alrededor de la pelvis; la pelvis sube para que la cabeza no toque el suelo
    return { pelvis: t.pelvis.clone().add(V(0, 0.12, 0)), pitch: t.pitch + ang, base: t };
  }
  return t;
}
function bancoPostura(mats, A0, M, ang) {
  const g = new THREE.Group();
  if (ang > 0) {
    g.add(apoyo(caja(mats, 'tapiz', 0.3, 0.07, 0.34, 0, 0.44 - 0.035, A0.caderaM.z + 0.06, 0.025)));
    g.add(respaldo(mats, A0, M, { ancho: 0.3, desde: -M.dyPecho + 0.04, hasta: 0.32, extra: 0.1 }));
    g.add(caja(mats, 'marco', 0.08, 0.37, 0.08, 0, 0.185, A0.caderaM.z));
    g.add(caja(mats, 'marco', 0.42, 0.04, 0.9, 0, 0.02, A0.caderaM.z - 0.25));
    return g;
  }
  if (ang < 0) {
    // banco declinado, rodillo para los tobillos en el extremo alto. v252: es el banco plano girado con el cuerpo alrededor de la
    // pelvis (glúteos, espalda y cabeza apoyan igual que en plano). Antes seguía solo el pecho: con otra curva de espalda la
    // cadera o los hombros quedaban en el aire y el poste atravesaba el tablero
    const t = tumbado(M, 0.44), P = postura(M, ang).pelvis, a = ang * RAD;
    const u = V(0, Math.sin(a), -Math.cos(a)), nr = V(0, Math.cos(a), Math.sin(a)), alto = t.pelvis.y - 0.44;   // u: hacia la cabeza; nr: sale del tablero
    const s0 = -0.13, s1 = t.pelvis.z + 0.73, en = (s, h) => P.clone().addScaledVector(u, s).addScaledVector(nr, h - alto);
    const tab = apoyo(caja(mats, 'tapiz', 0.29, 0.07, s1 - s0, 0, 0, 0, 0.025));
    tab.position.copy(en((s0 + s1) / 2, -0.035)); tab.rotation.x = a; g.add(tab);
    for (const s of [0.02, s1 - 0.2]) { const q = en(s, -0.06); g.add(caja(mats, 'marco', 0.07, q.y, 0.07, 0, q.y / 2, q.z)); }
    const pz = A0.caderaM.z + M.muslo * 0.9;
    const rod = apoyo(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 16), mats.tapiz)); rod.rotation.z = Math.PI / 2;
    rod.position.set(0, A0.caderaM.y + Math.sin(-a) * M.muslo * 0.9 - M.tibia * 0.97 + 0.06, pz + 0.21); rod.userData.rodillo = true; g.add(rod);
    g.add(caja(mats, 'marco', 0.42, 0.04, 1.4, 0, 0.02, A0.caderaM.z - 0.3));
    return g;
  }
  const b = banco(mats, 1.22); b.position.z = -0.12; b.children[0].userData.apoyo = true; g.add(b);
  return g;
}
function piernasPostura(p, A, M, ang) {
  if (ang < 0) {
    // rodillas dobladas sobre el extremo alto, tobillos bajo el rodillo
    const res = { pie: {}, rodilla: { L: n(0.1, 1, 0.3), R: n(-0.1, 1, 0.3) } };
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const h = A.cadera[k], kn = h.clone().add(V(s * 0.03, Math.sin(-ang * RAD) * M.muslo * 0.9, Math.cos(ang * RAD) * M.muslo * 0.9));
      res.pie[k] = pieA(kn.clone().add(V(0, -M.tibia * 0.97, 0.1)), n(s * 0.1, 0.1, 1), n(0, 1, -0.1));
    }
    return res;
  }
  const z = A.caderaM.z + M.muslo * 0.95;
  return { pie: { L: pie(0.3, z, n(0.18, -0.05, 1)), R: pie(-0.3, z, n(-0.18, -0.05, 1)) }, rodilla: { L: n(0.2, 1, 0.6), R: n(-0.2, 1, 0.6) } };
}

/* ---------- PRESS: barra / Smith / mancuernas, plano / inclinado / declinado ---------- */
function press(o = {}) {
  const ang = o.ang || 0, dyAbajo = ang > 0 ? 0.0 : ang < 0 ? -0.11 : -0.07;
  const sp = {
    equipo: o.manc ? { tipo: 'mancuernas' } : { tipo: 'barra' },
    musculos: ang > 0 ? [['pecho_sup'], ['delt_ant'], ['triceps']] : ang < 0 ? [['pecho_inf', 'pecho_med'], ['triceps']] : [['pecho_med', 'pecho_inf'], ['triceps'], ['delt_ant']],
    tempo: { con: 1, arriba: 0.3, exc: 1.8, abajo: 0.25 },
    cuerpo(p, M) { const t = postura(M, ang); return { pelvis: t.pelvis, pitch: t.pitch, giro: M.giroHombros, curva: -3 - 2 * p, cabeza: ang > 0 ? 0 : 4, esc: { L: [0, -0.012 * p], R: [0, -0.012 * p] } }; },
    // abajo (ronda 5): la barra toca el pecho (media-baja) o la mancuerna queda a la altura del pecho, al lado. El agarre es
    // ~1,5× el ancho de hombros y la muñeca va algo extendida (la barra en la base de la palma, sobre el antebrazo), y el codo
    // se resuelve con IK a «abd»° del tronco y algo por debajo del plano del pecho. Antes el antebrazo se forzaba vertical con la
    // muñeca recta: el puño quedaba 11 cm sobre la muñeca, la muñeca casi encima del hombro y el codo se cerraba a 23-36°.
    dedos(p, A) { return V(0, 1, 0).multiplyScalar(0.62 + 0.25 * suave(p)).addScaledVector(A.uPecho, 0.78 - 0.45 * suave(p)).normalize(); },
    palma(p, A) { const d = this.dedos(p, A); return V(0, 1, 0).sub(A.uPecho).addScaledVector(d, -V(0, 1, 0).sub(A.uPecho).dot(d)).normalize(); },
    fondo(M) {
      if (this._fondo && this._fondoM === M) return this._fondo;
      const A = anclasEn(this, 0), abd = o.abd || (o.manc ? 62 : 58), fuera = o.manc ? 0.06 : 0.0145 + 0.006;
      const sup = A.frente(dyAbajo, fuera);
      const ancho = Math.abs(A.hombro.L.x) + (o.manc ? 0.1 : 0.15) + (ang > 0 ? 0.025 : 0);
      const grip = V(ancho, sup.y, sup.z);
      const polo = enPecho(A, V(Math.sin(abd * RAD), -Math.cos(abd * RAD), -0.7)).normalize();
      const m = brazoHacia(this, A, 'L', grip, polo, this.palma(0, A), { dedos: this.dedos(0, A) });
      this._fondoM = M;
      this._fondo = { ancho, bar: V(0, sup.y, sup.z), polo: m.polo.clone(), m };
      return this._fondo;
    },
    ancho(A) { return this.fondo(this.M).ancho; },
    puntos(A, M) {
      const f = this.fondo(M || this.M), sh = A.hombroM, ancho = this.ancho(A);
      const abajo = f.bar.clone();
      const zTop = o.smith ? abajo.z : sh.z + 0.01;
      let yTop = 9;
      for (const [k, s] of [['L', 1], ['R', -1]]) {
        const mn = mano(V(0, 0, 0), this.dedos(1, A), this.palma(1, A), V(1, 0, 0));
        yTop = Math.min(yTop, alturaBloqueo(this, k, A.hombro[k], mn, s * (o.manc ? ancho * 0.72 : ancho), zTop, 172));
      }
      return { abajo, arriba: V(0, yTop, zTop) };
    },
    tray(p, A, M) {
      const { abajo, arriba } = this.puntos(A, M || this.M);
      const q = Math.sin(p * Math.PI / 2);
      return { pos: V(0, lerp(abajo.y, arriba.y, p), o.smith ? abajo.z : lerp(abajo.z, arriba.z, q)), eje: V(1, 0, 0) };
    },
    manos(p, A, M) {
      const b = this.tray(p, A, M || this.M).pos, ancho = this.ancho(A), r = {}, f = this.fondo(M || this.M);
      for (const [k, s] of [['L', 1], ['R', -1]]) {
        const x = o.manc ? s * (lerp(ancho, ancho * 0.72, Math.pow(suave(p), 1.8)) + 0.05 * Math.sin(Math.PI * p)) : s * ancho; // v255: suben en arco, abiertas a mitad del recorrido, con el antebrazo casi vertical
        // el codo sigue el plano de abajo (45-70° del tronco) y se abre algo al bloquear
        const polo = f ? V(s * f.polo.x, f.polo.y, f.polo.z).lerp(n(s * 0.8, -1, 0.35), suave(p) * 0.6).normalize() : n(s * 0.8, -1, 0.5);
        r[k] = mano(V(x, b.y, b.z), this.dedos(p, A), this.palma(p, A), polo);
      }
      return r;
    },
    piernas(p, A, M) { return piernasPostura(p, A, M, ang); },
    props(mats, A0, M) {
      const g = bancoPostura(mats, A0, M, ang);
      if (!o.smith && !o.manc) g.add(rack(mats, ang > 0 ? A0.hombroM.z - 0.25 : -0.62));
      if (o.smith) { const b0 = this.tray(0, A0, M).pos; g.add(smith(mats, b0.z, 2.1, 0)); }
      return g;
    },
    pies: ang < 0 ? [] : [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]],
    vistas: ang > 0 ? { lado: { az: 70, el: 16 }, frente: { az: 20, el: 18 }, atras: { az: 200, el: 26 }, arriba: { az: 90, el: 65 } } : VT,
    rom: codosROM()
  };
  if (!o.manc) sp.barra = function (p, A, M) { return this.tray(p, A, M); };
  return sp;
}
SPECS.pressBanca = press(); // v208: sustituye al del piloto (misma técnica, codos a 45-70°)
SPECS.pressInclinado = press({ ang: 30 });
SPECS.pressDeclinado = press({ ang: -15 });
SPECS.pressBancaSmith = press({ smith: true });
SPECS.pressInclinadoSmith = press({ smith: true, ang: 30 });
SPECS.pressDeclinadoSmith = press({ smith: true, ang: -15 });
SPECS.pressMancuernas = press({ manc: true });
SPECS.pressInclinadoMancuernas = press({ manc: true, ang: 30 });
SPECS.pressDeclinadoMancuernas = press({ manc: true, ang: -15 });
// agarre cerrado: la barra baja a la parte baja del esternón con los codos pegados (así el codo no se cierra de más)
function cerrado(o = {}) {
  const P = press(o);
  return Object.assign(P, {
    musculos: [['triceps'], ['pecho_med'], ['delt_ant']], rom: codosROM([45, 120]), ancho(A) { return Math.abs(A.hombro.L.x) * 1.05; },
    puntos(A, M) { const r = press(o).puntos.call(this, A, M); r.abajo = A.frente(-0.15, 0.0205); if (o.smith) { r.arriba.z = r.abajo.z; r.arriba.y -= 0.035; } return r; }
  });
}
SPECS.pressCerrado = cerrado();
SPECS.pressCerradoSmith = cerrado({ smith: true });

/* ---------- APERTURAS con mancuernas: brazos casi rectos (codo ~160°), arco amplio, palmas enfrentadas ---------- */
function aperturas(o = {}) {
  const ang = o.ang || 0;
  return {
    equipo: { tipo: 'mancuernas' },
    musculos: ang > 0 ? [['pecho_sup'], ['delt_ant']] : ang < 0 ? [['pecho_inf', 'pecho_med']] : [['pecho_med'], ['delt_ant']],
    tempo: TEMPO.aislado,
    cuerpo(p, M) { const t = postura(M, ang); return { pelvis: t.pelvis, pitch: t.pitch, giro: M.giroHombros, curva: -3, cabeza: ang > 0 ? 0 : 4 }; },
    manos(p, A) {
      const q = suave(p);
      // en el marco del pecho: z = fuera del pecho (hacia arriba tumbado), x = lado
      const dB = V(lerp(0.95, 0.12, q), -0.08, lerp(-0.05, 1, q)), dA = V(lerp(0.85, -0.12, q), 0.02, lerp(0.35, 1, q));
      return brazosP(this, A, dB, dA, V(lerp(0, -1, q), 0, lerp(1, 0.1, q)), { cierre: 1 });
    },
    piernas(p, A, M) { return piernasPostura(p, A, M, ang); },
    props(mats, A0, M) { return bancoPostura(mats, A0, M, ang); },
    pies: ang < 0 ? [] : [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]],
    vistas: VT, rom: codosROM([140, 175], [140, 180])
  };
}
SPECS.aperturas = aperturas();
SPECS.aperturasInclinadas = aperturas({ ang: 30 });
SPECS.aperturasDeclinadas = aperturas({ ang: -15 });

/* ---------- PULLOVER: una mancuerna con las dos manos, de encima del pecho a detrás de la cabeza ---------- */
SPECS.pullover = {
  equipo: { tipo: 'mancuernas', manos: ['G'] }, musculos: [['pecho_med', 'dorsal'], ['triceps']], tempo: TEMPO.lento,
  cuerpo(p, M) { const t = tumbado(M, 0.44); return { pelvis: t.pelvis, pitch: t.pitch, giro: M.giroHombros, curva: -3, cabeza: 4 }; },
  manos(p, A) {
    const q = suave(p);
    // p = 0 brazos estirados detrás de la cabeza (casi en línea con el tronco), p = 1 sobre el pecho
    const corto = this.M && this.M.alcance < 0.56; // v248: brazos cortos: detrás de la cabeza la mancuerna se coge por dentro (hacia fuera, lejos de la cara)
    const alto = Math.sin(Math.PI * Math.pow(q, 0.7));
    const d = V(-0.12, lerp(0.95, 0.05, q), lerp(0.25, 1, q) + 0.32 * alto /* v252: a mitad del recorrido pasa algo más alta: el disco rozaba la cabeza */), da = V(corto ? -0.12 : -0.36, lerp(1, 0.1, q), lerp(0.15, 1, q) + 0.22 * alto); // v248: brazos cortos: antebrazos casi paralelos (si convergen, el disco de abajo los atraviesa). v208: antebrazos convergen, las dos manos juntas bajo el disco de arriba
    const r = brazosP(this, A, d, da, V(-1, 0, 0), { cierre: 0.75 });
    // ronda 5: mientras la mancuerna pasa por encima de la cara, las manos la cogen por la parte de DENTRO y la mancuerna sigue
    // la línea de los brazos hacia fuera; ya sobre el pecho cuelga hacia abajo como siempre. Antes colgaba hacia la cabeza todo
    // el recorrido y el disco de abajo tocaba la cara (con los brazos del avatar la cabeza queda a 34 cm del hombro).
    // avatar 4: ya no se desliza entre las manos (el disco de abajo atravesaba los antebrazos a mitad del recorrido): cuelga
    // siempre bajo las palmas, como en el pullover real; detrás de la cabeza su eje se inclina hacia el suelo (lejos de la cara)
    const m = centro(r), ax = enPecho(A, da.clone().setX(0).normalize().lerp(V(0, 0, 1), (this._rig.manos ? Math.min(1, (corto ? 0.9 : 1.35) * (1 - q)) : 0)).normalize());
    const t = this._rig.manos && !corto ? 1 : Math.min(1, Math.max(0, (q - 0.6) / 0.4)), off = lerp(corto ? 0.1 : 0.075, -0.07, t * t * (3 - 2 * t));
    r.G = { grip: m.addScaledVector(ax, off), dir: enPecho(A, V(0, -1, 0)), eje: ax, polo: enPecho(A, V(0, 0, -1)) };
    return r;
  },
  piernas(p, A, M) { return piernasPostura(p, A, M, 0); },
  props(mats, A0, M) { return bancoPostura(mats, A0, M, 0); },
  pies: [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]], vistas: VT, rom: []
};

/* ---------- PEC DECK: sentado erguido, mangos verticales, los brazos se cierran delante del pecho ---------- */
function conPilaPecho(sp, xPila, zPila, polea1) {
  sp.equipo = { tipo: 'pila' }; sp.pila = V(xPila, 0, zPila); sp._polea1 = polea1;
  sp.cables = function (p, A, M) { return [[this.puntoCable(p, A, M), this._polea1.clone(), V(xPila, 2.23, zPila), null]]; };
  sp.subida = function (p, A, M) { return Math.abs(this.puntoCable(p, A, M).distanceTo(this._polea1) - this.puntoCable(0, anclasEn(this, 0), M).distanceTo(this._polea1)) * (this.ratio || 1); };
  const props = sp.props;
  sp.props = function (mats, A0, M) { const g = props ? props.call(this, mats, A0, M) : new THREE.Group(); g.add(columnaPolea(mats, zPila, 2.2, xPila)); const pl = polea(mats); pl.position.copy(this._polea1); pl.rotation.y = Math.PI / 2; g.add(pl); return g; };
  return sp;
}
function asientoErguido(mats, A0, M, alto = 0.48) {
  const g = new THREE.Group();
  // v248: el borde delantero del asiento no pasa de media pierna: con la tibia corta la rodilla queda más baja que la cadera
  // y el muslo baja hacia delante (el canto del asiento se le clavaba)
  const zf = Math.min(0.26, M.muslo * 0.5 + Math.max(0, M.tibia + M.tobillo - alto) * 1.5);
  g.add(apoyo(caja(mats, 'tapiz', 0.42, 0.07, 0.1 + zf, 0, alto - 0.035, A0.caderaM.z + (zf - 0.1) / 2, 0.025)));
  g.add(respaldo(mats, A0, M, { hasta: 0.26 }));
  g.add(caja(mats, 'marco', 0.25, alto - 0.07, 0.3, 0, (alto - 0.07) / 2, A0.caderaM.z));
  return g;
}
SPECS.pecDeck = conPilaPecho({
  musculos: [['pecho_med'], ['delt_ant']], tempo: TEMPO.aislado,
  cuerpo(p, M) { return { pelvis: sentado(M, 0.48), pitch: -6, curva: -2, cabeza: 2 }; },
  manos(p, A) {
    const q = suave(p);
    const dB = V(lerp(0.95, 0.45, q), -0.1, lerp(-0.15, 0.85, q)), dA = V(lerp(0.6, -0.2, q), 0.02, lerp(0.75, 1, q));
    return brazosP(this, A, dB, dA, V(lerp(0, -1, q), 0, lerp(1, 0.2, q)), { cierre: 1 });
  },
  piernas(p, A, M) { const z = A.caderaM.z + M.muslo * 0.95; return { pie: { L: pie(0.17, z, n(0.1, 0, 1)), R: pie(-0.17, z, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 1, 0.5), R: n(-0.1, 1, 0.5) } }; },
  puntoCable(p, A, M) { return A.hombroM.clone().add(V(0, 0.45, -0.25 + 0.1 * p)); },
  partes(mats, A0, M) {
    const r = mangos(mats, ['L', 'R'], 0.18);
    // brazos de la máquina: del eje sobre cada hombro al mango
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const b = caja(mats, 'marco', 0.04, 0.04, 1, 0, 0, 0, 0.01), piv = A0.hombro[k].clone().add(V(0, 0.22, -0.02));
      r.push({ obj: b, upd: (p, A, ag) => { const h = ag[k].grip.clone().add(V(0, 0.1, 0)); b.position.copy(piv.clone().lerp(h, 0.5)); b.scale.z = piv.distanceTo(h); b.lookAt(h); } });
    }
    return r;
  },
  props(mats, A0, M) { const g = asientoErguido(mats, A0, M); g.add(caja(mats, 'marco', 0.9, 0.06, 0.06, 0, Math.max(A0.hombroM.y + 0.25, A0.cabezaC.y + A0.cabezaR + 0.07), A0.hombroM.z - 0.05)); return g; }, // v248: por encima de la cabeza
  pies: [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]], vistas: VISTAS.sentado, rom: codosROM([120, 175], [110, 175])
}, 0, -0.75, V(0, 2.2, -0.35));

/* ---------- CRUCE DE POLEAS: de pie entre dos columnas; alta (de arriba-fuera a abajo-delante) o baja (de abajo a la altura del pecho) ---------- */
function cruce(o = {}) {
  const bajo = !!o.bajo, yP = bajo ? 0.15 : 1.95, xP = 0.95;
  return {
    equipo: { tipo: 'pila' }, pila: V(-xP - 0.25, 0, -0.15), ratio: 0.5,
    musculos: bajo ? [['pecho_sup'], ['delt_ant']] : [['pecho_inf', 'pecho_med'], ['delt_ant']], tempo: TEMPO.aislado,
    cuerpo(p, M) { const pitch = bajo ? 4 : 14; return { pelvis: dePie(M, pitch, 8, 0.0), pitch, curva: -2, cabeza: -4 }; },
    manos(p, A) {
      const q = suave(p);
      const dB = bajo ? V(lerp(0.75, 0.05, q), lerp(-0.6, -0.1, q), lerp(0.1, 0.95, q)) : V(lerp(0.85, -0.05, q), lerp(0.3, -0.5, q), lerp(-0.05, 0.8, q));
      const dA = bajo ? V(lerp(0.55, -0.35, q), lerp(-0.7, 0.3, q), lerp(0.3, 1, q)) : V(lerp(0.75, -0.4, q), lerp(0.25, -0.45, q), lerp(0.3, 0.8, q));
      return brazosP(this, A, dB, dA, bajo ? V(lerp(-0.3, -1, q), 1, 0) : V(lerp(0, -1, q), -0.3, lerp(1, 0.2, q)), { cierre: 1 });
    },
    piernas() { return { pie: { L: pie(0.13, 0.2, n(0.15, 0, 1)), R: pie(-0.15, -0.18, n(-0.15, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } }; },
    // ronda 5: cada cable baja por SU columna (el de la izquierda iba de su columna a la pila de la derecha, cruzando el cuerpo)
    cables(p, A, M, ag) { return [['L', 1], ['R', -1]].map(([k, s]) => [ag[k].grip.clone(), V(s * xP, yP, -0.05), V(s * (xP + 0.25), 2.23, -0.15), s < 0 ? null : V(s * (xP + 0.25), 1.2, -0.15)]); },
    subida(p, A, M) { const ag0 = this.manos(0, anclasEn(this, 0)), ag = this.manos(p, A); return Math.max(0, ag[ 'L'].grip.distanceTo(V(xP, yP, -0.05)) - ag0.L.grip.distanceTo(V(xP, yP, -0.05))) * this.ratio; },
    partes(mats) { return mangos(mats); },
    props(mats) {
      const g = new THREE.Group();
      for (const s of [1, -1]) { g.add(columnaPolea(mats, -0.15, 2.2, s * (xP + 0.25))); const pl = polea(mats); pl.position.set(s * xP, yP, -0.05); g.add(pl); }
      return g;
    },
    pies: [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]], vistas: { lado: { az: 70, el: 12 }, frente: { az: 15, el: 14 }, atras: { az: 195, el: 20 }, arriba: { az: 60, el: 60 } },
    rom: codosROM([120, 180], [110, 180])
  };
}
SPECS.crucePoleas = cruce();
SPECS.crucePoleasBajo = cruce({ bajo: true });

/* ---------- PRESS EN MÁQUINA: sentado (o recostado 30° en el inclinado), mangos que avanzan con dos palancas ---------- */
function pressMaquina(o = {}) {
  const ang = o.ang || 0;
  return conPilaPecho({
    musculos: ang ? [['pecho_sup'], ['delt_ant'], ['triceps']] : [['pecho_med'], ['triceps'], ['delt_ant']], tempo: TEMPO.normal,
    cuerpo(p, M) { return { pelvis: sentado(M, 0.48), pitch: -(8 + ang), curva: -3, cabeza: 2 + ang * 0.3 }; },
    manos(p, A) {
      const q = suave(p);
      const dB = V(lerp(0.75, 0.25, q), lerp(-0.35, 0.05, q), lerp(-0.35, 0.95, q)), dA = V(lerp(-0.1, -0.05, q), lerp(0.05, 0.05, q), 1);
      return brazosP(this, A, dB, dA, V(0, -0.3, 1).lerp(V(-1, 0, 0.2), 0.4), { cierre: 1, dedos: V(-0.1, 0.9, 0.4) });
    },
    piernas(p, A, M) { const z = A.caderaM.z + M.muslo * 0.95; return { pie: { L: pie(0.17, z, n(0.1, 0, 1)), R: pie(-0.17, z, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 1, 0.5), R: n(-0.1, 1, 0.5) } }; },
    puntoCable(p, A, M, ag) { const a = this.manos(p, A); return centro(a).add(V(0, 0.5, -0.1)); },
    partes(mats, A0, M) {
      const r = mangos(mats, ['L', 'R'], 0.15);
      for (const [k, s] of [['L', 1], ['R', -1]]) {
        const b = caja(mats, 'marco', 0.04, 0.04, 1, 0, 0, 0, 0.01), piv = A0.hombro[k].clone().add(V(s * 0.12, 0.55, -0.1));
        r.push({ obj: b, upd: (p, A, ag) => { const h = ag[k].grip.clone().add(V(s * 0.05, 0.08, 0)); b.position.copy(piv.clone().lerp(h, 0.5)); b.scale.z = piv.distanceTo(h); b.lookAt(h); } });
      }
      return r;
    },
    props(mats, A0, M) { const g = asientoErguido(mats, A0, M); g.add(caja(mats, 'marco', 1.0, 0.06, 0.06, 0, A0.hombroM.y + 0.55, A0.hombroM.z - 0.1)); return g; },
    pies: [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]], vistas: VISTAS.sentado, rom: codosROM([50, 110], [150, 180])
  }, 0, -0.8, V(0, 2.2, -0.4));
}
SPECS.pressPechoMaquina = pressMaquina();
SPECS.pressInclinadoMaquina = pressMaquina({ ang: 25 });

/* ---------- FLEXIONES: cuerpo recto de los tobillos a los hombros, gira sobre las puntas de los pies ---------- */
function flexiones(o = {}) {
  const yPie = o.decl ? 0.45 : 0;
  return {
    equipo: { tipo: 'corporal' }, musculos: o.diamante ? [['triceps'], ['pecho_med']] : [['pecho_med', 'pecho_inf'], ['triceps'], ['delt_ant']], tempo: TEMPO.normal,
    geo(p, M) {
      // largo tobillo → hombro con el cuerpo recto; altura del hombro arriba (brazos rectos) y abajo (pecho a 5 cm del suelo)
      // ronda 5: el tobillo sube para que la bola del pie apoye y los dedos se doblan sobre el apoyo (antes las puntas
      // atravesaban el suelo 11 cm, o el cajón en las declinadas)
      const Lb = M.pierna + Math.hypot(M.hombro.y - M.cadera.y, M.hombro.z - M.cadera.z) - 0.02, yT = altoPuntillas(M, 98, yPie);
      // abajo apoya lo que más sobresale del pecho (no la altura del hombro: en un avatar con el hombro alto el pecho sobresale más abajo)
      const hY = M.hombro.y - M.dyPecho; let fr = 0; for (let dy = hY - 0.2; dy <= hY + 1e-6; dy += 0.02) fr = Math.max(fr, M.frenteZ(dy));
      const yBot = fr + 0.13;
      // las manos bajan hacia los pies lo necesario para que abajo el codo quede a ~70° (con el brazo largo y el antebrazo corto
      // quedaba a 33°, con el brazo arrugado); hasta 12 cm, a la altura de la parte baja del pecho
      const yW0 = M.apoyo + 0.013, dx0 = Math.abs(M.hombro.x) * (o.diamante ? 0.7 : 0.25), a = M.brazo, b = M.antebrazo;
      const dNec = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(70 * RAD)), dzNec = Math.sqrt(Math.max(0, dNec ** 2 - (yBot - yW0) ** 2 - dx0 ** 2));
      const baja = o.diamante ? 0 : Math.min(0.12, Math.max(0, dzNec + 0.02));
      const zDe = (y) => Lb * Math.cos(Math.asin(Math.min(0.99, (y - yT) / Lb))), zH = zDe(yBot) + (o.diamante ? -0.09 : 0.02 - baja); // ronda 3 #192: en diamante las manos van bajo el esternón
      // v208: arriba el hombro no puede pasar del alcance real del brazo (antes las manos se despegaban del suelo y daban un salto)
      const dx = Math.abs(M.hombro.x) * (o.diamante ? 0.7 : 0.25), R = (o.decl ? 0.99 : 0.998) * (M.brazo + M.antebrazo), yW = M.apoyo + 0.013; // muñeca con la mano plana en el suelo
      let lo = yBot, hi = yBot + 1;
      for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2, dz = zDe(mid) - zH; if (Math.hypot(dx, mid - yW, dz) < R) lo = mid; else hi = mid; }
      const yTop = lo, y = lerp(yBot, yTop, suave(p)), th = Math.asin(Math.min(0.99, (y - yT) / Lb));
      return { th, zS: Lb * Math.cos(th), y, yT, Lb, zH };
    },
    cuerpo(p, M) {
      const g = this.geo(p, M), pitch = 90 - g.th / RAD - Math.atan2(M.hombro.z - M.cadera.z, M.hombro.y - M.cadera.y) / RAD;
      const off = V(0, M.hombro.y, M.hombro.z).applyQuaternion(qX(pitch));
      // ronda 5: giro −2,4° como en el press: el tronco del avatar viene algo girado y el hombro derecho quedaba 2 cm más bajo
      // (el brazo derecho no llegaba a estirarse arriba: codo a 138°)
      return { pelvis: V(0, g.y - off.y, g.zS - 0.5 - off.z), pitch, giro: M.giroHombros, curva: 0, cabeza: -10 };
    },
    manos(p, A, M) {
      const g = this.geo(0, M), r = {}, x = o.diamante ? 0.07 : Math.abs(A.hombro.L.x) * 1.45;
      for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * x, 0.013, g.zH - 0.5), n(s * (o.diamante ? -0.5 : 0.15), 0, 1), V(0, -1, 0), o.diamante ? V(s, 0.2, -0.6) : V(s, 0.4, -0.6), -1);
      return r;
    },
    piernas(p, A, M) {
      const g = this.geo(p, M), r = { pie: {}, rodilla: { L: V(0, -1, 0), R: V(0, -1, 0) } };
      for (const [k, s] of [['L', 1], ['R', -1]]) r.pie[k] = enPuntillas(M, s * 0.1, -0.5, 98, yPie);
      return r;
    },
    props(mats) { const g = new THREE.Group(); g.add(esterilla(mats, -0.1)); if (o.decl) g.add(apoyo(cajon(mats, 0.45, 0, -0.56, 0.5, 0.3))); return g; },
    pies: [], vistas: { lado: { az: 90, el: 12 }, frente: { az: 30, el: 18 }, atras: { az: 210, el: 25 }, arriba: { az: 60, el: 60 } },
    rom: codosROM([50, 115], [150, 180])
  };
}
SPECS.flexiones = flexiones();
SPECS.flexionesDeclinadas = flexiones({ decl: true });
SPECS.flexionesDiamante = flexiones({ diamante: true });

/* ---------- FONDOS en paralelas: tronco inclinado ~20° (pecho), codos a 90° abajo, rodillas dobladas atrás ---------- */
function fondos(o = {}) {
  const yB = 1.2, sep = 0.27, inc = o.triceps ? 6 : 22;
  return {
    equipo: { tipo: 'corporal' }, musculos: o.triceps ? [['triceps'], ['pecho_inf']] : [['pecho_inf'], ['triceps'], ['delt_ant']], tempo: TEMPO.normal,
    cuerpo(p, M) {
      const yS = yB + M.palma + lerp(M.alc(o.triceps ? 72 : 64), M.alc(174) - 0.015, suave(p)) /* ronda 3 #189: recorrido completo */, pitch = inc;
      const off = V(0, M.hombro.y, M.hombro.z).applyQuaternion(qX(pitch));
      return { pelvis: V(0, yS - off.y, 0.02 - off.z + lerp(o.triceps ? 0.13 : 0.17, 0.02, suave(p)) /* v255: abajo los hombros van por delante de las manos y el antebrazo queda vertical (iban por detrás, con la muñeca a 60°) */), pitch, curva: -2, cabeza: -6 };
    },
    manos(p, A, M) { const r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * sep, yB, 0.02), n(s * 0.22, -1, 0.12), n(-s, -0.3, 0), V(s * 0.3, 0.2, -1)); /* v208: muñeca neutra, la mano sigue el antebrazo */ return r; },
    piernas(p, A, M) {
      const r = { pie: {}, rodilla: { L: n(0.05, -0.3, 1), R: n(-0.05, -0.3, 1) } };
      for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A.cadera[k]; r.pie[k] = pieA(h.clone().add(V(-s * 0.03, -M.muslo * 0.85 - M.tibia * 0.3, -M.tibia * 0.85)), n(0, -0.6, -0.5), n(0, -0.5, 0.6)); /* v255: el empeine mira adelante y abajo (iba al revés y el pie se retorcía) */ }
      return r;
    },
    props(mats) { return paralelas(mats, yB, sep, 0.02); },
    pies: [], vistas: VISTAS.pie, rom: codosROM([70, 110], [150, 180])
  };
}
SPECS.fondos = fondos();
SPECS.fondosTriceps = fondos({ triceps: true });
