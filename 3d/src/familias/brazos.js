// LODE · familias de BRAZOS (v207): curls de bíceps (barra, mancuernas, martillo, concentrado, inclinado, predicador, araña,
// poleas), antebrazo (curl invertido, de muñeca, paseo del granjero, rodillo, colgarse) y tríceps (poleas, press francés,
// extensiones tras nuca, patadas, máquina, fondos en banco y en máquina). p = 0 estirado … 1 contraído.
import * as THREE from 'three';
import {
  SPECS, V, n, lerp, suave, mano, pie, pieA, brazoFK, brazosP, manosFueraMuslos, centro, sentado, tumbado, anclasEn, colgando, manosLibres, frentePierna, enPecho,
  banco, caja, polea, columnaPolea, VISTAS, TEMPO, apoyo, respaldo, pechera, dePie, caderaRod, pelvisDe, anchoFijo
} from '../biblioteca.js';
import { soportePolea, mangos, maneralD, barraCorta, cuerda, brazoMaquina, yugo, leva, viga, aColumna } from '../agarres.js';
const RAD = Math.PI / 180;
const qX = (g) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), g * RAD);
const PIES = [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]];
const codosROM = (a, b, k = ['L', 'R']) => k.map((l) => ({ art: 'codo', lado: l, p0: a, p1: b }));

function conPila(sp, xPila, zPila, polea1) {
  sp.equipo = { tipo: 'pila' }; sp.pila = V(xPila, 0, zPila); sp._polea1 = polea1;
  sp.cables = sp.cables || function (p, A, M) { return [[this.puntoCable(p, A, M), this._polea1.clone(), V(xPila, 2.23, zPila), null]]; };
  sp.subida = sp.subida || function (p, A, M) { return Math.abs(this.puntoCable(p, A, M).distanceTo(this._polea1) - this.puntoCable(0, anclasEn(this, 0), M).distanceTo(this._polea1)) * (this.ratio || 1); };
  const props = sp.props;
  sp.props = function (mats, A0, M) { const g = props ? props.call(this, mats, A0, M) : new THREE.Group(); g.add(columnaPolea(mats, zPila, 2.2, xPila), soportePolea(mats, this._polea1, zPila, xPila)); return g; };
  return sp;
}
// los dos brazos con vectores del MUNDO dados para el lado izquierdo (el derecho en espejo en x)
function brazosW(sp, A, dB, dA, palma, o = {}) {
  const r = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const f = (v) => V(s * v.x, v.y, v.z);
    r[k] = brazoFK(sp, A, k, f(dB), f(dA), f(palma), Object.assign({}, o, o.dedos ? { dedos: f(o.dedos) } : {}));
  }
  return r;
}
const piernasPie = (sep = 0.14) => ({ pie: { L: pie(sep, 0, n(0.1, 0, 1)), R: pie(-sep, 0, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } });
const piernasSentado = (A, M, sep = 0.2) => { const z = A.caderaM.z + M.muslo * 0.95; return { pie: { L: pie(sep, z, n(0.15, 0, 1)), R: pie(-sep, z, n(-0.15, 0, 1)) }, rodilla: { L: n(0.15, 1, 0.5), R: n(-0.15, 1, 0.5) } }; };
function asiento(mats, A0, alto = 0.48, ancho = 0.34) {
  const g = new THREE.Group();
  g.add(apoyo(caja(mats, 'tapiz', ancho, 0.07, 0.34, 0, alto - 0.035, A0.caderaM.z + 0.04, 0.025)));
  g.add(caja(mats, 'marco', 0.08, alto - 0.07, 0.08, 0, (alto - 0.07) / 2, A0.caderaM.z));
  g.add(caja(mats, 'marco', 0.42, 0.04, 0.5, 0, 0.02, A0.caderaM.z));
  return g;
}
function bancoHombro(mats, A0, M) {
  const g = asiento(mats, A0, 0.48, 0.32);
  g.add(respaldo(mats, A0, M, { ancho: 0.3, hasta: 0.25 }));
  return g;
}
function bancoPlano(mats) { const g = new THREE.Group(); const b = banco(mats, 1.22); b.position.z = -0.12; b.children[0].userData.apoyo = true; g.add(b); return g; }
// agarre supino en el plano sagital: antebrazo a «t» rad de la vertical hacia delante → palma perpendicular mirando arriba/atrás
const supina = (t) => V(0, Math.sin(t), Math.cos(t));

/* =====================================================================
   CURL DE PIE (barra, mancuernas, martillo, invertido, polea, cuerda)
   ===================================================================== */
function curl(o = {}) {
  const ag = o.agarre || 'supino', manc = !!o.manc;
  const sp = {
    equipo: manc ? { tipo: 'mancuernas' } : { tipo: 'barra' },
    musculos: ag === 'prono' ? [['antebrazo'], ['biceps']] : ag === 'martillo' ? [['biceps', 'antebrazo']] : [['biceps'], ['antebrazo']],
    tempo: TEMPO.aislado,
    cuerpo(p, M) { return { pelvis: dePie(M, -1, 6), pitch: -1, curva: -2, cabeza: 0 }; },
    manos(p, A) {
      const pr = ag === 'prono' && !o.polea; // ronda 4: curl invertido con barra
      // v252: curl invertido: el antebrazo empieza en el ángulo justo para que la barra quede delante de los muslos de cada cuerpo
      // (con muslos gruesos la apartaba la corrección automática y, al soltarla, el codo daba un tirón)
      let t0 = 14;
      if (pr) {
        const M = this.M, F = M.alc(180) - M.brazo, c = enPecho(A, V(0.07, -1, 0.07)).normalize().multiplyScalar(M.brazo).add(A.hombro.L);
        const f = Math.max(...['L', 'R'].map((k) => frentePierna(this, 0, A, M, k, c.y - F * 0.93))) + 0.032;
        if (f > -1) t0 = Math.max(14, Math.min(40, Math.asin(Math.max(-1, Math.min(1, (f - c.z) / F))) / RAD - 1));
      }
      const q = suave(p), t = lerp(pr ? t0 : manc ? 26 : o.polea === 'cuerda' ? 24 : 16, ag === 'prono' ? 124 : 136, q) * RAD; // ronda 4b: 8° → 16°: con el brazo casi recto el IK movía el codo 4 cm en dos cuadros; v252: cuerda 24° (tocaba el muslo grueso del hombre al soltarse)
      const x = manc ? 0.2 : o.polea === 'cuerda' ? 0.0 : pr ? 0.07 : 0.12; // ronda 3 #163: con cuerda las manos van juntas (agarre martillo en los extremos)
      // ronda 4: curl invertido: codos pegados al tronco y quietos (el brazo apenas avanza 3°), la barra empieza unos cm por
      // delante de los muslos para no atravesarlos; muñeca recta (los dedos siguen al antebrazo)
      const dB = V(x, -1, pr ? lerp(0.07, 0.1, q) : lerp(0.03, 0.2, q)), dA = V(manc ? 0.14 : pr ? 0.0 : 0.02, -Math.cos(t), Math.sin(t));
      let palma = supina(t);
      if (ag === 'martillo') palma = V(-1, 0, 0);
      else if (ag === 'prono') palma = palma.negate();
      else if (ag === 'semi') palma = palma.clone().lerp(V(-1, 0, 0), 0.35).normalize();
      // ronda 3 #154: las mancuernas mantienen SIEMPRE la misma orientación (agarre supino de principio a fin, sin girar al bajar)
      const r = brazosP(this, A, dB, dA, palma, { cierre: 1 });
      return manc ? manosFueraMuslos(A, this.M, r, 0.08, ag === 'martillo' ? 0.078 : 0.03) : r; // v248: por fuera de muslos gruesos
    },
    piernas() { return piernasPie(0.15); },
    pies: PIES, vistas: { lado: { az: 80, el: 10 }, frente: { az: 25, el: 12 }, atras: { az: 200, el: 18 }, arriba: { az: 60, el: 55 } },
    rom: codosROM([150, 180], [30, 70])
  };
  if (!manc) sp.barra = function (p, A) { return { pos: centro(this.manos(p, A)), eje: V(1, 0, 0) }; };
  if (o.polea) {
    delete sp.barra;
    const cu = o.polea === 'cuerda';
    sp.enganche = function (p, A) { const m = this.manos(p, A); return cu ? centro(m).add(V(0, -0.1, 0.06)) : centro(m); };
    sp.puntoCable = function (p, A) { return this.enganche(p, A); };
    sp.partes = function (mats) { return cu ? [cuerda(mats, (p, A) => this.enganche(p, A))] : [barraCorta(mats, 0.5)]; };
    sp.vistas = { lado: { az: 80, el: 10 }, frente: { az: 50, el: 14 }, atras: { az: 200, el: 18 }, arriba: { az: 60, el: 55 } };
    return conPila(sp, 0, 0.62, V(0, 0.12, 0.5));
  }
  return sp;
}
SPECS.curlBarra = curl();
SPECS.curlBarraZ = Object.assign(curl({ agarre: 'semi' }), { equipo: { tipo: 'barra', ez: true } }); // ronda 3 #153: barra Z, agarre semisupino
SPECS.curlMancuernas = Object.assign(curl({ manc: true }), { libreMuslos: true }); // ronda 4b: mancuernas por fuera de los muslos y sin el empuje automático (frenaba la mancuerna y el codo saltaba 5 cm)
SPECS.curlMartillo = Object.assign(curl({ manc: true, agarre: 'martillo' }), { libreMuslos: true }); // v248: como curlMancuernas (con muslos gruesos el empuje automático hacía saltar el codo)
SPECS.curlInvertido = curl({ agarre: 'prono' });
SPECS.curlPolea = curl({ polea: 'barra' });
SPECS.curlPoleaCuerda = curl({ polea: 'cuerda', agarre: 'martillo' });
SPECS.curlInversoPolea = curl({ polea: 'barra', agarre: 'prono' });

/* ---------- curl inclinado: recostado a 60°, los brazos cuelgan verticales por detrás del tronco ---------- */
SPECS.curlInclinado = {
  equipo: { tipo: 'mancuernas' }, musculos: [['biceps'], ['antebrazo']], tempo: TEMPO.lento,
  cuerpo(p, M) { return { pelvis: sentado(M, 0.44, 0.15), pitch: -30, curva: -2, cabeza: 8 }; },
  manos(p, A) {
    const q = suave(p), t = lerp(4, 122, q) * RAD;
    const r = brazosW(this, A, V(0.3, -1, -0.12), V(0.16, -Math.cos(t), Math.sin(t)), V(-0.5, 0, 0.2).lerp(supina(t), Math.min(1, 0.4 + q)), { cierre: 1 });
    return manosFueraMuslos(A, this.M, r, 0.08, 0.165, 0.18); // v248: abajo, las mancuernas por fuera de unas caderas anchas; v252: desde más arriba (el disco tocaba el muslo antes de que la mano se apartara y daba un tirón)
  },
  piernas(p, A, M) { return piernasSentado(A, M, 0.17); },
  props(mats, A0, M) {
    const g = asiento(mats, A0, 0.44, 0.3);
    g.add(respaldo(mats, A0, M, { ancho: 0.3, desde: -M.dyPecho + 0.04, hasta: 0.32, extra: 0.1 }));
    g.add(caja(mats, 'marco', 0.42, 0.04, 0.9, 0, 0.02, A0.caderaM.z - 0.3));
    return g;
  },
  pies: PIES, vistas: { lado: { az: 90, el: 10 }, frente: { az: 30, el: 14 }, atras: { az: 150, el: 22 }, arriba: { az: 115, el: 60 } },
  rom: codosROM([155, 180], [45, 85])
};

/* ---------- curl concentrado: sentado, el codo derecho apoyado en la cara interna del muslo ---------- */
SPECS.curlConcentrado = {
  equipo: { tipo: 'mancuernas', manos: ['R'], una: true }, mano: 'R', lineas: ['R'],
  musculos: [['biceps']], tempo: TEMPO.lento,
  cuerpo(p, M) { return { pelvis: sentado(M, 0.45), pitch: 52, curva: 10, cabeza: 16, roll: -4 }; },
  manos(p, A, M) {
    M = M || this.M;
    const q = suave(p), t = lerp(6, 100, q) * RAD;
    // ronda 3 #156: la parte de atrás del brazo (junto al codo) apoyada en la cara INTERNA del muslo derecho, cerca de la rodilla
    const rod = A.cadera.R.clone().addScaledVector(n(-0.235, 0, 0.405), M.muslo), codo = A.cadera.R.clone().lerp(rod, 0.74).add(V(0.068, 0.05, 0));
    const dB = codo.sub(A.hombro.R).normalize();
    // abajo el antebrazo sigue la línea del brazo (codo casi estirado aunque el brazo no cuelgue vertical: hombro más atrás)
    const fa = V(0.25, -Math.cos(t), Math.sin(t)).normalize().lerp(dB, 0.55 * (1 - q)).normalize();
    const R = brazoFK(this, A, 'R', dB, fa, V(0.6, 0.2, 1).normalize().lerp(V(0.4, Math.sin(t), Math.cos(t)), q), { cierre: 1 });
    // mano izquierda sobre el muslo izquierdo
    const kz = A.caderaM.z + M.muslo * 0.75;
    const L = mano(V(0.24, A.cadera.L.y + 0.1, kz), n(0.2, -0.4, 1), V(0, -1, 0), n(0.6, 0.4, -0.3), 0.15);
    return { L, R };
  },
  piernas(p, A, M) { const z = A.caderaM.z + M.muslo * 0.95; return { pie: { L: pie(0.3, z, n(0.3, 0, 1)), R: pie(-0.34, z, n(-0.3, 0, 1)) }, rodilla: { L: n(0.3, 1, 0.5), R: n(-0.3, 1, 0.5) } }; },
  props(mats, A0) { return asiento(mats, A0, 0.45, 0.36); },
  pies: PIES, vistas: { lado: { az: 60, el: 14 }, frente: { az: 15, el: 18 }, atras: { az: 200, el: 22 }, arriba: { az: 60, el: 60 } },
  rom: [{ art: 'codo', lado: 'R', p0: [120, 180], p1: [35, 75] }] // v248: con brazos cortos el codo arranca a ~127° (estirarlo más mete la mancuerna en la pierna)
};

/* ---------- curl predicador: sentado, los brazos apoyados en un atril a 45° ---------- */
const ATRIL = -30; // inclinación del brazo (grados bajo la horizontal)
function predicador(o = {}) {
  const ext = !!o.extension, una = !!o.una;
  const dBw = V(0.1, Math.sin(ATRIL * RAD), Math.cos(ATRIL * RAD));
  const sp = {
    equipo: o.manc ? (una ? { tipo: 'mancuernas', manos: ['R'], una: true } : { tipo: 'mancuernas' }) : { tipo: 'barra' },
    musculos: ext ? [['triceps']] : [['biceps'], ['antebrazo']], tempo: TEMPO.aislado,
    cuerpo(p, M) { return { pelvis: sentado(M, 0.48), pitch: 14, curva: 6, cabeza: -4 }; }, // ronda 3: tronco inclinado sobre el atril (las axilas en su borde)
    manos(p, A) {
      const q = suave(p), f = (ext ? lerp(75, -22, q) : lerp(-22, o.una ? 80 : 62, q)) * RAD; // ronda 3: con una mancuerna (a un lado de la cabeza) sube más
      const dA = V(o.manc ? 0.06 : 0.02, Math.sin(f), Math.cos(f));
      const palma = o.neutro ? V(-1, 0, 0) : V(0, Math.cos(f), -Math.sin(f));
      const r = brazosW(this, A, dBw, dA, palma, { cierre: 1 });
      if (una) { const f0 = -30 * RAD; r.L = brazosW(this, A, dBw, V(0.02, Math.sin(f0), Math.cos(f0)), V(0, -1, 0), { cierre: 0.3 }).L; }
      return r;
    },
    piernas(p, A, M) { return piernasSentado(A, M, 0.22); },
    // atril: tablero bajo los brazos, perpendicular al plano del brazo
    atril(A) {
      const nrm = V(0, Math.cos(ATRIL * RAD), -Math.sin(ATRIL * RAD)).normalize(); // normal del tablero (arriba-atrás)
      // ronda 3 #158–#161: el tablero queda justo debajo del brazo (de la axila al codo), con el codo apoyado cerca de su borde
      const h = A.hombro.L.clone(); h.x = 0;
      const c = h.addScaledVector(V(0, dBw.y, dBw.z).normalize(), (this.M ? this.M.brazo : 0.2) + 0.065).addScaledVector(nrm, -(0.045 + 0.03 + 0.002));
      return { c, nrm };
    },
    props(mats, A0, M) {
      const g = asiento(mats, A0, 0.48, 0.34), { c } = this.atril(A0);
      const pad = apoyo(caja(mats, 'tapiz', 0.5, 0.06, 0.15, 0, 0, 0, 0.025)); pad.position.copy(c); pad.rotation.x = -ATRIL * RAD; g.add(pad);
      g.add(caja(mats, 'marco', 0.08, c.y - 0.12, 0.08, 0, (c.y - 0.12) / 2, c.z + 0.5));
      g.add(caja(mats, 'marco', 0.5, 0.04, 0.4, 0, 0.02, c.z + 0.5));
      g.add(caja(mats, 'marco', 0.06, 0.05, 0.5, 0, c.y - 0.1, c.z + 0.27), caja(mats, 'marco', 0.22, 0.05, 0.05, 0, c.y - 0.075, c.z + 0.02)); // v260: el brazo llega hasta debajo del tablero
      if (o.maquina) { const e = this.manos(0, A0, M).L.codoP; g.add(caja(mats, 'marco', 0.05, 0.05, Math.max(0.1, c.z + 0.5 - e.z), 0.17, c.y - 0.1, (c.z + 0.5 + e.z) / 2), caja(mats, 'marco', 0.05, 0.05, Math.max(0.1, c.z + 0.5 - e.z), -0.17, c.y - 0.1, (c.z + 0.5 + e.z) / 2), caja(mats, 'marco', 0.4, 0.05, 0.05, 0, c.y - 0.1, c.z + 0.47)); for (const s of [1, -1]) g.add(viga(mats, V(s * 0.17, c.y - 0.1, e.z), V(s * (Math.max(0.285, Math.abs(e.x) + 0.1) - 0.035), e.y - 0.01, e.z), 0.045, 0.045)); }
      return g;
    },
    pies: PIES, vistas: { lado: { az: 90, el: 12 }, frente: { az: 30, el: 18 }, atras: { az: 200, el: 25 }, arriba: { az: 120, el: 60 } },
    rom: ext ? codosROM([40, 80], [150, 180], una ? ['R'] : ['L', 'R']) : codosROM([150, 180], [40, 80], una ? ['R'] : ['L', 'R'])
  };
  if (una) { sp.mano = 'R'; sp.lineas = ['R']; }
  if (!o.manc && !o.maquina) sp.barra = function (p, A) { return { pos: centro(this.manos(p, A)), eje: V(1, 0, 0) }; };
  if (o.maquina) {
    sp.puntoCable = function (p, A) { return centro(this.manos(p, A)).add(V(0, 0, 0.06)); };
    sp.partes = function (mats, A0, M) { // v260: dos palancas con el eje a la altura del codo; el cable sale de una leva en el poste
      const m0 = this.manos(0, A0, M), { c } = this.atril(A0), r = o.neutro ? mangos(mats) : [barraCorta(mats, 0.1 + Math.abs(m0.L.grip.x - m0.R.grip.x) + 0.06)];
      for (const [k, s] of [['L', 1], ['R', -1]]) { const e = m0[k].codoP; r.push(brazoMaquina(mats, V(s * Math.max(0.285, Math.abs(e.x) + 0.1), e.y - 0.01, e.z), k, V(s * (o.neutro ? 0.07 : 0.075), 0, 0), o.neutro ? 0.13 : 0.12, o.neutro ? V(0, 1, 0) : V(s, 0, 0))); }
      r.push(leva(mats, V(0, c.y - 0.16, c.z + 0.57))); return r;
    };
    return conPila(sp, 0, 1.15, V(0, 0.95, 1.0));
  }
  return sp;
}
SPECS.curlPredicador = predicador();
SPECS.curlPredicadorMancuerna = predicador({ manc: true, una: true });
SPECS.curlPredicadorMaquina = predicador({ maquina: true });
SPECS.tricepsMaquina = predicador({ maquina: true, extension: true, neutro: true });

/* ---------- curl araña: boca abajo en un banco inclinado, los brazos cuelgan por delante del tablero ---------- */
SPECS.curlArana = {
  equipo: { tipo: 'barra' }, musculos: [['biceps'], ['antebrazo']], tempo: TEMPO.aislado,
  cuerpo(p, M) { const c = caderaRod(M, -0.3, 168, 0.26); return { pelvis: pelvisDe(M, c.y, c.z, 45), pitch: 45, curva: 2, cabeza: -8 }; },
  manos(p, A) {
    const q = suave(p), t = lerp(6, 112, q) * RAD;
    return brazosW(this, A, V(0.1, -1, 0.35), V(0.02, -Math.cos(t), Math.sin(t)), supina(t), { cierre: 1 });
  },
  barra(p, A) { return { pos: centro(this.manos(p, A)), eje: V(1, 0, 0) }; },
  piernas() { return { pie: { L: pie(0.15, -0.3, n(0.1, 0, 1)), R: pie(-0.15, -0.3, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } }; },
  props(mats, A0, M) {
    const g = new THREE.Group(), pad = pechera(mats, A0, M, { dy: -0.2, largo: 0.38, ancho: 0.3 });
    g.add(pad);
    const b = pad.position;
    g.add(caja(mats, 'marco', 0.07, b.y - 0.1, 0.07, 0, (b.y - 0.1) / 2, b.z - 0.12));
    // v248: la base termina delante de las puntas de los pies (con los pies más largos que el banco las pisaban)
    const z0 = Math.max(b.z - 0.42, -0.3 + M.pieLargo + 0.09), z1 = b.z + 0.18;
    g.add(caja(mats, 'marco', 0.42, 0.04, z1 - z0, 0, 0.02, (z0 + z1) / 2));
    return g;
  },
  pies: PIES, vistas: { lado: { az: 90, el: 10 }, frente: { az: 30, el: 15 }, atras: { az: 200, el: 25 }, arriba: { az: 60, el: 60 } },
  rom: codosROM([150, 180], [40, 80])
};

/* ---------- curl en polea alta: brazos en cruz entre dos poleas a la altura de los hombros ---------- */
SPECS.curlPoleaAlta = (() => {
  const xP = 1.0;
  const yP = (A) => A.hombroM.y;
  return {
    equipo: { tipo: 'pila' }, pila: V(-xP - 0.25, 0, -0.1), ratio: 0.5, musculos: [['biceps']], tempo: TEMPO.aislado,
    cuerpo(p, M) { return { pelvis: dePie(M, 0, 6), pitch: 0, curva: -2, cabeza: 0 }; },
    manos(p, A) {
      const q = suave(p), t = lerp(6, 120, q) * RAD;
      return brazosP(this, A, V(1, 0.04, 0.06), V(Math.cos(t), Math.sin(t), 0.08), V(-Math.sin(t), Math.cos(t), 0), { cierre: 1 });
    },
    piernas() { return piernasPie(0.15); },
    cables(p, A, M, ag) { const y = yP(anclasEn(this, 0)); return [['L', 1], ['R', -1]].map(([k, s]) => [ag[k].grip.clone(), V(s * xP, y, 0), V(s * (xP + 0.25), 2.23, -0.1), null]); },
    subida(p, A, M) { const A0 = anclasEn(this, 0), y = yP(A0), P = V(xP, y, 0); return Math.max(0, this.manos(p, A).L.grip.distanceTo(P) - this.manos(0, A0).L.grip.distanceTo(P)) * this.ratio; },
    partes(mats, A0) { const y = yP(A0); return maneralD(mats, ['L', 'R'], (p, A, ag, k) => V(k === 'L' ? xP : -xP, y, 0)); },
    props(mats, A0) {
      const g = new THREE.Group(), y = yP(A0);
      for (const s of [1, -1]) g.add(columnaPolea(mats, -0.1, 2.2, s * (xP + 0.25)), soportePolea(mats, V(s * xP, y, 0), -0.1, s * (xP + 0.25)));
      return g;
    },
    pies: PIES, vistas: { lado: { az: 35, el: 12 }, frente: { az: 0, el: 12 }, atras: { az: 180, el: 18 }, arriba: { az: 30, el: 60 } },
    rom: codosROM([150, 180], [50, 90])
  };
})();

/* =====================================================================
   ANTEBRAZO
   ===================================================================== */
// curl de muñeca: sentado, antebrazos sobre los muslos y las manos por delante de las rodillas; solo se mueve la muñeca
function munecas(o = {}) {
  const inv = !!o.inverso;
  const sp = {
    equipo: o.manc ? { tipo: 'mancuernas' } : { tipo: 'barra' }, musculos: [['antebrazo']], tempo: TEMPO.aislado,
    cuerpo(p, M) { return { pelvis: sentado(M, 0.45), pitch: 40, curva: 10, cabeza: 10 }; },
    manos(p, A, M) {
      const q = suave(p), f = (inv ? lerp(-45, 35, q) : lerp(-55, 42, q)) * RAD;
      const lg0 = M.largos.L[0], sh = A.hombro.L;
      const yT = A.cadera.L.y + 0.125;
      const by = Math.max(-1, Math.min(-0.2, (yT - sh.y) / lg0)), bx = 0.02, bz = Math.sqrt(Math.max(0, 1 - by * by - bx * bx));
      const dedos = V(0, Math.sin(f), Math.cos(f)), palma = inv ? V(0, -Math.cos(f), Math.sin(f)) : V(0, Math.cos(f), -Math.sin(f));
      return brazosW(this, A, V(bx, by, bz), V(-0.03, 0, 1), palma, { cierre: 1, dedos });
    },
    piernas(p, A, M) { return piernasSentado(A, M, 0.2); },
    props(mats, A0) { return asiento(mats, A0, 0.45, 0.34); },
    pies: PIES, vistas: { lado: { az: 80, el: 14 }, frente: { az: 25, el: 20 }, atras: { az: 200, el: 25 }, arriba: { az: 60, el: 60 } },
    rom: codosROM([60, 130], [60, 130])
  };
  if (!o.manc) sp.barra = function (p, A) { return { pos: centro(this.manos(p, A, this.M)), eje: V(1, 0, 0) }; };
  if (o.polea) {
    delete sp.barra;
    sp.puntoCable = function (p, A) { return centro(this.manos(p, A, this.M)); };
    sp.partes = function (mats) { return [barraCorta(mats, 0.46)]; };
    return conPila(sp, 0, 1.25, V(0, 0.12, 1.1));
  }
  return sp;
}
SPECS.curlMuneca = munecas();
SPECS.curlMunecaMancuerna = munecas({ manc: true });
SPECS.curlMunecaInverso = munecas({ inverso: true });
SPECS.curlMunecaPolea = munecas({ polea: true });

// ronda 3 #172: paseo del granjero con MARCHA REAL en bucle (cinta): cada pie apoya talón → planta → punta (60 % del ciclo) y
// vuelve por el aire (40 %); la pelvis baja en el doble apoyo y sube en el apoyo simple, se desplaza hacia la pierna de apoyo y
// los brazos (mancuernas pesadas) se balancean poco y al revés que las piernas. El suelo se desplaza a la velocidad del pie de apoyo.
const MARCHA = { paso: 0.504, apoyo: 0.6, raya: 0.28 };
function piePaso(c, x, M) {
  const { paso, apoyo } = MARCHA, k = (a, b, t) => suave(Math.max(0, Math.min(1, (t - a) / (b - a))));
  let z, y = 0, punta = 0, talon = 0;
  if (c < apoyo) { z = paso / 2 - paso * (c / apoyo); talon = 14 * (1 - k(0, 0.1, c)); punta = 30 * k(0.42, apoyo, c); }
  else { const s = (c - apoyo) / (1 - apoyo); z = -paso / 2 + paso * suave(s); y = 0.065 * Math.sin(Math.PI * s); punta = 30 * (1 - k(0, 0.45, s)); talon = 14 * k(0.55, 1, s); }
  const a = (punta - talon) * RAD; // > 0: talón levantado (gira sobre la punta); < 0: punta arriba (gira sobre el talón)
  const alto = a > 0 ? Math.sin(a) * 0.13 : Math.sin(-a) * 0.035;
  return pieA(V(x, M.tobillo + y + alto, z), n(x * 0.4, -Math.sin(a), Math.cos(a)), n(0, Math.cos(a), Math.sin(a)));
}
SPECS.paseoGranjero = {
  equipo: { tipo: 'mancuernas' }, musculos: [['antebrazo', 'trap_sup'], ['abs_sup']], tempo: { con: 0.6, arriba: 0, exc: 0.6, abajo: 0, ciclo: 1 },
  fase(p) { return ((p % 1) + 1) % 1; },
  cuerpo(p, M) {
    const c = this.fase(p), bob = (1 - Math.cos(4 * Math.PI * (c - 0.05))) / 2, lat = Math.cos(2 * Math.PI * (c - 0.3));
    return { pelvis: dePie(M, 0, 6).add(V(0.018 * lat, -0.042 + 0.026 * bob, 0)), pitch: 1, roll: 2 * lat, curva: -2, cabeza: 0 };
  },
  manos(p, A) {
    const w = Math.cos(2 * Math.PI * this.fase(p));
    return { L: colgando(this, A, 'L', null, { abre: 0.16, adelante: -0.09 * w }), R: colgando(this, A, 'R', null, { abre: 0.16, adelante: 0.09 * w }) };
  },
  piernas(p, A, M) {
    M = M || this.M; const c = this.fase(p);
    return { pie: { L: piePaso(c, 0.12, M), R: piePaso((c + 0.5) % 1, -0.12, M) }, rodilla: { L: n(0.06, 0, 1), R: n(-0.06, 0, 1) } };
  },
  partes(mats) {
    // franjas del suelo que se desplazan hacia atrás a la velocidad del pie apoyado (sin patinar); el ciclo avanza 3 franjas
    const g = new THREE.Group(), v = MARCHA.paso / MARCHA.apoyo;
    for (let i = -8; i <= 8; i++) { const f = caja(mats, 'marco', 1.1, 0.004, 0.035, 0, 0.002, i * MARCHA.raya, 0.001); f.userData.contacto = true; g.add(f); }
    g.userData.periodico = true; // ronda 4b: el salto de una franja al volver es invisible
    return [{ obj: g, upd: (p) => { g.position.z = -((v * this.fase(p)) % MARCHA.raya); } }];
  },
  pies: [], vistas: { lado: { az: 90, el: 10 }, frente: { az: 28, el: 12 }, atras: { az: 205, el: 18 }, arriba: { az: 70, el: 55 } },
  rom: codosROM([160, 180], [160, 180])
};

// rodillo de muñeca: brazos al frente, las muñecas giran el rodillo y la cuerda enrolla el disco
SPECS.rodilloMuneca = {
  equipo: { tipo: 'corporal' }, musculos: [['antebrazo']], tempo: { con: 1.4, arriba: 0.1, exc: 1.4, abajo: 0.1 },
  cuerpo(p, M) { return { pelvis: dePie(M, -2, 6), pitch: -2, curva: -2, cabeza: 4 }; },
  manos(p, A) {
    const w = Math.sin(p * Math.PI * 4) * 38 * RAD;
    const brazo = (f) => brazosP(this, A, V(0.06, -0.12, 1), V(-0.02, -0.12, 1), V(0, -Math.cos(f), Math.sin(f)), { cierre: 1, dedos: V(0, Math.sin(f), Math.cos(f)) });
    const L = brazo(w).L, R = brazo(-w).R, m = centro({ L, R }); // v260: los dos puños siguen en el rodillo (al doblar las muñecas se separaban 6 cm)
    for (const h of [L, R]) { h.grip.y = m.y; h.grip.z = m.z; delete h.codoP; delete h.muneca; }
    return { L, R };
  },
  piernas() { return piernasPie(0.16); },
  partes(mats) {
    const g = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.5, 16), mats.tapiz); rod.rotation.z = Math.PI / 2; g.add(rod);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), mats.cable || mats.marco); g.add(c);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.025, 28), mats.placa); d.rotation.z = Math.PI / 2; g.add(d);
    return [{ obj: g, upd: (p, A, ag) => { const m = centro(ag); g.position.copy(m); rod.rotation.x = p * Math.PI * 6; const L = lerp(0.85, 0.35, p); c.scale.y = L; c.position.set(0, -0.028 - L / 2, 0.028); d.position.set(0, -0.028 - L - 0.115, 0.028); } }];
  },
  pies: PIES, vistas: VISTAS.pie, rom: codosROM([160, 180], [160, 180])
};

// colgarse de la barra: suspensión con un leve tirón de escápulas
SPECS.colgarse = (() => {
  const D = SPECS.dominadas, k = 0.06;
  return Object.assign(Object.create(D), {
    musculos: [['antebrazo'], ['dorsal']], tempo: { con: 1.6, arriba: 2.5, exc: 1.6, abajo: 2.5 },
    cuerpo(p, M) { return D.cuerpo.call(this, p * k, M); },
    manos(p, A, M) { return D.manos.call(this, p * k, A, M); },
    piernas(p, A, M) { return D.piernas.call(this, p * k, A, M); },
    rom: codosROM([160, 180], [155, 180])
  });
})();

/* =====================================================================
   TRÍCEPS
   ===================================================================== */
// extensión en polea alta (jalón de tríceps): codos pegados, el antebrazo baja hasta estirar el brazo
function empuje(o = {}) {
  const cu = !!o.cuerda;
  const sp = {
    musculos: [['triceps']], tempo: TEMPO.aislado,
    cuerpo(p, M) { return { pelvis: dePie(M, 14, 14), pitch: 14, curva: 2, cabeza: 6 }; }, // ronda 4: algo más inclinado: la barra acaba delante de los muslos sin chocar
    manos(p, A) {
      // ronda 4: codos FIJOS pegados al costado (antes el brazo iba de 0,18 a 0,06 hacia atrás: el codo se desplazaba) y
      // extensión casi completa abajo (~170°). v247: los codos 12 cm por delante (antes 6) y el antebrazo acaba a 10° (antes 3°): la barra termina delante de la cadera de los avatares nuevos
      const q = suave(p), t = lerp(96, cu ? 10 : 17, q) * RAD;
      // v252: con barra, el codo 16° por delante del costado: la barra acaba delante de los muslos por sí sola (con caderas anchas
      // la corrección automática se apagaba abajo y la barra entraba en el muslo)
      const dB = V(0.06, -1, cu ? 0.12 : 0.29), dA = V(cu ? lerp(-0.12, 0.24, q) : lerp(-0.14, -0.04, q), -Math.cos(t), Math.sin(t));
      const palma = cu ? V(-1, 0, 0) : V(0, -Math.sin(t), -Math.cos(t));
      return brazosP(this, A, dB, dA, palma, { cierre: 1 });
    },
    enganche(p, A) { const m = this.manos(p, A); return cu ? centro(m).add(V(0, 0.12, 0.1)) : centro(m); }, // v247: nudo de la cuerda 10 cm por delante de las manos (antes 2 cm: abajo quedaba dentro del cuerpo)
    puntoCable(p, A) { return this.enganche(p, A); },
    partes(mats) { return cu ? [cuerda(mats, (p, A) => this.enganche(p, A))] : [barraCorta(mats, 0.48)]; },
    piernas() { return piernasPie(0.15); },
    pies: PIES, vistas: { lado: { az: 80, el: 10 }, frente: { az: 25, el: 14 }, atras: { az: 200, el: 18 }, arriba: { az: 60, el: 55 } },
    rom: codosROM([70, 110], [155, 180])
  };
  return conPila(sp, 0, 0.9, V(0, 2.05, 0.9)); // v247: la persona un paso más atrás (polea y columna a 0,9 m): con la inclinación de 14°, el esternón de los avatares nuevos queda a ~0,24 m y el cable lo rozaba
}
SPECS.tricepsCuerda = Object.assign(empuje({ cuerda: true }), { quieto: true }); // v247: sin la capa «vivo» (la cuerda tiene un quiebre en el tirón que el balanceo volvía un salto)
SPECS.tricepsPolea = anchoFijo(Object.assign(empuje(), { quieto: true })); // v247: sin «vivo»: el cable pasa a centímetros del abdomen

// extensión por encima de la cabeza: el brazo apunta arriba y el antebrazo baja por detrás de la cabeza
function nuca(o = {}) {
  const cu = !!o.cuerda, una = !!o.una, B0 = 14;
  const sp = {
    musculos: [['triceps']], tempo: TEMPO.aislado,
    cuerpo(p, M) {
      if (o.sentado) return { pelvis: sentado(M, 0.48), pitch: -4, curva: -2, cabeza: 4 };
      return { pelvis: dePie(M, 22, 12), pitch: 22, curva: -3, cabeza: -6 };
    },
    manos(p, A) {
      // v248: brazo corto: el brazo se adelanta algo más (si no, la cuerda y el cable pasaban por la cabeza)
      const B = B0 + (o.polea && this.M ? Math.max(0, 0.298 - this.M.brazo) * 300 : 0);
      // con la mancuerna, abajo el codo se cierra a 62° (con 48° el disco se metía en el brazo de un avatar musculoso)
      const q = suave(p), g = (B - (180 - lerp(una ? 62 : 48, 179, q))) * RAD; // ronda 4: extensión completa arriba (antes ~166° medidos)
      // ronda 3 #183: con la mancuerna, las DOS manos la sujetan juntas (brazos cerrados, codos al frente)
      // ronda 4: con barra, codos cerrados a la anchura de los hombros (brazo y antebrazo en el mismo plano sagital: sin abrirse)
      const dB = V(una ? -0.42 : cu ? 0.07 : 0.0, Math.cos(B * RAD), Math.sin(B * RAD)), dA = V(una ? -0.5 : cu ? lerp(-0.02, 0.12, q) : -0.015, Math.cos(g), Math.sin(g));
      const palma = cu || una ? V(-1, 0, 0) : V(0, -Math.sin(g), Math.cos(g));
      if (una) {
        // v255: las DOS palmas bajo el disco de arriba y la mancuerna colgando entre las manos (una mano se cerraba en el aire)
        const e = lerp(0, 60, q) * RAD, d = V(0, Math.cos(g + e * -1), Math.sin(g + e * -1));
        const r = brazosP(this, A, V(0.06, dB.y, dB.z), V(-0.42, dA.y, dA.z), V(-0.25, -d.z, d.y), { cierre: 0.5, dedos: V(-0.3, d.y, d.z) });
        const w = suave(Math.min(1, q * 1.5)), t = 52 * w * RAD, x = V(0, Math.cos(t), Math.sin(t)); // arriba se inclina: el disco de abajo pasa por detrás de la cabeza
        r.G = { grip: centro(r).addScaledVector(x, -0.03).add(V(0, 0.01 * w, -0.03 * w)), dir: V(0, -x.z, x.y), eje: x, polo: V(0, 0, -1) };
        return r;
      }
      const r = brazosP(this, A, dB, dA, palma, { cierre: 1 });
      return r;
    },
    piernas(p, A, M) {
      if (o.sentado) return piernasSentado(A, M, 0.22);
      return { pie: { L: pie(0.14, 0.25, n(0.1, 0, 1)), R: pie(-0.14, -0.22, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } };
    },
    pies: PIES, vistas: { lado: { az: 90, el: 10 }, frente: { az: 30, el: 14 }, atras: { az: 200, el: 20 }, arriba: { az: 60, el: 55 } },
    rom: codosROM([35, 80], [150, 180])
  };
  // respaldo bajo (hasta debajo de los hombros): la mancuerna y los antebrazos bajan por detrás de la cabeza sin chocar
  if (una) Object.assign(sp, { equipo: { tipo: 'mancuernas', manos: ['G'], una: true }, props(mats, A0, M) { const g = asiento(mats, A0, 0.48, 0.32); g.add(respaldo(mats, A0, M, { ancho: 0.3, hasta: -0.1 })); return g; } });
  if (o.polea) {
    sp.enganche = function (p, A) { const m = this.manos(p, A); const c = centro(m); return cu ? c.addScaledVector(V(0, 2.2, -0.55).sub(c).normalize(), 0.12) : c; }; // v261: la cuerda tira hacia la polea, tensa (colgaba y rozaba la nuca)
    sp.puntoCable = function (p, A) { return this.enganche(p, A); };
    sp.partes = function (mats) { return cu ? [cuerda(mats, (p, A) => this.enganche(p, A))] : [barraCorta(mats, 0.4)]; };
    // ronda 3 #178–#180: polea ALTA detrás (por encima de la cabeza): el cable va de la polea a las manos sin tocar la espalda
    return conPila(sp, 0, -0.85, V(0, 2.2, -0.55)); // v248: algo más cerca (cable más empinado, pasa sobre una cabeza más alta respecto de las manos) · ronda 4: polea más alta: con los brazos estirados el cable pasa por encima de la cabeza
  }
  return sp;
}
SPECS.tricepsNucaPolea = nuca({ polea: true, cuerda: true });
SPECS.tricepsNucaPoleaBarra = nuca({ polea: true });
SPECS.tricepsNucaMancuerna = nuca({ una: true, sentado: true });

// press francés: tumbado, los brazos casi verticales; la barra baja hacia la frente doblando solo los codos
function frances(o = {}) {
  const B0 = 22; // ronda 3 #181/#182: brazos algo inclinados hacia la cabeza
  const sp = {
    equipo: o.manc ? { tipo: 'mancuernas' } : { tipo: 'barra' }, musculos: [['triceps']], tempo: TEMPO.aislado,
    cuerpo(p, M) { const t = tumbado(M, 0.44); return { pelvis: t.pelvis, pitch: t.pitch, curva: -2, cabeza: 0 }; },
    manos(p, A) {
      const B = B0;
      const q = suave(p), g = (B + (180 - lerp(80 + Math.max(0, 0.298 - this.M.brazo) * 200, 179, q))) * RAD; // v248: brazo corto: el codo baja algo menos (la barra tocaba la frente) // ronda 4: extensión completa (antes ~167° medidos) // abajo la barra (o las mancuernas) baja DETRÁS de la cabeza, a la altura de la coronilla
      const dB = V(o.manc ? 0.12 : 0.07, Math.sin(B * RAD), Math.cos(B * RAD)), dA = V(o.manc ? 0.02 : -0.05, Math.sin(g), Math.cos(g));
      const palma = o.manc ? V(-1, 0, 0) : V(0, -Math.cos(g), Math.sin(g));
      return brazosP(this, A, dB, dA, palma, { cierre: 1 });
    },
    piernas(p, A, M) { const z = A.caderaM.z + M.muslo * 0.95; return { pie: { L: pie(0.3, z, n(0.18, -0.05, 1)), R: pie(-0.3, z, n(-0.18, -0.05, 1)) }, rodilla: { L: n(0.2, 1, 0.6), R: n(-0.2, 1, 0.6) } }; },
    props(mats) { return bancoPlano(mats); },
    pies: PIES, vistas: VISTAS.tumbado, rom: codosROM([65, 100], [150, 180])
  };
  if (!o.manc) sp.barra = function (p, A) { return { pos: centro(this.manos(p, A)), eje: V(1, 0, 0) }; };
  return sp;
}
SPECS.pressFrances = frances();
SPECS.pressFrancesMancuernas = frances({ manc: true });

// patada de tríceps con mancuerna: la postura del remo a una mano; el brazo pegado al tronco y el antebrazo se estira atrás
SPECS.patadaTriceps = Object.assign(Object.create(SPECS.remoMancuerna), {
  musculos: [['triceps']], tempo: TEMPO.aislado, libreMuslos: true, // ronda 4b: el empuje contra el muslo frenaba la mancuerna y soltaba el codo de golpe
  cuerpo(p, M) { const c = SPECS.remoMancuerna.cuerpo.call(this, 0, M); c.giro = 0; return c; },
  manos(p, A, M) {
    const base = SPECS.remoMancuerna.manos.call(this, 0, A, M), q = suave(p), t = lerp(6, 92, q) * RAD;
    // ronda 3 #184: el brazo queda PARALELO al tronco (codo alto, junto a las costillas) y solo se mueve el antebrazo:
    // de vertical hacia el suelo a estirado en línea con el brazo; agarre neutro constante (sin torsiones de la malla)
    const dB = A.uPecho.clone().negate().addScaledVector(A.nPecho, -0.12).add(V(0.16, 0, 0)).normalize();
    const dA = V(0, -1, 0).lerp(dB, 0.93 * suave(p)).normalize(); // ronda 4b: sin bloquear del todo el codo (singularidad del IK)
    const R = brazoFK(this, A, 'R', dB, dA, V(1, 0, 0), { cierre: 1 });
    return { L: base.L, R };
  },
  rom: [{ art: 'codo', lado: 'R', p0: [75, 115], p1: [150, 180] }]
});
// patada en polea baja: inclinado ~50°, el cable llega desde delante y abajo
SPECS.patadaTricepsPolea = conPila({
  musculos: [['triceps']], tempo: TEMPO.aislado, lineas: ['R'],
  cuerpo(p, M) { const c = caderaRod(M, 0, 158, -0.18, 0.13 - M.cadera.x); return { pelvis: pelvisDe(M, c.y, c.z, 50), pitch: 50, curva: -3, cabeza: -25 }; },
  manos(p, A, M) {
    const q = suave(p), t = lerp(0, 96, q) * RAD;
    const R = brazosP(this, A, V(0.12, -1, 0.2), V(0.04, -Math.sin(t), Math.cos(t)), V(-1, 0, 0), { cierre: 1 }).R;
    const L = brazosP(this, A, V(0.1, -0.6, 0.85), V(0.05, -0.95, 0.4), V(-0.3, 0, 1), { cierre: 0.2 }).L;
    return { L, R };
  },
  piernas() { return { pie: { L: pie(0.15, 0.12, n(0.1, 0, 1)), R: pie(-0.15, -0.12, n(-0.1, 0, 1)) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } }; },
  puntoCable(p, A, M) { return this.manos(p, A, M).R.grip.clone(); },
  partes(mats) { return maneralD(mats, ['R'], () => this._polea1); },
  pies: PIES, vistas: { lado: { az: 90, el: 12 }, frente: { az: 30, el: 20 }, atras: { az: 200, el: 25 }, arriba: { az: 60, el: 60 } },
  rom: [{ art: 'codo', lado: 'R', p0: [80, 130], p1: [150, 180] }]
}, -0.2, 0.95, V(-0.2, 0.15, 0.82));

// fondos en banco: manos en el borde del banco detrás de la cadera, piernas estiradas con los talones en el suelo
SPECS.fondosBanco = (() => {
  const yB = 0.45, zB = -0.3;
  return {
    equipo: { tipo: 'corporal' }, musculos: [['triceps'], ['pecho_inf', 'delt_ant']], tempo: TEMPO.normal,
    // v255: con la palma apoyada, la muñeca queda detrás del borde: la altura del hombro sale del ángulo del codo (86° → 177°)
    hombroObj(p, M) { const th = lerp(86, 177, suave(p)) * RAD, D2 = M.brazo ** 2 + M.antebrazo ** 2 - 2 * M.brazo * M.antebrazo * Math.cos(th), dz = 0.15 + M.mano, dx = 0.2 - M.hombro.x; return V(0, yB + M.apoyo + Math.sqrt(Math.max(0.01, D2 - dz * dz - dx * dx)), zB + 0.16); }, // ronda 3 #190: recorrido completo con el alcance real (hombro 17 cm por delante de las manos)
    cuerpo(p, M) {
      const pitch = -4, s = this.hombroObj(p, M), off = V(0, M.hombro.y, M.hombro.z).applyQuaternion(qX(pitch));
      return { pelvis: V(0, s.y - off.y, s.z - off.z), pitch, curva: -2, cabeza: 0 };
    },
    manos(p, A, M) { const r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * 0.21, yB, zB + 0.01), n(s * 0.12, 0, 1), V(0, -1, 0), V(s * 0.2, 0.1, -1), -0.7); return r; }, // v255: la palma apoyada en el borde y los dedos hacia delante (era un puño en el aire)
    piernas(p, A, M) {
      const r = { pie: {}, rodilla: { L: n(0.05, 1, 0.2), R: n(-0.05, 1, 0.2) } }, Lp = (M.muslo + M.tibia) * 0.97;
      for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A.cadera[k], dy = h.y - M.altoTalon(31); r.pie[k] = pie(s * 0.12, h.z + Math.sqrt(Math.max(0.01, Lp * Lp - dy * dy)), n(0, 0.6, 1), M.altoTalon(31) - M.tobillo + 0.085); }
      return r;
    },
    props(mats) { return apoyo(caja(mats, 'tapiz', 0.9, yB, 0.4, 0, yB / 2, zB - 0.2, 0.02)); },
    pies: [], vistas: { lado: { az: 90, el: 10 }, frente: { az: 30, el: 14 }, atras: { az: 160, el: 22 }, arriba: { az: 60, el: 55 } },
    rom: codosROM([70, 105], [160, 180])
  };
})();

// fondos en máquina: sentado, los mangos a los lados del tronco bajan hasta estirar los brazos
SPECS.fondosMaquina = conPila({
  musculos: [['triceps'], ['pecho_inf']], tempo: TEMPO.normal,
  cuerpo(p, M) { return { pelvis: sentado(M, 0.48), pitch: 4, curva: -2, cabeza: 0 }; },
  manos(p, A, M) {
    const q = suave(p), r = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) { const sh = A.hombro[k]; r[k] = mano(V(s * (Math.abs(sh.x) + 0.06), sh.y - lerp(M.alc(80), M.alc(174), q) + 0.02 /* ronda 3 #191: recorrido completo */, sh.z - lerp(0.11, 0, q) /* v255: el antebrazo, vertical */), V(0, -1, 0.1), V(-s, 0, 0), V(s * 0.2, 0, -1)); }
    return r;
  },
  piernas(p, A, M) { return piernasSentado(A, M, 0.2); },
  puntoCable(p, A, M) { return centro(this.manos(p, A, M)).add(V(0, 0, -0.35)); },
  partes(mats, A0, M) {
    const r = mangos(mats, ['L', 'R'], 0.16);
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      r.push(brazoMaquina(mats, A0.hombro[k].clone().add(V(s * 0.16, -0.25, -0.5)), k, V(0, 0, -0.1), 0.16));
    }
    r.push(yugo(mats, r.slice(2, 4), 0.08));
    return r;
  },
  props(mats, A0, M) { const g = asiento(mats, A0, 0.48, 0.34); g.add(respaldo(mats, A0, M, { ancho: 0.32, hasta: 0.22 })); const h = A0.hombro.L, y = h.y - 0.25, z = h.z - 0.57; g.add(caja(mats, 'marco', (h.x + 0.16) * 2 + 0.06, 0.06, 0.06, 0, y, z), ...aColumna(mats, y, z, -0.85)); return g; }, // v260: travesaño de los ejes
  pies: PIES, vistas: VISTAS.sentado, rom: codosROM([65, 110], [155, 180])
}, 0, -0.85, V(0, 2.2, -0.55));

// v255: vistas en las que ni la columna de la polea ni los postes tapan el cuerpo
for (const k of ['tricepsCuerda', 'tricepsPolea', 'curlMunecaPolea', 'tricepsMaquina', 'curlPredicadorMaquina', 'patadaTricepsPolea']) SPECS[k].vistas = Object.assign({}, SPECS[k].vistas, { frente: { az: 50, el: 14 } });
SPECS.colgarse.vistas = Object.assign({}, SPECS.colgarse.vistas, { lado: { az: 54, el: 10 } });
