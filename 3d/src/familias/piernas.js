// LODE · familias de PIERNAS (cuádriceps, isquios, glúteos, pantorrillas, aductores) + cuerpo completo (v207).
// Cada clip se escribe respecto del cuerpo medido (ver biblioteca.js). p = 0 estirado (abajo) … 1 contraído.
import * as THREE from 'three';
import {
  altoPuntillas, enPuntillas, zPuntillas,
  SPECS, V, n, lerp, suave, mano, pie, mir, espejo, dirAng, enPecho, enPelvis, brazoFK, parFK, brazosP, manosLibres, centro,
  caderaRod, pelvisDe, dePie, pies, anclasEn, largoTronco, colgando, claves, recorrido, distRod, pieA, pieSobre,
  banco, rack, caja, smith, cajon, esterilla, bancoInclinado, palanca, polea, columnaPolea, VISTAS, TEMPO,
  apoyo, contacto, respaldo, colocarRespaldo, bocaAbajo, smithGuia, pegarAPiernas, asasAsiento, tubo, cuerdaPunos
} from '../biblioteca.js';
import { soportePolea, viga, corredera, leva, yugo, tobillera } from '../agarres.js';
import { baseQ } from '../cuerpo.js';
const RAD = Math.PI / 180;
const qX = (g) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), g * RAD);
const LP = ['PL', 'PR'];
const PIES = [['LeftFoot', 0.08, 0.13], ['RightFoot', 0.08, 0.13]];
const VB = { lado: { az: 62, el: 12 }, frente: { az: 18, el: 12 }, atras: { az: 200, el: 18 }, arriba: { az: 60, el: 55 } }; // con barra: el lado no queda tapado por los discos
const rodROM = (a, b, c = [160, 180]) => [{ art: 'rodilla', lado: 'L', p0: [a, b], p1: c }, { art: 'rodilla', lado: 'R', p0: [a, b], p1: c }];
const mancuernasColgando = (sp, A, o = {}) => ({ L: colgando(sp, A, 'L', o.palma && enPecho(A, o.palma), o), R: colgando(sp, A, 'R', o.palma && enPecho(A, mir(o.palma)), o) });
// v208: barra en la espalda (sentadilla, Smith, búlgara, zancadas, buenos días, gemelos): manos algo más abiertas y los codos
// separados del tronco, hacia fuera y abajo (antes quedaban pegados a las costillas)
// v248: asas de los asientos más altas para brazos cortos (alcance < 0,6 m: la mujer); 0 con el avatar de referencia
const altoAsa = (M) => Math.max(0, 0.6 - ((M && M.alcance) || 0.6)) * 1.05;
function manosEspalda(A, b) {
  // v248: el agarre se cierra con brazos más cortos (mujer): con 0,46 m el brazo quedaba casi horizontal y el deltoides
  // posterior tocaba la barra; con el avatar de referencia (alcance 0,608 m) no cambia
  const r = {}, kA = A.M && A.M.alcance ? Math.min(1, 0.5 + 0.5 * A.M.alcance / 0.608) : 1;
  for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * 0.46 * kA, b.y, b.z), enPecho(A, V(-s * 0.05, 1, -0.2)), enPecho(A, V(0, 0, 1)), enPecho(A, V(s * 0.95, -1, -0.15)));
  return r;
}
// v208: rack frontal (sentadilla frontal, cargada, thruster): la barra descansa en los deltoides y en los dedos, codos altos y
// hacia delante; el antebrazo queda por debajo de la barra sin tocarla. t = 0 rack … 1 brazos arriba (thruster)
function manoRack(A, b, k, t = 0) {
  const s = k === 'L' ? 1 : -1;
  // v255: manos por fuera de los hombros y dedos hacia arriba y atrás: la muñeca se dobla ~45°, no 130°
  const dedos = enPecho(A, V(s * lerp(0.25, -0.05, t), lerp(0.8, 1, t), lerp(-0.55, -0.12, t)));
  const palma = enPecho(A, V(0, lerp(0.55, 0.1, t), lerp(0.8, 1, t)));
  // el codo va delante en el rack, baja por delante al empezar a empujar y acaba por fuera (curva de Bézier: nunca se alinea con el brazo)
  const u = 1 - t, polo = enPecho(A, V(s * (-0.6 * u * u + 0.4 * u * t + t * t), -0.5 * u * u - 2.4 * u * t - 0.3 * t * t, 0.62 * u * u + 1.6 * u * t + 0.3 * t * t));
  return mano(V(s * (Math.abs(A.hombro[k].x) + 0.12), b.y, b.z), dedos, palma, polo, lerp(0.55, 1, t));
}
// equipo de pila con su columna: el cable va del punto móvil a una polea, sube a la polea de arriba y baja a la pila
function conPila(spec, xPila, zPila, polea1) {
  spec.equipo = { tipo: 'pila' };
  spec.pila = V(xPila, 0, zPila);
  spec._polea1 = polea1;
  spec.cables = function (p, A, M) { const q = this.puntoCable(p, A, M); return [[q, this._polea1.clone(), V(xPila, 2.23, zPila), null]]; };
  spec.subida = function (p, A, M) { return Math.max(0, this.puntoCable(p, A, M).distanceTo(this._polea1) - this.puntoCable(0, anclasEn(this, 0), M).distanceTo(this._polea1)) * (this.ratio || 1); };
  const props = spec.props;
  spec.props = function (mats, A0, M) { const g = props ? props.call(this, mats, A0, M) : new THREE.Group(); g.add(columnaPolea(mats, zPila, 2.2, xPila), soportePolea(mats, this._polea1, zPila, xPila)); return g; };
  return spec;
}
// subida inversa: cuando el punto se ACERCA a la polea al contraer (prensa, extensión): sube lo que se acorta desde p = 0
// Smith: la barra va en la espalda en cada fase y la guía (inclinada si hace falta) pasa por las posiciones de p = 0 y p = 1
function conSmith(sp, barraEn) {
  sp.barraFija = true; // va por las guías: las manos la siguen, no la mueven
  sp.barra = function (p, A) { if (!this._guia || this._guiaM !== this.M) { this._guiaM = this.M; this._guia = smithGuia(barraEn(anclasEn(this, 0)), barraEn(anclasEn(this, 1))); } const g = this._guia; const b = barraEn(A); b.z = g.en(b.y); return { pos: b, eje: V(1, 0, 0) }; };
  const pr = sp.props;
  sp.props = function (mats, A0, M) { const g = pr ? pr.call(this, mats, A0, M) : new THREE.Group(); this.barra(0, A0); g.add(smith(mats, this._guia.z0, 2.1, this._guia.incl)); return g; };
  return sp;
}
// rodillo de una palanca colocado sobre la tibia: «lado» +1 delante (empeine/espinilla), −1 detrás (gemelo/tendón)
function rodilloTibia(kn, s, ant, M, lado, sube = 0.075) { return kn.clone().addScaledVector(s, M.tibia - sube).addScaledVector(ant, lado * 0.09); }
function subidaAcerca(spec) {
  spec.subida = function (p, A, M) { const d0 = this.puntoCable(0, anclasEn(this, 0), M).distanceTo(this._polea1); return Math.max(0, d0 - this.puntoCable(p, A, M).distanceTo(this._polea1)) * (this.ratio || 1); };
  return spec;
}

/* =====================================================================
   SENTADILLAS
   ===================================================================== */
// barra alta en la espalda (o delante en la frontal): cadera atrás, rodillas sobre las puntas, barra sobre el medio del pie
function sentadilla(o = {}) {
  const sp = {
    equipo: { tipo: 'barra' }, barraFija: true, // apoyada en la espalda o en los hombros
    musculos: o.frontal ? [['cuadriceps'], ['gluteos'], ['abs_sup']] : [['cuadriceps'], ['gluteos'], ['isquios', 'aductores']],
    tempo: { con: 1.1, arriba: 0.4, exc: 1.9, abajo: 0.3 },
    lineas: LP,
    stance: 0.2,
    cad(p, M) { const q = suave(p); return caderaRod(M, 0, lerp(o.rodAbajo || 80, 176, q), lerp(-(o.atras != null ? o.atras : 0.2), -0.01, q), this.stance - M.cadera.x - 0.03); },
    cuerpo(p, M) {
      const c = this.cad(p, M), L = largoTronco(M) + 0.04;
      let pitch = Math.asin(Math.max(0, Math.min(0.9, (0.04 - c.z + 0.07 * (o.frontal ? -1 : 1)) / L))) / RAD;
      if (o.frontal) pitch *= 0.55;
      pitch = Math.max(pitch, lerp(o.frontal ? 12 : 22, 3, suave(p)));
      return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: -4, cabeza: -pitch * 0.55 };
    },
    barra(p, A) {
      const b = o.frontal ? A.rack() : A.detras(A.M.barraEspalda, 0.022 + A.M.barraFuera);
      return { pos: b, eje: V(1, 0, 0) };
    },
    manos(p, A, M) {
      const b = this.barra(p, A, M).pos, r = {};
      for (const [k, s] of [['L', 1], ['R', -1]]) {
        if (o.frontal) r[k] = manoRack(A, b, k);
        else Object.assign(r, manosEspalda(A, b));
      }
      return r;
    },
    // v252: abajo las rodillas siguen las puntas; al estirar las piernas el fémur rota hacia dentro y las rótulas miran casi al frente
    piernas(p) { const a = lerp(24, 7, suave(p)); return { pie: { L: pie(this.stance, 0, dirAng(22, -6)), R: pie(-this.stance, 0, dirAng(-22, -6)) }, rodilla: { L: dirAng(a, 0), R: dirAng(-a, 0) } }; },
    props(mats, A0, M) { const g = new THREE.Group(); if (!o.smith) { const yB = this.barra(1, anclasEn(this, 1), M).pos.y - 0.035; g.add(rack(mats, -0.4, yB + 0.32, yB)); } return g; },
    pies: PIES, sombrasFijas: [[0, 0, 0, 0.5, 0.4, 0.5]], vistas: VB,
    rom: rodROM(62, 100)
  };
  return o.smith ? conSmith(sp, (A) => A.detras(A.M.barraEspalda, 0.022 + A.M.barraFuera)) : sp;
}
SPECS.sentadilla = sentadilla();
SPECS.sentadillaSmith = sentadilla({ smith: true, atras: 0.12 });
SPECS.sentadillaFrontal = sentadilla({ frontal: true, atras: 0.12, rodAbajo: 76 });

// sentadilla con el peso delante del pecho (goblet) o colgando entre las piernas (sumo con mancuerna): una mancuerna, dos manos
function sentadillaMancuerna(o = {}) {
  const sumo = !!o.sumo;
  return {
    equipo: { tipo: 'mancuernas', manos: ['G'] },
    musculos: sumo ? [['aductores', 'gluteos'], ['cuadriceps']] : [['cuadriceps'], ['gluteos']],
    tempo: TEMPO.normal, lineas: LP,
    stance: sumo ? 0.40 : 0.19,
    cuerpo(p, M) {
      const q = suave(p);
      const c = caderaRod(M, 0, lerp(sumo ? 88 : 72, 176, q), lerp(sumo ? -0.08 : -0.13, -0.01, q), this.stance - M.cadera.x - (sumo ? 0.06 : 0.03));
      const pitch = lerp(sumo ? 24 : 26, 3, q);
      return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: -3, cabeza: -pitch * 0.6, esc: { L: [0, 0.01], R: [0, 0.01] } };
    },
    manos(p, A, M) {
      if (sumo) {
        // revisión #60: brazos rectos hacia delante y abajo, las dos manos juntas en la cabeza de arriba; la mancuerna cuelga DELANTE
        // de la entrepierna (entre los muslos abiertos) y no la atraviesa en ningún punto del recorrido
        const r = brazosP(this, A, V(-0.3, -1, 0.6), V(-0.3, -1, 0.6), V(-1, 0, 0), { cierre: 0.7 });
        const m = centro(r), up = enPecho(A, V(0, 1, 0));
        // revisión #60: a media bajada la cabeza de arriba rozaba la entrepierna: la mancuerna baja 3 cm en las manos en el tramo medio
        r.G = { grip: m.clone().addScaledVector(up, -0.115), dir: enPecho(A, V(0, 0, 1)), eje: up, polo: V(0, 0, -1) };
        return r;
      }
      // goblet: mancuerna vertical pegada al pecho, las manos debajo de la cabeza de arriba
      const r = brazosP(this, A, V(0.1, -0.9, 0.3), V(-0.75, 0.35, 0.55), V(-0.6, 0.6, 0.1), { cierre: 0.55 });
      const m = centro(r), up = enPecho(A, V(0, 1, 0));
      r.G = { grip: m.clone().addScaledVector(up, -0.03), dir: enPecho(A, V(0, 0, 1)), eje: up, polo: V(0, 0, -1) };
      return r;
    },
    piernas() { const a = sumo ? 40 : 20; return { pie: { L: pie(this.stance, 0, dirAng(a, -6)), R: pie(-this.stance, 0, dirAng(-a, -6)) }, rodilla: { L: dirAng(a + 4, 0), R: dirAng(-a - 4, 0) } }; },
    pies: PIES, sombrasFijas: [[0, 0, 0, 0.5, 0.4, 0.5]], vistas: VISTAS.pie,
    rom: rodROM(sumo ? 75 : 60, sumo ? 110 : 100)
  };
}
SPECS.sentadillaGoblet = sentadillaMancuerna();
SPECS.sentadillaSumoMancuerna = sentadillaMancuerna({ sumo: true });

// sin peso: brazos al frente para equilibrar
SPECS.sentadillaCorporal = Object.assign(sentadillaMancuerna(), {
  equipo: { tipo: 'corporal' },
  manos(p, A) { return brazosP(this, A, V(0.12, -0.05 - 0.15 * (1 - p), 1), V(0.08, -0.05 - 0.15 * (1 - p), 1), V(-0.3, -1, 0), { cierre: 0.2 }); }
});

// sentadilla sissy: talones arriba, rodillas muy adelante, cadera estirada y el tronco en línea con el muslo
SPECS.sentadillaSissy = {
  equipo: { tipo: 'corporal' }, musculos: [['cuadriceps']], tempo: TEMPO.lento, lineas: LP,
  cuerpo(p, M) {
    const q = suave(p), a = lerp(58, 6, q), b = lerp(-48, -3, q);
    const yT = altoPuntillas(M, lerp(42, 30, q));
    const kz = 0 + M.tibia * Math.sin(a * RAD), ky = yT + M.tibia * Math.cos(a * RAD);
    const hz = kz + M.muslo * Math.sin(b * RAD), hy = ky + M.muslo * Math.cos(b * RAD);
    const pitch = b * 0.9;
    return { pelvis: pelvisDe(M, hy, hz, pitch), pitch, curva: -3, cabeza: 6 * (1 - q) };
  },
  manos(p, A) { const r = brazosP(this, A, V(0.15, -0.1, 1), V(0.1, -0.05, 1), V(-0.3, -1, 0), { cierre: 0.25 }); return r; },
  piernas(p, A, M) {
    const ang = lerp(42, 30, suave(p));
    return { pie: { L: enPuntillas(M, 0.12, 0, ang), R: enPuntillas(M, -0.12, 0, ang) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } };
  },
  pies: PIES, vistas: VISTAS.pie, rom: rodROM(55, 100, [150, 180])
};

// sentadilla búlgara: pie de atrás sobre un banco, el de delante trabaja (izquierdo); mancuernas colgando o barra en Smith
function bulgara(o = {}) {
  const zD = 0.32, zB = -0.62, hB = 0.45;
  const sp = {
    equipo: o.smith ? { tipo: 'barra' } : { tipo: 'mancuernas' },
    musculos: [['cuadriceps'], ['gluteos']], tempo: TEMPO.normal, lineas: ['PL'],
    cad(p, M) { const q = suave(p); return caderaRod(M, zD, lerp(86, 172, q), lerp(-0.33, -0.22, q), 0.02); },
    cuerpo(p, M) { const c = this.cad(p, M), pitch = lerp(o.smith ? 8 : 16, 4, suave(p)); return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: -3, cabeza: -6 }; },
    manos(p, A, M) {
      if (o.smith) { const b = this.barra(p, A, M).pos, r = {}; Object.assign(r, manosEspalda(A, b)); return r; }
      return mancuernasColgando(this, A, { palma: V(-1, 0, 0) });
    },
    piernas(p, A, M) {
      return {
        pie: { L: pie(0.11, zD, dirAng(6, -6)), R: pieA(V(-0.12, hB + 0.062 + 0.008 * p, zB + 0.03), n(0, -0.3 - 0.07 * p, -1), n(0, -1, 0.3 + 0.07 * p)) /* v208: empeine apoyado en el banco (planta hacia arriba); v260: al subir el talón se eleva un poco (tobillo de la mujer) */ },
        rodilla: { L: dirAng(10, 0), R: n(-0.05, -1, 0.15) }
      };
    },
    props(mats) { const g = new THREE.Group(); const b = banco(mats, 0.5, hB); b.position.set(-0.12, 0, zB - 0.27); g.add(b); return g; },
    pies: PIES, sombrasFijas: [[-0.1, 0, -0.62, 0.3, 0.35, 0.5]], vistas: { lado: { az: 90, el: 10 }, frente: { az: 30, el: 12 }, atras: { az: 210, el: 18 }, arriba: { az: 70, el: 55 } },
    rom: [{ art: 'rodilla', lado: 'L', p0: [75, 105], p1: [155, 180] }]
  };
  return o.smith ? conSmith(sp, (A) => A.detras(A.M.barraEspalda, 0.032 + A.M.barraFuera)) : sp;
}
SPECS.bulgara = bulgara();
SPECS.bulgaraSmith = bulgara({ smith: true });

/* ---------- zancadas: paso adelante con la izquierda, la rodilla de atrás casi toca el suelo ---------- */
function zancada(o = {}) {
  const zD = 0.36, zT = -0.42;
  const sp = {
    equipo: o.barra || o.smith ? { tipo: 'barra' } : { tipo: 'mancuernas' },
    musculos: [['cuadriceps', 'gluteos'], ['isquios']], tempo: TEMPO.normal, lineas: LP,
    cad(p, M) { const q = suave(p); return caderaRod(M, zD, lerp(88, 168, q), lerp(-0.36, -0.3, q), 0.02); },
    cuerpo(p, M) { const c = this.cad(p, M), pitch = lerp(6, 3, p); return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: -3, cabeza: -4 }; },
    manos(p, A) {
      if (this.barra) { const b = this.barra(p, A).pos, r = {}; Object.assign(r, manosEspalda(A, b)); return r; }
      return mancuernasColgando(this, A, { palma: V(-1, 0, 0) });
    },
    piernas(p, A, M = this.M) {
      const a = lerp(68, 46, suave(p)); // v255: de puntillas, la bola quieta y los dedos planos (atravesaban el suelo 5 cm); abajo el talón sube más
      return {
        pie: { L: pie(0.12, zD, dirAng(5, -6)), R: enPuntillas(M, -0.12, zPuntillas(M, zT + 0.06, a), a) },
        rodilla: { L: dirAng(8, 0), R: n(-0.05, -1, 0.35) }
      };
    },
    pies: PIES, vistas: { lado: { az: 90, el: 10 }, frente: { az: 28, el: 12 }, atras: { az: 205, el: 18 }, arriba: { az: 70, el: 55 } },
    rom: [{ art: 'rodilla', lado: 'L', p0: [80, 108], p1: [150, 180] }, { art: 'rodilla', lado: 'R', p0: [80, 125] }]
  };
  if (o.smith) return conSmith(sp, (A) => A.detras(A.M.barraEspalda, 0.032 + A.M.barraFuera));
  if (o.barra) { sp.barraFija = true; sp.barra = function (p, A) { return { pos: A.detras(A.M.barraEspalda, 0.022 + A.M.barraFuera), eje: V(1, 0, 0) }; }; }
  return sp;
}
SPECS.zancadaMancuernas = zancada();
SPECS.zancadaBarra = zancada({ barra: true });
SPECS.zancadaSmith = zancada({ smith: true });

// v208: ZANCADAS CAMINANDO de verdad: cada repetición avanza un paso y alterna la pierna (ciclo de 2 repeticiones). La cámara
// acompaña: el avatar se queda en su sitio y el suelo (franjas) se desplaza a la misma velocidad que el pie apoyado, de modo
// que el pie de apoyo no patina y el final del ciclo encaja exactamente con el principio.
function zancadaCaminando() {
  const PASO = 0.74, SP = PASO / 2;
  const sp = {
    equipo: { tipo: 'mancuernas' }, musculos: [['cuadriceps', 'gluteos'], ['isquios']], lineas: LP,
    tempo: { con: 1.1, arriba: 0.5, exc: 1.5, abajo: 0.5, ciclo: 2 },
    // s = momento dentro de la repetición; lado de la pierna que da el paso; avance de la cámara
    est(p) { const c = ((p % 1) + 1) % 1, r = Math.min(1, Math.floor(c * 2)), s = c * 2 - r; return { c, r, s, lado: r === 0 ? 'L' : 'R', cam: 2 * PASO * c - r * PASO }; },
    alturas(M) {
      if (this._h && this._hM === M) return this._h;
      this._hM = M;
      return (this._h = { pie: caderaRod(M, 0, 176, -0.02, 0.02).y, abajo: caderaRod(M, PASO, 90, -0.36, 0.02).y });
    },
    // trayectoria en el «mundo» de la repetición (el pie de atrás empieza en z = 0 y acaba junto al de delante en z = PASO)
    mundo(s, M) {
      const h = this.alturas(M), k = (a, b, x) => suave(Math.max(0, Math.min(1, (x - a) / (b - a))));
      const zH = lerp(lerp(lerp(-0.02, PASO * 0.32, k(0, 0.28, s)), PASO - 0.36, k(0.28, 0.5, s)), PASO - 0.02, k(0.62, 1, s));
      const yH = s < 0.28 ? lerp(h.pie, h.pie - 0.04, k(0, 0.28, s)) : s < 0.62 ? lerp(h.pie - 0.04, h.abajo, k(0.28, 0.5, s)) : lerp(h.abajo, h.pie, k(0.62, 0.95, s));
      const zD = lerp(0, PASO, k(0.02, 0.28, s)), yD = Math.sin(Math.PI * k(0.02, 0.28, s)) * 0.09;
      const zT = lerp(0, PASO, k(0.66, 0.98, s)), yT = Math.sin(Math.PI * k(0.66, 0.98, s)) * 0.1;
      const puntillas = s < 0.62 ? k(0.25, 0.48, s) : 1 - k(0.68, 0.98, s); // v255: el talón baja durante el paso, no antes de despegar
      return { zH, yH, zD, yD, zT, yT, puntillas };
    },
    cuerpo(p, M) { const e = this.est(p), w = this.mundo(e.s, M), pitch = 4; return { pelvis: pelvisDe(M, w.yH, w.zH - e.cam, pitch), pitch, curva: -3, cabeza: -4 }; },
    // ronda 4: por fuera de los muslos (la pierna de atrás, al pasar, empujaba la mancuerna 4 cm en un cuadro)
    libreMuslos: true, // v260: cuelgan bien separadas: la regla general las adelantaba de golpe al pasar la pierna
    manos(p, A) { return mancuernasColgando(this, A, { palma: V(-1, 0, 0), abre: 0.25 }); },
    piernas(p, A, M) {
      const M0 = M || this.M, e = this.est(p), w = this.mundo(e.s, M0), del = e.lado, tra = del === 'L' ? 'R' : 'L', x = (k) => (k === 'L' ? 0.12 : -0.12);
      const r = { pie: {}, rodilla: { L: n(0.06, -0.15, 1), R: n(-0.06, -0.15, 1) } };
      r.pie[del] = pieA(V(x(del), M0.tobillo + w.yD, w.zD - e.cam), n(x(del) * 0.4, 0, 1), V(0, 1, 0));
      r.pie[tra] = enPuntillas(M0, x(tra), zPuntillas(M0, w.zT + M0.pieZ, w.puntillas * 66) - e.cam, w.puntillas * 66, w.yT); // el pie de atrás se apoya en la punta
      // ronda 4b: al apoyar el pie delantero la cadera aún está atrás y el tobillo quedaba fuera del alcance de la pierna: el IK
      // la dejaba recta y la rodilla daba un tirón de 4 cm al volver a doblarse. Límite suave: la pierna nunca pasa del 99 %
      for (const k of ['L', 'R']) {
        const L = M0.piernaLargos[k][0] + M0.piernaLargos[k][1], h = A.cadera[k], v = r.pie[k].tobillo.clone().sub(h), d = v.length(), d0 = 0.95 * L, w0 = 0.04 * L;
        if (d > d0) r.pie[k].tobillo = h.clone().addScaledVector(v, (d0 + w0 * (1 - Math.exp(-(d - d0) / w0))) / d);
      }
      return r;
    },
    partes(mats) {
      // franjas del suelo que avanzan con el paso (la cámara sigue al avatar)
      const g = new THREE.Group();
      for (let i = -8; i <= 8; i++) { const f = contacto(caja(mats, 'marco', 1.1, 0.004, 0.035, 0, 0.002, i * SP, 0.001)); g.add(f); }
      g.userData.periodico = true; // las franjas se repiten cada SP: volver atrás SP no se ve (la revisión de saltos lo ignora)
      return [{ obj: g, upd: (p) => { const e = this.est(p); g.position.z = -((2 * PASO * e.c) % SP); } }];
    },
    pies: PIES, vistas: { lado: { az: 90, el: 10 }, frente: { az: 28, el: 12 }, atras: { az: 205, el: 18 }, arriba: { az: 70, el: 55 } },
    rom: []
  };
  return sp;
}
SPECS.zancadaCaminando = zancadaCaminando();

// subir al cajón: pie izquierdo arriba, el derecho acompaña hasta quedar de pie sobre el cajón
SPECS.stepUp = {
  equipo: { tipo: 'mancuernas' }, musculos: [['cuadriceps', 'gluteos']], tempo: { con: 1.1, arriba: 0.4, exc: 1.5, abajo: 0.4 }, lineas: ['PL'],
  hC: 0.45, zC: 0.25,
  cuerpo(p, M) {
    const q = suave(p);
    const c = caderaRod(M, this.zC, lerp(96, 176, q), lerp(-0.3, -0.03, q), 0.02, this.hC + 0.085);
    const pitch = lerp(20, 3, q);
    return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: -3, cabeza: -6 };
  },
  // ronda 4: las mancuernas cuelgan por fuera de los muslos (antes el muslo de la pierna que sube empujaba la mancuerna derecha
  // hacia delante en pocos cuadros: salto de 5 cm)
  manos(p, A) { return mancuernasColgando(this, A, { palma: V(-1, 0, 0), abre: 0.2 }); },
  piernas(p, A, M) {
    const t = suave(Math.max(0, (p - 0.3) / 0.7)); // el pie de atrás despega antes: con 0.45 la pierna llegaba a estirarse del todo (rodilla que saltaba)
    // pie derecho: del suelo (atrás) sube describiendo un arco hasta el cajón
    const zR = lerp(-0.12, this.zC, suave(Math.max(0, (t - 0.25) / 0.75))), yR = lerp(0.12, this.hC + 0.085, suave(Math.min(1, t * 1.6))) + Math.sin(t * Math.PI) * 0.1;
    const ang = lerp(30, 0, t);
    return {
      pie: { L: pie(0.11, this.zC, dirAng(4, -6), this.hC + 0.085), R: pieA(V(-0.11, yR + (M.tobillo - 0.085), zR), n(0, -Math.sin(ang * RAD), Math.cos(ang * RAD)), n(0, Math.cos(ang * RAD), Math.sin(ang * RAD))) },
      rodilla: { L: dirAng(8, 0), R: n(-0.05, 0, 1) }
    };
  },
  props(mats) { const g = new THREE.Group(); { const c = cajon(mats, this.hC, 0, this.zC + 0.03, 0.6, 0.42); c.material = mats.placa; g.add(c); } return g; },
  pies: PIES, vistas: VISTAS.pie, rom: [{ art: 'rodilla', lado: 'L', p0: [80, 110], p1: [160, 180] }]
};

/* ---------- máquinas de sentadilla (hack y péndulo): la espalda en el respaldo que se desliza por una guía ---------- */
function hack(o = {}) {
  const ang = o.ang || 45;                         // inclinación del respaldo respecto de la vertical
  const ax = n(0, Math.cos(ang * RAD), -Math.sin(ang * RAD)); // eje del tronco (hacia la cabeza)
  const zT = 0.42;                                  // tobillos sobre la plataforma
  // v208: plataforma de los pies inclinada (el borde delantero más alto), como en la máquina real; los pies apoyan en ella
  const inc = o.ang ? 15 : 20, nP = n(0, Math.cos(inc * RAD), -Math.sin(inc * RAD)), ySuela = 0.1;
  const suela = (x) => V(x, ySuela, zT);
  const sp = {
    musculos: [['cuadriceps'], ['gluteos']], tempo: TEMPO.normal, lineas: LP,
    hip1(M) { const c = caderaRod(M, zT, 168, -(o.dz || 0.48) /* v255: pies más adelantados; abajo el tobillo se doblaba 67° y la rodilla pasaba mucho de la punta */, 0.04, ySuela + 0.085); return V(0, c.y, c.z); },
    hip(p, M) {
      const h1 = this.hip1(M), d = distRod(M, o.rodAbajo || 78);
      const s = recorrido(h1, ax.clone().negate(), suela(0).addScaledVector(nP, M.tobillo), d);
      return h1.clone().addScaledVector(ax, -s * (1 - suave(p)) * (o.arco ? 1 : 1)).add(o.arco ? V(0, 0, -0.06 * Math.sin((1 - p) * Math.PI)) : V(0, 0, 0));
    },
    cuerpo(p, M) { const h = this.hip(p, M), pitch = -ang; return { pelvis: pelvisDe(M, h.y, h.z, pitch), pitch, curva: -2, cabeza: 14 }; },
    manos(p, A, M) {
      const r = {};
      for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A.hombro[k]; r[k] = mano(h.clone().addScaledVector(enPecho(A, V(1, 0, 0)), s * 0.13).addScaledVector(A.nPecho, 0.13).addScaledVector(A.uPecho, 0.02), enPecho(A, V(0, 1, 0.3)), enPecho(A, V(-s, 0, 0)), enPecho(A, V(s, -0.6, 0.2))); }
      return r;
    },
    piernas(p, A, M) {
      const d = (s) => n(s * 0.25, Math.sin(inc * RAD), Math.cos(inc * RAD)); // la punta sube por la pendiente
      return { pie: { L: pieSobre(M || this.M, suela(0.16), nP, d(1)), R: pieSobre(M || this.M, suela(-0.16), nP, d(-1)) }, rodilla: { L: dirAng(16, 0), R: dirAng(-16, 0) } };
    },
    puntoCable(p, A) { return A.hombroM.clone().addScaledVector(ax, 0.1).add(V(0, 0, -0.2)); },
    partes(mats, A0, M) {
      const g = new THREE.Group();
      const resp = apoyo(caja(mats, 'tapiz', 0.42, 1, 0.07, 0, 0, 0, 0.025)); g.add(resp);
      for (const s of [1, -1]) { const h = apoyo(caja(mats, 'tapiz', 0.09, 0.08, 0.2, 0, 0, 0, 0.03)); h.userData.s = s; g.add(h); }
      for (const s of [1, -1]) { const m = caja(mats, 'acero', 0.03, 0.03, 0.14, 0, 0, 0, 0.01); m.userData.s = s; m.userData.mango = true; g.add(m); }
      // v260: carro: dos travesaños detrás del respaldo con casquillos que corren por las guías
      const gu = this.guias(A0, M), tr = [0, 1].map(() => { const c = caja(mats, 'marco', gu.x * 2 + 0.02, 0.045, 0.045, 0, 1, 0, 0.008); c.userData.tr = true; return c; }), cs = [1, -1].flatMap((s) => [0, 1].map((i) => { const c = corredera(mats, gu.u); c.userData.s = s; c.userData.i = i; return c; })), car = new THREE.Group(); car.add(...tr, ...cs);
      return [{ obj: car, upd: (p, A) => {
        const nP = A.nPecho, b = A.pecho.clone().addScaledVector(nP, -(M.dzEspalda || 0.13) - 0.07);
        tr.forEach((t, i) => { const q = b.clone().addScaledVector(A.uPecho, i ? -0.28 : 0.08), s = q.clone().sub(gu.P).dot(gu.u), k = gu.P.clone().addScaledVector(gu.u, s); t.position.set(0, k.y, k.z); t.rotation.x = -gu.a; cs.filter((c) => c.userData.i === i).forEach((c) => c.position.set(c.userData.s * gu.x, k.y, k.z)); });
      }, anilla: () => V(-gu.x - 0.03, tr[0].position.y, tr[0].position.z) }, { obj: g, upd: (p, A) => {
        colocarRespaldo(resp, A, M, { hasta: 0.22, hueco: 0.02 });
        // hombreras sobre los trapecios (entre el cuello y el hombro) y mangos a los lados
        g.children.slice(1).forEach((h) => {
          const k = h.userData.s > 0 ? 'L' : 'R', hs = A.hombro[k];
          h.quaternion.copy(A.qPecho);
          if (h.userData.mango) { h.position.copy(this.manos(p, A, M)[k].grip); return; }
          h.position.copy(hs.clone().lerp(A.hombroM, 0.2).addScaledVector(A.uPecho, 0.14).addScaledVector(A.nPecho, -0.01));
        });
      } }];
    },
    // guías: rectas paralelas al tronco, por detrás de la espalda, del bastidor hasta un marco trasero
    guias(A0, M) { const a = ang * RAD * 0.98, u = V(0, Math.cos(a), -Math.sin(a)); let sale = 0; for (let dy = -0.45; dy <= 0.2; dy += 0.05) sale = Math.max(sale, M.espaldaZ(dy)); const P = A0.pecho.clone().setX(0).addScaledVector(V(0, Math.sin(a), Math.cos(a)), -(sale + (o.arco ? 0.19 : 0.125))); P.addScaledVector(u, (1 - P.y) / u.y); return { a, u, P, x: 0.32, bajo: P.clone().addScaledVector(u, -(P.y - 0.05) / u.y), alto: P.clone().addScaledVector(u, 0.95) }; },
    props(mats, A0, M) {
      const g = new THREE.Group();
      // plataforma inclinada: la cara de arriba pasa por las suelas; debajo, un soporte en cuña hasta la base
      const pl = apoyo(caja(mats, 'marco', 0.72, 0.04, 0.56, 0, 0, 0, 0.01)); pl.rotation.x = -inc * RAD; pl.position.copy(suela(0).addScaledVector(nP, -0.02)).add(V(0, 0, 0.04)); g.add(pl);
      const cu = caja(mats, 'marco', 0.6, 0.05, 0.42, 0, 0.05, zT + 0.02, 0.01); g.add(cu);
      for (const s of [1, -1]) { const pa = caja(mats, 'marco', 0.05, 0.16, 0.05, s * 0.3, 0.08, zT + 0.2, 0.005); g.add(pa); }
      for (const s of [1, -1]) { const gu = this.guias(A0, M), b = gu.bajo, t = gu.alto, X = V(s * gu.x, 0, 0); { const q = tubo(mats, b.clone().add(X), t.clone().add(X), 0.022); q.material = mats.aceroMate; g.add(q); }
        g.add(caja(mats, 'marco', 0.06, t.y - 0.03, 0.06, s * gu.x, (t.y - 0.03) / 2 + 0.02, t.z - 0.02)); if (s > 0) g.add(caja(mats, 'marco', gu.x * 2 + 0.06, 0.06, 0.06, 0, t.y - 0.02, t.z - 0.02), viga(mats, V(0, 0.05, t.z - 0.02), V(0, 0.05, -1.05), 0.06, 0.05)); }
      g.add(caja(mats, 'marco', 0.8, 0.05, 1.6, 0, 0.025, -0.3));
      return g;
    },
    pies: PIES, vistas: { lado: { az: 90, el: 10 }, frente: { az: 35, el: 14 }, atras: { az: 160, el: 22 }, arriba: { az: 70, el: 55 } },
    rom: rodROM(65, 100, [150, 180])
  };
  return subidaAcerca(conPila(sp, -0.8, -0.6, V(-0.8, 1.5, -0.3)));
}
SPECS.sentadillaHack = hack();
SPECS.sentadillaPendular = hack({ ang: 25, dz: 0.4, arco: true, rodAbajo: 72 });

/* ---------- prensa a 45°: sentado y recostado, los pies empujan la plataforma que corre por la guía ---------- */
function prensa(o = {}) {
  const r = n(0, Math.sin(45 * RAD), Math.cos(45 * RAD));           // dirección de la guía
  const sp = {
    // v208: prensa de DISCOS (sin pila ni polea): el carro lleva dos cuernos a los lados con los discos exactos
    equipo: { tipo: 'barra', cuernos: 0.4 },
    musculos: o.gemelo ? [['pantorrillas']] : [['cuadriceps'], ['gluteos']], tempo: o.gemelo ? TEMPO.aislado : TEMPO.normal, lineas: LP,
    cuerpo(p, M) { return { pelvis: V(0, 0.43 + M.atrasHips * 0.7, 0), pitch: -58, curva: 4, cabeza: 22 }; },
    // eje de los cuernos: detrás de la plataforma (lado contrario a los pies) y algo más abajo
    barra(p, A) { const M = this.M; return { pos: this.plataforma(p, A, M).addScaledVector(r, 0.16).add(V(0, -0.05, 0)), eje: V(1, 0, 0) }; },
    // punto medio de los tobillos: sobre la guía, a la distancia que da la rodilla pedida
    tob(p, A, M) {
      const h = A.caderaM, base = h.clone().add(V(0, 0.32, 0.11)); // v255: pies más arriba en la plataforma; abajo el tobillo se doblaba 54°
      const rod = o.gemelo ? 172 : lerp(o.rodAbajo || 82, 168, suave(p));
      const s = recorrido(base, r, h, distRod(M, rod));
      return base.addScaledVector(r, s);
    },
    plataforma(p, A, M) {
      const t = this.tob(o.gemelo ? 1 : p, A, M);
      // gemelos: el tobillo queda fijo y la bola del pie empuja la plataforma
      if (o.gemelo) { const a = lerp(-15, 25, suave(p)) * RAD; return t.clone().addScaledVector(r, M.tobillo * Math.cos(a) + Math.sin(a) * M.pieLargo + 0.05); }
      return t.clone().addScaledVector(r, M.tobillo);
    },
    manos(p, A, M) {
      const r2 = {};
      for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A.cadera[k]; r2[k] = mano(h.clone().add(V(s * 0.17, 0.06, 0.02)), n(0, 0, 1), V(-s, 0, 0), V(s * 0.5, 0, -1)); }
      return r2;
    },
    piernas(p, A, M) {
      const up = r.clone().negate(), dir = n(0, Math.cos(45 * RAD), -Math.sin(45 * RAD));
      const res = { pie: {}, rodilla: { L: n(0.15, 1, 0), R: n(-0.15, 1, 0) } };
      for (const [k, s] of [['L', 1], ['R', -1]]) {
        if (o.gemelo) {
          const t = this.tob(1, A, M).add(V(s * 0.13, 0, 0)), a = lerp(-15, 25, suave(p)) * RAD;
          const d = dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(r, Math.sin(a)).normalize();
          const u = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(dir, Math.sin(a)).normalize();
          res.pie[k] = pieA(t, d, u);
        } else res.pie[k] = pieA(this.tob(p, A, M).add(V(s * 0.14, 0, 0)), dir.clone().add(V(s * 0.25, 0, 0)), up);
      }
      return res;
    },
    partes(mats, A0, M) {
      // carro: plataforma + bastidor que sube por las guías + brazos hasta los cuernos de los discos
      const g = new THREE.Group(); const pl = caja(mats, 'marco', 0.62, 0.04, 0.52, 0, 0, 0, 0.01); pl.rotation.x = 45 * RAD; g.add(pl);
      const bt = caja(mats, 'acero', 0.74, 0.06, 0.06, 0, 0, 0, 0.01); bt.position.copy(r.clone().multiplyScalar(0.14).add(V(0, -0.05, 0))); g.add(bt);
      for (const sx of [1, -1]) { const br = caja(mats, 'acero', 0.05, 0.05, 0.2, sx * 0.36, 0, 0, 0.01); br.rotation.x = 45 * RAD; br.position.copy(r.clone().multiplyScalar(0.08).add(V(sx * 0.36, -0.03, 0))); g.add(br); }
      { // v260: casquillos sobre las guías y puntales a la plataforma
        const h = A0.caderaM, G = V(0, h.y + 0.5, h.z + 0.9), u = V(0, Math.SQRT1_2, Math.SQRT1_2), o0 = this.plataforma(0, A0, M).addScaledVector(r, 0.02);
        for (const s of [1, -1]) for (const e of [-0.13, 0.13]) { const q = o0.clone().addScaledVector(r, 0.05), k = G.clone().addScaledVector(u, q.sub(G).dot(u) + e).sub(o0); const c = corredera(mats, u, 0.026, 0.1); c.position.set(s * 0.35, k.y, k.z); g.add(c); if (e > 0) { const v = viga(mats, V(s * 0.35, k.y - u.y * 0.13, k.z - u.z * 0.13), V(s * 0.29, 0.02, 0), 0.05, 0.05); g.add(v); } }
      }
      return [{ obj: g, upd: (p, A) => g.position.copy(this.plataforma(p, A, M).addScaledVector(r, 0.02)) }];
    },
    props(mats, A0, M) {
      const g = new THREE.Group();
      const h = A0.caderaM;
      g.add(apoyo(caja(mats, 'tapiz', 0.45, 0.07, 0.36, 0, 0.42 - 0.035, h.z + 0.07, 0.025)));
      g.add(respaldo(mats, A0, M, { ancho: 0.45, hasta: 0.3 }));
      g.add(caja(mats, 'marco', 0.2, 0.36, 0.4, 0, 0.18, h.z));
      g.add(asasAsiento(mats, this, A0, M, 0.42));
      for (const s of [1, -1]) { // v260: guías del bastidor al marco delantero
        const G = V(s * 0.35, h.y + 0.5, h.z + 0.9), u = V(0, Math.SQRT1_2, Math.SQRT1_2), a = G.clone().addScaledVector(u, -0.8), b = G.clone().addScaledVector(u, 0.8);
        { const q = tubo(mats, a, b, 0.022); q.material = mats.aceroMate; g.add(q); } g.add(caja(mats, 'marco', 0.06, a.y, 0.06, s * 0.35, a.y / 2 + 0.02, a.z), caja(mats, 'marco', 0.06, b.y, 0.06, s * 0.35, b.y / 2 + 0.02, b.z));
        if (s > 0) g.add(caja(mats, 'marco', 0.76, 0.06, 0.06, 0, b.y - 0.01, b.z), caja(mats, 'marco', 0.76, 0.05, 0.05, 0, 0.32, b.z));
      }
      g.add(caja(mats, 'marco', 0.9, 0.05, 2.2, 0, 0.025, h.z + 0.6));
      return g;
    },
    pies: [], vistas: { lado: { az: 90, el: 12 }, frente: { az: 30, el: 16 }, atras: { az: 200, el: 25 }, arriba: { az: 100, el: 60 } },
    rom: o.gemelo ? [] : rodROM(70, 100, [150, 180])
  };
  return sp;
}
SPECS.prensa = prensa();
SPECS.pantorrillaPrensa = prensa({ gemelo: true });

/* ---------- extensión de cuádriceps: sentado, la rodilla en el eje de la máquina, el rodillo sobre el empeine ---------- */
function extension(o = {}) {
  const sp = {
    musculos: [['cuadriceps']], tempo: TEMPO.aislado, lineas: o.una ? ['PL'] : LP,
    asiento: 0.5,
    cuerpo(p, M) { return { pelvis: V(0, this.asiento + M.sentado + 0.012, -0.02), pitch: -8, curva: 0, cabeza: 4 }; },
    rodilla(A, M, k) { const h = A.cadera[k]; return V(h.x + (k === 'L' ? 0.03 : -0.03), h.y + 0.01, h.z + M.muslo); },
    ang(p, k) { return o.una && k === 'R' ? 0 : lerp(0, 80, suave(p)); }, // 0 = tibia vertical, 80 = casi recta
    tob(p, A, M, k) { const a = this.ang(p, k) * RAD, kn = this.rodilla(A, M, k); return kn.clone().add(V(0, -Math.cos(a) * M.tibia, Math.sin(a) * M.tibia)); },
    manos(p, A) { const r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A.cadera[k]; r[k] = mano(h.clone().add(V(s * 0.19, -0.02 + altoAsa(A.M), 0.06)), n(0, -0.2, 1), V(-s, 0, 0), V(s * 0.4, 0.2, -1)); } return r; },
    piernas(p, A, M) {
      const res = { pie: {}, rodilla: { L: n(0, 1, 0.3), R: n(0, 1, 0.3) } };
      for (const k of ['L', 'R']) { const a = this.ang(p, k) * RAD, s = V(0, -Math.cos(a), Math.sin(a)), ant = V(0, Math.sin(a), Math.cos(a)); res.pie[k] = pieA(this.tob(p, A, M, k), ant.clone().addScaledVector(s, 0.4), s.clone().negate().addScaledVector(ant, 0.3)); }
      return res;
    },
    puntoCable(p, A, M) { const kn = this.rodilla(A, M, 'L'); const a = this.ang(p, 'L') * RAD; return V(0, kn.y - 0.12 * Math.cos(a + 0.5), kn.z - 0.12 * Math.sin(a + 0.5)); },
    partes(mats, A0, M) {
      const kn = this.rodilla(A0, M, 'L');
      const pal = palanca(mats, V(0, kn.y, kn.z), (p, A) => { const a = this.ang(p, 'L') * RAD; return rodilloTibia(this.rodilla(A, M, 'L'), V(0, -Math.cos(a), Math.sin(a)), V(0, Math.sin(a), Math.cos(a)), M, 1); }, { largo: M.tibia, ancho: o.una ? 0.2 : 0.36, r: 0.045, x: 0.24 });
      pal.obj.children[1].position.x = o.una ? 0.13 : 0; apoyo(pal.obj.children[1]);
      return [pal];
    },
    props(mats, A0, M) {
      const g = new THREE.Group(), h = A0.caderaM;
      g.add(apoyo(caja(mats, 'tapiz', 0.42, 0.07, M.muslo * 0.8, 0, this.asiento - 0.035, h.z + M.muslo * 0.4 - 0.08, 0.025)));
      g.add(respaldo(mats, A0, M));
      g.add(caja(mats, 'marco', 0.25, this.asiento - 0.07, 0.4, 0, (this.asiento - 0.07) / 2, h.z + 0.1));
      g.add(asasAsiento(mats, this, A0, M, this.asiento));
      g.add(caja(mats, 'marco', 0.06, 0.4, 0.06, 0.27, this.asiento - 0.2, h.z + M.muslo));
      return g;
    },
    pies: [], sombrasFijas: [[0, 0, 0.2, 0.35, 0.55, 0.5]], vistas: VISTAS.sentado,
    rom: [{ art: 'rodilla', lado: 'L', p0: [80, 100], p1: [160, 180] }]
  };
  return conPila(sp, -0.55, -0.45, V(-0.55, 0.35, 0.3));
}
SPECS.extensionCuadriceps = extension();
SPECS.extensionUnaPierna = extension({ una: true });

/* =====================================================================
   BISAGRA DE CADERA: rumano, piernas rígidas, buenos días, peso muerto (convencional y sumo), pull through, swing
   ===================================================================== */
// tronco inclinado con los brazos verticales: la barra baja pegada a las piernas sobre el medio del pie
function bisagra(o = {}) {
  const atras = o.atras != null ? o.atras : 0.36, rodA = o.rodA || 160, zBar = 0.07;
  const sp = {
    equipo: { tipo: o.manc ? 'mancuernas' : 'barra' },
    musculos: o.musculos || [['isquios'], ['gluteos'], ['dorsal']], tempo: { con: 1.2, arriba: 0.4, exc: 2.6, abajo: 0.3 }, lineas: LP, // v208: bajada de 2,6 s
    // v248: brazos cortos (alcance < 0,6 m) → algo más de rodilla abajo: el peso llega a la espinilla sin que la mano salte
    cad(p, M) { const q = suave(p), kR = Math.max(0, 0.6 - (M.alcance || 0.6)) * 100; return caderaRod(M, 0, lerp(rodA - kR, 175, q), lerp(-atras, -0.02, q), 0.13 - M.cadera.x); },
    cuerpo(p, M) {
      const c = this.cad(p, M), L = largoTronco(M);
      // v208: el tronco gira de forma continua (antes el arcoseno saturaba abajo y el tronco daba un tirón al empezar a subir)
      const c0 = this.cad(0, M), p0 = Math.asin(Math.max(0, Math.min(0.97, (zBar - c0.z) / L))) / RAD;
      const pitch = o.espalda ? lerp(o.pitchA || 75, 3, suave(p)) : lerp(p0, 3, suave(p));
      return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: -3, cabeza: -pitch * 0.5, esc: { L: [0, 0.015], R: [0, 0.015] } };
    },
    manos(p, A, M) {
      if (o.espalda) { const b = this.barra(p, A).pos, r = {}; Object.assign(r, manosEspalda(A, b)); return r; }
      const M2 = M || this.M;
      if (o.manc) {
        const r = {};
        for (const [k, s] of [['L', 1], ['R', -1]]) { const d = V(s * (0.05 + (M2.abreBrazos || 0) * 0.6), -1, 0.1).normalize(); r[k] = brazoFK(this, A, k, d, d, V(0, 0, -1)); } // v248: más abiertas con caderas anchas
        return pegarAPiernas(this, p, A, M2, r, 0.085); // v208: las mancuernas bajan por delante de los muslos
      }
      const w = o.ancho || 0.24;
      const dL = V(w - A.hombro.L.x, -0.62, 0.01).normalize();
      return pegarAPiernas(this, p, A, M2, parFK(this, A, dL, dL, V(0, 0, -1))); // v208: la barra se desliza por las piernas
    },
    barra(p, A) {
      if (o.espalda) return { pos: A.detras(A.M.barraEspalda, 0.022 + A.M.barraFuera), eje: V(1, 0, 0) };
      const m = this.manos(p, A, this.M); return { pos: centro(m), eje: V(1, 0, 0) };
    },
    piernas() { return { pie: { L: pie(0.13, 0, dirAng(8, -6)), R: pie(-0.13, 0, dirAng(-8, -6)) }, rodilla: { L: dirAng(10, 0), R: dirAng(-10, 0) } }; },
    props(mats, A0) { const g = new THREE.Group(); if (o.smith) { this.barra(0, A0); g.add(smith(mats, this._zS)); } return g; },
    pies: PIES, vistas: o.manc ? VISTAS.pie : VB,
    rom: [{ art: 'cadera', lado: 'L', p0: [70, 125], p1: [160, 180] }]
  };
  // Smith: guía recta en z; v248: por delante del punto más adelantado que pide la barra libre (muslos gruesos)
  if (o.smith) {
    const m0 = sp.manos;
    sp.zGuia = function () { if (this._zS == null || this._zSM !== this.M) { this._zSM = this.M; this._zS = Math.max(zBar, ...[0, 0.25, 0.5, 0.75, 1].map((q) => centro(m0.call(this, q, anclasEn(this, q), this.M)).z)); } return this._zS; };
    // v255: las manos van con la barra por la guía (se quedaban 4–7 cm por detrás): el brazo, igual de estirado, se adelanta
    sp.manos = function (p, A, M) { const r = m0.call(this, p, A, M), z = this.zGuia(); for (const k of ['L', 'R']) { const h = A.hombro[k], c = r[k].grip, d2 = c.distanceToSquared(h); c.y = h.y - Math.sqrt(Math.max(0.01, d2 - (c.x - h.x) ** 2 - (z - h.z) ** 2)); c.z = z; } return r; };
    const b0 = sp.barra; sp.barra = function (p, A) { const r = b0.call(this, p, A); r.pos.z = this.zGuia(); return r; };
  }
  if (o.espalda) sp.barraFija = true; // apoyada en la espalda
  return sp;
}
SPECS.pesoMuertoRumano = bisagra();
SPECS.rumanoMancuernas = bisagra({ manc: true });
SPECS.rumanoSmith = bisagra({ smith: true });
SPECS.piernasRigidas = bisagra({ rodA: 172, atras: 0.4 });
SPECS.buenosDias = bisagra({ espalda: true, rodA: 165, atras: 0.3, pitchA: 72, musculos: [['isquios'], ['gluteos'], ['dorsal']] });

// peso muerto desde el suelo (convencional o sumo): barra a 22.5 cm (radio del disco), sube vertical sobre el medio del pie
function pesoMuerto(o = {}) {
  const sumo = !!o.sumo, st = sumo ? 0.36 : 0.15, zBar = 0.04, w = sumo ? 0.2 : 0.27;
  const yBar0 = o.rack ? 0.58 : 0.225;
  return {
    equipo: { tipo: 'barra' },
    musculos: o.musculos || (sumo ? [['gluteos', 'aductores'], ['cuadriceps'], ['isquios']] : [['isquios', 'gluteos'], ['dorsal', 'trap_sup'], ['cuadriceps']]),
    tempo: { con: 1.2, arriba: 0.5, exc: 1.6, abajo: 0.5 }, lineas: LP,
    // fase → altura de la barra; la cadera se coloca para que con los brazos rectos el puño quede en la barra
    yBar(p, M) { return lerp(yBar0, 0, 0) + (this.yTop(M) - yBar0) * suave(p); },
    yTop(M) { const c = caderaRod(M, 0, 176, -0.02, st - M.cadera.x - 0.03); return c.y - M.cadera.y + M.hombro.y - M.alc(178) + 0.01; },
    cuerpo(p, M) {
      const q = suave(p), L = largoTronco(M);
      // tronco: de inclinado (abajo) a vertical; cadera atrás lo que pide el equilibrio
      // v208: desde el suelo hasta las rodillas el tronco mantiene casi su ángulo (cadera y hombros suben juntos y las rodillas se
      // apartan de la barra); después, la cadera se extiende
      const p0 = sumo ? 40 : (o.rack ? 42 : 68), pR = o.rack ? p0 : p0 - 8, k0 = o.rack ? 0 : 0.42;
      // ronda 3 #117: una sola curva suave (antes dos tramos con un quiebro a la altura de las rodillas que se veía como un «brinco»)
      const pitch = k0 ? lerp(p0, 2, Math.pow(q, 2.4)) : lerp(pR, 2, suave(q));
      const zH = zBar - L * Math.sin(pitch * RAD) * 0.98 - (sumo ? 0 : 0.02);
      const yH = this.yBar(p, M) + M.alc(178) - L * Math.cos(pitch * RAD) * 0.99 - (M.hombro.y - L) * 0;
      return { pelvis: pelvisDe(M, yH + 0.0, zH, pitch), pitch, curva: -4, cabeza: -pitch * 0.45, esc: { L: [-0.01 * (1 - q), 0.01], R: [-0.01 * (1 - q), 0.01] } };
    },
    manos(p, A, M) { const dL = V(w - A.hombro.L.x, -0.6, 0).normalize(); return pegarAPiernas(this, p, A, M || this.M, parFK(this, A, dL, dL, V(0, 0, -1))); },
    barra(p, A) { const m = this.manos(p, A); return { pos: centro(m), eje: V(1, 0, 0) }; },
    piernas() { const a = sumo ? 35 : 6, ar = sumo ? a + 28 : a + 6; /* v208 sumo: rodillas hacia fuera sobre los pies, tibias casi verticales */ return { pie: { L: pie(st, 0, dirAng(a, -6)), R: pie(-st, 0, dirAng(-a, -6)) }, rodilla: { L: dirAng(ar, 0), R: dirAng(-ar, 0) } }; },
    props(mats) { const g = new THREE.Group(); if (o.rack) { g.add(rack(mats, 0.04, 1.6)); for (const s of [1, -1]) g.add(caja(mats, 'acero', 0.05, 0.04, 0.4, s * 0.56, yBar0 - 0.045, 0.04)); } return g; },
    pies: PIES, sombrasFijas: [[0, 0, 0.04, 0.6, 0.3, 0.5]], vistas: VB,
    rom: [{ art: 'cadera', lado: 'L', p1: [160, 180] }, { art: 'rodilla', lado: 'L', p1: [160, 180] }]
  };
}
SPECS.pesoMuertoSumo = pesoMuerto({ sumo: true });
SPECS.pesoMuerto = pesoMuerto();
SPECS.rackPull = pesoMuerto({ rack: true, musculos: [['gluteos', 'dorsal'], ['trap_sup'], ['isquios']] });

// pull through en polea baja: de espaldas a la polea, la cuerda entre las piernas, extensión de cadera
SPECS.pullThrough = conPila({
  libreMuslos: true, // las manos van ENTRE los muslos a propósito
  musculos: [['gluteos'], ['isquios']], tempo: TEMPO.normal, lineas: LP,
  cad(p, M) { const q = suave(p); return caderaRod(M, 0, lerp(150, 176, q), lerp(-0.3, -0.02, q), 0.2 - M.cadera.x); },
  cuerpo(p, M) { const c = this.cad(p, M), pitch = lerp(68, 3, suave(p)); return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: -3, cabeza: -pitch * 0.5 }; },
  manos(p, A, M) {
    const q = suave(p);
    // revisión #47: brazos rectos; abajo las manos (y la cuerda) quedan juntas BAJO LA ENTREPIERNA, entre los muslos y por
    // detrás de la línea de la cadera; arriba quedan delante de la cadera. Se interpola la dirección hombro → objetivo.
    const c = A.cadera.L.clone().add(A.cadera.R).multiplyScalar(0.5), r = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const h = A.hombro[k], abajo = c.clone().add(V(s * 0.035, -0.2, 0.06)).sub(h).normalize(), arriba = n(-s * 0.02, -1, 0.17 + Math.max(0, 0.608 - this.M.alcance) * 1.5); // v248: brazos cortos: arriba la cuerda queda a la altura de la pelvis, algo más adelante
      const d = abajo.clone().lerp(arriba, q).normalize();
      r[k] = brazoFK(this, A, k, d, d, V(-s, 0, 0), { dedos: d.clone().add(V(0, 0, -0.15)) });
      r[k].polo = n(s, 0.15, 0.2);   // v252: codos hacia fuera (casi rectos; hacia dentro tocaban el tronco)
    }
    return r;
  },
  piernas() { return { pie: { L: pie(0.24, 0, dirAng(20, -6)), R: pie(-0.24, 0, dirAng(-20, -6)) }, rodilla: { L: dirAng(22, 0), R: dirAng(-22, 0) } }; },
  puntoCable(p, A) { const c = centro(this.manos(p, A, this.M)); return c.addScaledVector(V(0, 0.12, -0.95).sub(c).normalize(), 0.13); }, // v255: el enganche queda detrás de las manos y la cuerda llega a los dos puños
  partes(mats) { return [cuerdaPunos(mats, (p, A) => this.puntoCable(p, A))]; },
  pies: PIES, vistas: VISTAS.pie, rom: [{ art: 'cadera', lado: 'L', p0: [80, 130], p1: [160, 180] }]
}, 0, -1.15, V(0, 0.12, -0.95));

// kettlebell swing: bisagra explosiva, la pesa rusa pasa entre las piernas y sube a la altura del pecho
SPECS.kettlebellSwing = {
  equipo: { tipo: 'mancuernas', manos: ['G'], kettlebell: true }, musculos: [['gluteos'], ['isquios'], ['dorsal']], tempo: TEMPO.explosivo, lineas: LP,
  cad(p, M) { const q = suave(p); return caderaRod(M, 0, lerp(150, 176, q), lerp(-0.3, -0.02, q), 0.22 - M.cadera.x); },
  cuerpo(p, M) { const c = this.cad(p, M), pitch = lerp(58 + Math.max(0, 0.608 - M.alcance) * 150, -2, suave(p)); return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: -3, cabeza: -pitch * 0.5 }; }, // v248: brazos cortos: bisagra más honda (la pesa llega entre los muslos)
  manos(p, A) {
    // revisión #49: brazos rectos; abajo las manos quedan bajo la entrepierna y la pesa pasa por detrás, entre los muslos;
    // arriba los brazos quedan horizontales a la altura del pecho. Manos juntas en el asa.
    const q = suave(p), c = A.cadera.L.clone().add(A.cadera.R).multiplyScalar(0.5), dd = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      // abajo las manos apuntan más bajo y algo más atrás que la entrepierna: el asa pasa entre los muslos sin rozarlos
      // (con muslos gruesos, a 17 cm bajo la cadera el hueco ya estaba cerrado)
      const abajo = c.clone().add(V(s * 0.05, -0.42, -0.06)).sub(A.hombro[k]).normalize(), arriba = n(-s * 0.2, 0.05, 1);
      dd[k] = abajo.lerp(arriba, q).normalize();
    }
    const L = brazoFK(this, A, 'L', dd.L, dd.L, V(-1, 0, 0), { cierre: 0.75 });
    const R = brazoFK(this, A, 'R', dd.R, dd.R, V(1, 0, 0), { cierre: 0.75 });
    const d = dd.L.clone().add(dd.R).normalize(), m = centro({ L, R });
    return { L, R, G: { grip: m.addScaledVector(d, 0.005), dir: d.clone(), eje: V(1, 0, 0), polo: V(0, 0, -1) } };
  },
  // pies algo más abiertos que la cadera y rodillas hacia fuera: deja hueco para que el asa pase entre los muslos
  piernas() { return { pie: { L: pie(0.355, 0, dirAng(28, -6)), R: pie(-0.355, 0, dirAng(-28, -6)) }, rodilla: { L: dirAng(48, 0), R: dirAng(-48, 0) } }; },
  pies: PIES, vistas: VISTAS.pie, rom: [{ art: 'cadera', lado: 'L', p0: [80, 130], p1: [165, 185] }]
};

/* =====================================================================
   FEMORALES
   ===================================================================== */
// tumbado boca abajo: el rodillo detrás de los tobillos sube hacia los glúteos
function curlTumbado(o = {}) {
  const hB = 0.55;
  const sp = {
    musculos: [['isquios'], ['pantorrillas']], tempo: TEMPO.aislado, lineas: LP,
    cuerpo(p, M) { if (this._baM !== M) { this._baM = M; this._ba = bocaAbajo(M, hB); } const b = this._ba; return { pelvis: b.pelvis.clone(), pitch: b.pitch, curva: 3, cabeza: -8 }; },
    rod(A, M, k) { const h = A.cadera[k]; return V(h.x * 0.9, h.y - 0.02, h.z - M.muslo); },
    phi(p) { return lerp(8, 112, suave(p)); },
    tob(p, A, M, k) { const f = this.phi(p) * RAD, kn = this.rod(A, M, k); return kn.clone().add(V(0, Math.sin(f) * M.tibia, -Math.cos(f) * M.tibia)); },
    manos(p, A) { const r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) { const sh = A.hombro[k]; r[k] = mano(V(s * 0.2, hB - 0.04, sh.z + 0.18), n(0, -0.3, 1), V(-s, 0, 0), V(s * 0.6, 0.3, -0.5)); } return r; },
    piernas(p, A, M) {
      const f = this.phi(p) * RAD, a = V(0, -Math.cos(f), -Math.sin(f)), s = V(0, Math.sin(f), -Math.cos(f));
      return { pie: { L: pieA(this.tob(p, A, M, 'L'), a.clone().addScaledVector(s, 0.25), s.clone().negate()), R: pieA(this.tob(p, A, M, 'R'), a.clone().addScaledVector(s, 0.25), s.clone().negate()) }, rodilla: { L: V(0, -1, 0), R: V(0, -1, 0) } };
    },
    puntoCable(p, A, M) { const kn = this.rod(A, M, 'L'), f = this.phi(p) * RAD + 1.2; return V(0, kn.y - 0.11 * Math.cos(f) * -1, kn.z - 0.11 * Math.sin(f)).add(V(0, -0.0, 0)); },
    partes(mats, A0, M) {
      if (o.mancuerna) return [];
      const kn = this.rod(A0, M, 'L');
      const pal = palanca(mats, V(0, kn.y, kn.z), (p, A) => { const f = this.phi(p) * RAD; return rodilloTibia(this.rod(A, M, 'L'), V(0, Math.sin(f), -Math.cos(f)), V(0, -Math.cos(f), -Math.sin(f)), M, -1); }, { largo: M.tibia, ancho: 0.34, r: 0.045, x: 0.22 });
      apoyo(pal.obj.children[1]); return [pal];
    },
    props(mats, A0, M) {
      const g = new THREE.Group(), h = A0.caderaM;
      const b = banco(mats, 1.0, hB); b.position.set(0, 0, h.z + 0.4); b.children[0].userData.apoyo = true; g.add(b);
      for (const s of [1, -1]) g.add(caja(mats, 'marco', 0.04, 0.04, 0.16, s * 0.2, hB - 0.04, A0.hombroM.z + 0.18));
      if (!o.mancuerna) { const kn = this.rod(A0, M, 'L'); g.add(caja(mats, 'marco', 0.06, kn.y - 0.06, 0.06, 0.3, (kn.y - 0.06) / 2, kn.z), viga(mats, V(0.3, kn.y - 0.03, kn.z), V(0.26, kn.y - 0.0, kn.z), 0.05, 0.05), caja(mats, 'marco', 0.36, 0.05, 0.06, 0.15, 0.03, kn.z)); } // v260: poste del eje de la palanca
      return g;
    },
    pies: [], vistas: VISTAS.tumbado, rom: [{ art: 'rodilla', lado: 'L', p0: [160, 180], p1: [55, 90] }]
  };
  if (o.mancuerna) {
    sp.equipo = { tipo: 'mancuernas', manos: ['G'] };
    sp.manos0 = sp.manos;
    sp.toleraDisco = true; // la mancuerna va apretada entre los pies: el disco de arriba se apoya en las plantas
    sp.manos = function (p, A, M) { const r = this.manos0(p, A, M); const f = this.phi(p) * RAD, a = V(0, -Math.cos(f), -Math.sin(f)), s = V(0, Math.sin(f), -Math.cos(f)); const t = this.tob(p, A, M, 'L'); t.x = 0; r.G = { grip: t.addScaledVector(a, 0.06).addScaledVector(s, 0.05), dir: a, eje: s.clone(), polo: V(0, 0, 1) }; return r; };
    sp.piernas0 = sp.piernas;
    sp.piernas = function (p, A, M) { const r = this.piernas0(p, A, M); r.pie.L.tobillo.x = 0.075; r.pie.R.tobillo.x = -0.075; /* ronda 3: tobillos algo más separados, el disco no atraviesa las tibias */ return r; };
    sp.rod = function (A, M, k) { const h = A.cadera[k]; return V(k === 'L' ? 0.07 : -0.07, h.y - 0.02, h.z - M.muslo); };
    return sp;
  }
  return conPila(sp, 0.7, -1.1, V(0.7, 0.4, -0.75));
}
SPECS.curlFemoralTumbado = curlTumbado();
SPECS.curlFemoralMancuerna = curlTumbado({ mancuerna: true });

// sentado: el rodillo por detrás de los tobillos empuja hacia abajo y atrás
function curlSentado() {
  const sp = {
    musculos: [['isquios']], tempo: TEMPO.aislado, lineas: LP, asiento: 0.5,
    cuerpo(p, M) { return { pelvis: V(0, this.asiento + M.sentado + 0.012, -0.02), pitch: -12, curva: 2, cabeza: 8 }; },
    rod(A, M, k) { const h = A.cadera[k]; return V(h.x * 0.95, h.y + 0.01, h.z + M.muslo); },
    th(p) { return lerp(12, 105, suave(p)); }, // 0 = tibia horizontal hacia delante, 90 = vertical abajo
    tob(p, A, M, k) { const t = this.th(p) * RAD, kn = this.rod(A, M, k); return kn.clone().add(V(0, -Math.sin(t) * M.tibia, Math.cos(t) * M.tibia)); },
    manos(p, A) { const r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A.cadera[k]; r[k] = mano(h.clone().add(V(s * 0.19, altoAsa(A.M), 0.1)), n(0, -0.2, 1), V(-s, 0, 0), V(s * 0.4, 0.2, -1)); } return r; },
    piernas(p, A, M) {
      const t = this.th(p) * RAD, s = V(0, -Math.sin(t), Math.cos(t)), ant = V(0, Math.cos(t), Math.sin(t));
      const r = { pie: {}, rodilla: { L: V(0, 1, 0.2), R: V(0, 1, 0.2) } };
      for (const k of ['L', 'R']) r.pie[k] = pieA(this.tob(p, A, M, k), ant.clone().addScaledVector(s, 0.2), s.clone().negate());
      return r;
    },
    puntoCable(p, A, M) { const kn = this.rod(A, M, 'L'), t = this.th(p) * RAD - 1.3; return V(0, kn.y - 0.12 * Math.sin(t), kn.z + 0.12 * Math.cos(t)); },
    partes(mats, A0, M) {
      const kn = this.rod(A0, M, 'L');
      const pal = palanca(mats, V(0, kn.y, kn.z), (p, A) => { const t = this.th(p) * RAD; return rodilloTibia(this.rod(A, M, 'L'), V(0, -Math.sin(t), Math.cos(t)), V(0, Math.cos(t), Math.sin(t)), M, -1); }, { largo: M.tibia, ancho: 0.34, r: 0.045, x: 0.24 });
      apoyo(pal.obj.children[1]);
      const pad = apoyo(caja(mats, 'tapiz', 0.4, 0.07, 0.16, 0, 0, 0, 0.03));
      return [pal, { obj: pad, upd: (p, A) => { const h = A.caderaM; pad.position.set(0, h.y + M.musloDelante + 0.04, h.z + M.muslo * 0.6); } }];
    },
    props(mats, A0, M) {
      const g = new THREE.Group(), h = A0.caderaM;
      g.add(apoyo(caja(mats, 'tapiz', 0.42, 0.07, M.muslo * 0.8, 0, this.asiento - 0.035, h.z + M.muslo * 0.4 - 0.08, 0.025)));
      g.add(respaldo(mats, A0, M));
      g.add(caja(mats, 'marco', 0.25, this.asiento - 0.07, 0.3, 0, (this.asiento - 0.07) / 2, h.z - 0.1));
      g.add(asasAsiento(mats, this, A0, M, this.asiento));
      g.add(caja(mats, 'marco', 0.06, 0.5, 0.06, 0.27, this.asiento - 0.15, h.z + M.muslo));
      return g;
    },
    pies: [], vistas: VISTAS.sentado, rom: [{ art: 'rodilla', lado: 'L', p0: [155, 180], p1: [60, 95] }]
  };
  return conPila(sp, -0.6, -0.45, V(-0.6, 0.35, 0.3));
}
SPECS.curlFemoralSentado = curlSentado();

// de pie a una pierna: el muslo quieto, la tibia sube hacia atrás contra el rodillo
SPECS.curlFemoralDePie = conPila({
  musculos: [['isquios']], tempo: TEMPO.aislado, lineas: ['PL'],
  cuerpo(p, M) { const c = caderaRod(M, -0.04, 176, -0.03, 0.13 - M.cadera.x); return { pelvis: pelvisDe(M, c.y, c.z, 14), pitch: 14, curva: 0, cabeza: -6 }; },
  phi(p) { return lerp(19, 100, suave(p)); },
  rod(A, M) { const h = A.cadera.L; return V(h.x, h.y - M.muslo * 0.995, h.z + 0.04); },
  tob(p, A, M) { const f = this.phi(p) * RAD, kn = this.rod(A, M); return kn.clone().add(V(0, -Math.cos(f) * M.tibia, -Math.sin(f) * M.tibia)); },
  manos(p, A) { const r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) { const sh = A.hombro[k]; r[k] = mano(V(s * 0.22, sh.y - 0.25, sh.z + 0.32), n(0, 0, 1), V(-s, 0, 0), V(s * 0.6, -0.5, -0.5)); } return r; },
  piernas(p, A, M) {
    const f = this.phi(p) * RAD, s = V(0, -Math.cos(f), -Math.sin(f)), a = V(0, -Math.sin(f), Math.cos(f));
    return { pie: { L: pieA(this.tob(p, A, M), a.clone().addScaledVector(s, lerp(-0.3, 0.2, suave(p))), s.clone().negate()), R: pie(-0.13, -0.04, dirAng(-6, -6)) }, rodilla: { L: V(0, 0, 1), R: dirAng(-8, 0) } };
  },
  puntoCable(p, A, M) { const kn = this.rod(A, M), f = this.phi(p) * RAD + 1; return V(0, kn.y - 0.12 * Math.cos(f), kn.z - 0.12 * Math.sin(f)); },
  partes(mats, A0, M) { const kn = this.rod(A0, M); const pal = palanca(mats, V(kn.x, kn.y, kn.z), (p, A) => { const f = this.phi(p) * RAD; return rodilloTibia(this.rod(A, M), V(0, -Math.cos(f), -Math.sin(f)), V(0, -Math.sin(f), Math.cos(f)), M, -1); }, { largo: M.tibia, ancho: 0.16, r: 0.045, x: 0.13 }); apoyo(pal.obj.children[1]); return [pal]; },
  props(mats, A0, M) {
    const g = new THREE.Group(), h = A0.caderaM, kn = this.rod(A0, M);
    const fr = A0.frente(-M.dyPecho + 0.08, 0.04 + 0.006); g.add(apoyo(caja(mats, 'tapiz', 0.36, 0.22, 0.08, 0, fr.y, fr.z, 0.025)));
    g.add(apoyo(caja(mats, 'tapiz', 0.14, 0.1, 0.1, kn.x, kn.y + 0.14, kn.z + M.musloDelante * 0.75 + 0.05 + 0.006, 0.03)));
    g.add(caja(mats, 'marco', 0.06, h.y + 0.3, 0.06, 0, (h.y + 0.3) / 2, fr.z + 0.12));
    g.add(caja(mats, 'marco', 0.6, 0.04, 0.1, 0, A0.hombroM.y - 0.27, A0.hombroM.z + 0.34));
    return g;
  },
  pies: [['RightFoot', 0.08, 0.13]], vistas: VISTAS.pie, rom: [{ art: 'rodilla', lado: 'L', p0: [160, 180], p1: [70, 100] }]
}, -0.7, -0.4, V(-0.7, 0.4, 0.0));

// curl nórdico: de rodillas con los tobillos sujetos, el cuerpo baja recto hacia delante frenando con los femorales
SPECS.curlNordico = {
  equipo: { tipo: 'corporal' }, musculos: [['isquios']], tempo: { con: 1.4, arriba: 0.5, exc: 2.6, abajo: 0.3 }, lineas: LP,
  th(p) { return lerp(62, 2, suave(p)); },
  cuerpo(p, M) {
    const t = this.th(p) * RAD, kn = V(0, 0.09, 0);
    const hy = kn.y + Math.cos(t) * M.muslo, hz = kn.z + Math.sin(t) * M.muslo;
    return { pelvis: pelvisDe(M, hy, hz, this.th(p)), pitch: this.th(p), curva: -2, cabeza: -8 };
  },
  manos(p, A, M = this.M) {
    // v255: abajo las palmas tocan el suelo bajo los hombros (lo atravesaban 6 cm); al subir quedan delante del pecho
    const r = brazosP(this, A, V(0.2, -0.75, 0.6), V(0.05, 0.1, 1), V(0, -1, 0.2), { cierre: 0.15 }), t = 1 - suave(Math.min(1, p / 0.45));
    if (t > 0) for (const [k, s] of [['L', 1], ['R', -1]]) { const sh = A.hombro[k], f = mano(V(sh.x + s * 0.06, 0.001, sh.z + 0.12), V(0, 0, 1), V(0, -1, 0), V(s, 0.2, -0.8), -1), m = r[k]; m.grip.lerp(f.grip, t); m.dir.lerp(f.dir, t).normalize(); m.eje.lerp(f.eje, t); m.eje.addScaledVector(m.dir, -m.eje.dot(m.dir)).normalize(); m.polo.lerp(f.polo, t).normalize(); m.cierre = lerp(0.15, -1, t); }
    return r;
  },
  piernas(p, A, M) {
    const r = { pie: {}, rodilla: { L: V(0, -1, 0.2), R: V(0, -1, 0.2) } };
    // el empeine apoyado en el tapiz: el pie apunta hacia atrás casi plano (apuntando abajo, los dedos atravesaban el tapiz)
    for (const [k, s] of [['L', 1], ['R', -1]]) r.pie[k] = pieA(V(s * 0.1, 0.11, -M.tibia + 0.005), n(0, -0.45, -1), n(0, -1, 0.45));
    return r;
  },
  props(mats, A0, M) { const g = new THREE.Group(); g.add(apoyo(caja(mats, 'tapiz', 0.5, 0.05, 0.6, 0, 0.025, -0.2, 0.02))); const r = apoyo(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.4, 16), mats.tapiz)); r.rotation.z = Math.PI / 2; r.position.set(0, 0.11 + M.tibiaAtras + 0.045 + 0.006, -M.tibia + 0.07); g.add(r); for (const s of [1, -1]) g.add(caja(mats, 'marco', 0.04, 0.3, 0.04, s * 0.22, 0.15, -M.tibia + 0.07)); return g; },
  pies: [], vistas: VISTAS.pie, rom: [{ art: 'rodilla', lado: 'L', p0: [130, 160], p1: [80, 100] }]
};

/* =====================================================================
   GLÚTEOS: hip thrust, puente, patadas, abducción / aducción
   ===================================================================== */
// la parte alta de la espalda apoyada en el canto del banco; la cadera sube hasta dejar el tronco horizontal
const AP_N0 = 0.012, AP_Y0 = 0.02;
function hipThrust(o = {}) {
  const hB = o.suelo ? 0.0 : 0.42;
  const sp = {
    equipo: o.corporal ? { tipo: 'corporal' } : { tipo: 'barra' }, barraFija: true, barraEnCadera: true, // apoyada en la cadera: se asienta en la piel medida
    musculos: [['gluteos'], ['isquios']], tempo: { con: 1, arriba: 0.6, exc: 1.6, abajo: 0.3 }, lineas: LP,
    // v255: en el puente, tumbado, los glúteos que sobresalen más que la espalda no se hunden en la esterilla
    pitch0(M) { let g = 0; for (let y = 0.2; y <= 0.36; y += 0.02) g = Math.max(g, M.espaldaZ(-y)); return -76 - Math.max(0, Math.atan2(g - M.espaldaZ(0.1), 0.4) / RAD); },
    pitch(p, M = this.M) { return lerp(o.suelo ? this.pitch0(M) : -38, o.suelo ? -103 : this.pitchArriba(M), suave(p)); },
    // arriba la cadera queda extendida (~170°): con la tibia vertical la rodilla está a «tibia» del suelo; se busca la inclinación
    // del tronco que deja el muslo y el tronco casi en línea (con una espalda gruesa la cadera quedaba alta y el muslo caía 21°)
    pitchArriba(M) {
      if (this._pa != null && this._paM === M) return this._pa;
      let mejor = -95, err = 9;
      for (let t = -100; t <= -78; t += 0.5) {
        const pe = this.pelvisEn(t, M), hy = pe.y + V(0, M.cadera.y, M.cadera.z).applyQuaternion(qX(t)).y, ky = 0.085 + M.tibia * 0.97;
        const a = Math.asin(Math.max(-1, Math.min(1, (hy - ky) / M.muslo))) / RAD, e = Math.abs(270 + t - a - 170);
        if (e < err) { err = e; mejor = t; }
      }
      this._paM = M; this._pa = mejor; return mejor;
    },
    contacto(M) { return V(0, hB + (o.suelo ? M.espaldaZ(0.1) : 0) + 0.01, 0); },
    pelvisEn(pt, M) {
      const cb = V(0, M.dyPecho + 0.1, M.dzPecho - M.espaldaZ(0.1)).applyQuaternion(qX(pt));
      return this.contacto(M).sub(cb);
    },
    pelvisP(p, M) { return this.pelvisEn(this.pitch(p, M), M); },
    // abajo la barra rueda al pliegue de la cadera; arriba (cadera extendida, una cúpula) se queda donde la pone la spec
    barraRueda(p) { return 0.08 * (1 - suave(Math.min(1, p / 0.7))); },
    // arriba los hombros se adelantan (protracción) para que los brazos estirados lleguen a la barra sobre la cadera
    // v248: con brazos cortos además bajan (depresión) y se adelantan algo más, en todo el recorrido
    cuerpo(p, M) { const pr = o.suelo ? 0 : (o.smith ? 0.022 : 0.014) * suave(p), dc = o.suelo ? 0 : Math.max(0, 0.608 - M.alcance), de = -dc * 0.95, pr2 = pr + dc * 0.6; return { pelvis: this.pelvisP(p, M), pitch: this.pitch(p, M), curva: o.suelo ? 0 : -2, cabeza: o.suelo ? lerp(-20, -10, suave(p)) : lerp(40, 70, p), esc: { L: [de, pr2], R: [de, pr2] } }; },
    zTob(M) { const pe = this.pelvisP(1, M); return pe.z + M.muslo * 0.92 + 0.04; },
    // v208: la barra (o el cojín) APOYA en el pliegue de la cadera en todo el recorrido: medido con la malla, la piel se aleja al
    // extender la cadera (arriba sobraban 5 cm y abajo se hundía 1 cm)
    apoyoCadera(p) { return lerp(AP_N0, -0.047, suave(p)); },
    apoyoArriba(p) { return lerp(AP_Y0, 0.02, suave(p)); },
    barra(p, A) { const n2 = enPelvis(A, V(0, 0, 1)), M = this.M; return { pos: A.caderaM.clone().addScaledVector(n2, M.frenteZ(-M.dyPecho) + M.dzPecho + 0.05 + this.apoyoCadera(p)).addScaledVector(enPelvis(A, V(0, 1, 0)), this.apoyoArriba(p)), eje: V(1, 0, 0) }; },
    manos(p, A, M) {
      if (o.suelo) { const A0 = anclasEn(this, 0), r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A0.cadera[k]; r[k] = mano(V(s * 0.27, 0.013, h.z - 0.05), n(0, 0, 1), V(0, -1, 0), V(s, 0.6, 0), -1); } return r; }
      if (o.corporal) { const r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A.cadera[k], g = h.clone().add(V(s * 0.18, 0.12, 0.05)), dh = g.clone().sub(A.hombro[k]), lim = M.brazo + M.antebrazo; if (dh.length() > lim) g.copy(A.hombro[k]).addScaledVector(dh.normalize(), lim); /* avatar 4: con la cadera arriba el agarre quedaba fuera del alcance del brazo */ r[k] = mano(g, enPelvis(A, V(0, 0.2, 1)), enPelvis(A, V(-s, 0, 0)), V(s, 0, 0), 0.2); } return r; }
      const b = o.maquina ? this.rodillo(p, A, M) : this.barra(p, A).pos, r = {};
      // v208: manos sobre la barra con la muñeca neutra (los dedos siguen al antebrazo), codos hacia fuera y abajo
      for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * (Math.abs(A.hombro[k].x) + (o.smith ? 0.035 : 0.06)), b.y, b.z), enPelvis(A, V(s * 0.1, -0.35, -1)), enPelvis(A, V(0, -1, 0.3)), V(s * 0.8, 0.2, -1), 0.9);
      if (!o.smith) r.L.estira = r.R.estira = 0.014;
      return r;
    },
    piernas(p, A, M) { const z = this.zTob(M); return { pie: { L: pie(0.17, z, dirAng(12, -6)), R: pie(-0.17, z, dirAng(-12, -6)) }, rodilla: { L: n(0.2, 1, 0.4), R: n(-0.2, 1, 0.4) } }; },
    props(mats) {
      const g = new THREE.Group();
      if (o.suelo) { g.add(esterilla(mats, 0.2)); return g; }
      const b = banco(mats, 1.2, hB); b.rotation.y = Math.PI / 2; b.position.set(0, 0, -0.13); g.add(b);
      if (o.smith) g.add(smith(mats, this.zSmith()));
      return g;
    },
    pies: PIES, vistas: { lado: { az: 62, el: 14 }, frente: { az: 30, el: 18 }, atras: { az: 150, el: 30 }, arriba: { az: 70, el: 60 } },
    rom: [{ art: 'cadera', lado: 'L', p0: o.suelo ? [95, 150] : [80, 140], p1: [160, 195] }]
  };
  // revisión: en la Smith la barra va por un carril vertical (z fija = punto medio del recorrido libre); la altura se recalcula sobre
  // el plano frontal de la pelvis para que apoye en la cadera sin atravesarla abajo ni flotar arriba
  if (o.smith) {
    sp.barraRueda = 0; // en las guías solo sube o baja
    sp.barra0 = sp.barra;
    sp.zSmith = function () { if (this._zS == null) { const a = this.barra0(0, anclasEn(this, 0)).pos.z, b = this.barra0(1, anclasEn(this, 1)).pos.z; this._zS = (a + b) / 2 - 0.03; /* 3 cm hacia los hombros: arriba los brazos estirados llegan */ } return this._zS; };
    sp.barra = function (p, A) { const r = this.barra0(p, A), n2 = enPelvis(A, V(0, 0, 1)), z = this.zSmith(); r.pos.y -= n2.z * (z - r.pos.z) / Math.max(0.2, n2.y); r.pos.z = z; r.pos.y -= 0.03 * Math.sin(Math.PI * p) ** 2; return r; };
  }
  if (o.maquina) {
    delete sp.barra;
    sp.rodillo = function (p, A, M) { const F = (M.frenteAncho || []).filter(([q]) => Math.abs(q + M.dyPecho) <= 0.04), extra = F.length ? Math.max(0, Math.max(...F.map(([, z]) => z)) - M.frenteZ(-M.dyPecho)) : 0; /* v248: caderas anchas */ return A.caderaM.clone().addScaledVector(enPelvis(A, V(0, 0, 1)), M.frenteZ(-M.dyPecho) + M.dzPecho + 0.05 + 0.022 - 0.0145 + extra * suave(p) + lerp(0.012, 0, suave(p)) + 0.007 * Math.sin(Math.PI * p) + this.apoyoCadera(p)).addScaledVector(enPelvis(A, V(0, 1, 0)), this.apoyoArriba(p) + lerp(0.025, 0, suave(p))); };
    sp.puntoCable = function (p, A) { return A.caderaM.clone().addScaledVector(enPelvis(A, V(0, 0, 1)), 0.15); };
    sp.partes = function (mats, A0, M) { /* revisión: cojín cilíndrico (rodillo) que se asienta en el pliegue de la cadera como la barra; ronda 5: rodillo de 4,4 cm
      (con 6,4 cm no cabía en el pliegue de la cadera flexionada y se hundía en los muslos) */ const pad = new THREE.Group(), rod = apoyo(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.40, 20), mats.tapiz)); rod.rotation.z = Math.PI / 2; pad.add(rod); /* v255: eje de acero a los lados, donde van las manos */ const asa = apoyo(new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.74, 16), mats.acero)); asa.rotation.z = Math.PI / 2; pad.add(asa); return [{ obj: pad, upd: (p, A) => { pad.position.copy(this.rodillo(p, A, M)); pad.quaternion.copy(A.qPelvis); } }]; };
    return conPila(sp, -0.9, 0.3, V(-0.9, 0.6, 0.3));
  }
  return sp;
}
SPECS.hipThrust = hipThrust();
SPECS.hipThrustSmith = hipThrust({ smith: true });
SPECS.hipThrustMaquina = hipThrust({ maquina: true });
SPECS.puenteGluteo = hipThrust({ suelo: true, corporal: true });

// v260: tobillera en la pierna izquierda, a lo largo de la espinilla de verdad (rodilla por IK de dos huesos)
function tobilleraPL(sp, mats, M, polea, polo) {
  const L = M.piernaLargos.L, tob = (p, A) => sp.tob(p, A, M), eje = (p, A) => {
    const h = A.cadera.L, t = tob(p, A), u = t.clone().sub(h), d = Math.min(u.length(), (L[0] + L[1]) * 0.999); u.normalize();
    const c = (L[0] ** 2 + d * d - L[1] ** 2) / (2 * L[0] * d), k = polo(p).clone().addScaledVector(u, -polo(p).dot(u)).normalize();
    return h.clone().addScaledVector(u, L[0] * c).addScaledVector(k, L[0] * Math.sqrt(Math.max(0, 1 - c * c))).sub(t);
  };
  const t = tobillera(mats, M, tob, eje, polea); contacto(t.obj); return t;
}
// patada de glúteo: de pie frente a la máquina, la pierna izquierda se va atrás (polea al tobillo o palanca)
function patada(o = {}) {
  const sp = {
    musculos: [['gluteos'], ['isquios']], tempo: TEMPO.aislado, lineas: ['PL'],
    cuerpo(p, M) { const c = caderaRod(M, 0, 172, -0.04, 0.12 - M.cadera.x); return { pelvis: pelvisDe(M, c.y, c.z, 22), pitch: 22, curva: -2, cabeza: -10 }; },
    ang(p) { return lerp(-8, 38, suave(p)); }, // muslo respecto de la vertical, + atrás
    tob(p, A, M) { const a = this.ang(p) * RAD, h = A.cadera.L, d = distRod(M, lerp(138, 165, suave(Math.max(0, p - 0.35) / 0.65))); /* v255: empieza con la rodilla algo doblada; el pie atravesaba el suelo */ return V(h.x + 0.01, h.y - Math.cos(a) * d, h.z - Math.sin(a) * d); },
    // v255: manos sobre una barra horizontal delante del pecho (antes, dos barras sueltas hacia delante y la muñeca a 90°)
    barraApoyo(A) { return V(0, A.hombroM.y - 0.24, A.hombroM.z + 0.36); },
    manos(p, A) { const r = {}, b = this.barraApoyo(A); for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * (Math.abs(A.hombro[k].x) + 0.02), b.y, b.z), n(0, -0.2, 1), V(0, -1, -0.2), V(s * 0.5, -1, -0.2)); return r; },
    piernas(p, A, M) {
      const a = this.ang(p) * RAD, d = V(0, -Math.cos(a), -Math.sin(a));
      return { pie: { L: pieA(this.tob(p, A, M), n(0, -Math.sin(a) - 0.6 * suave(Math.max(0, p - 0.35) / 0.65), Math.cos(a)), d.clone().negate()), R: pie(-0.12, 0, dirAng(-6, -6)) }, rodilla: { L: n(0, -0.3, 1), R: dirAng(-8, 0) } };
    },
    puntoCable(p, A, M) { return this.tob(p, A, M).add(V(0, 0.02, 0.04)); },
    props(mats, A0) {
      const g = new THREE.Group(), b = this.barraApoyo(A0), zP = o.maquina ? b.z + 0.16 : 0.75, tubo = apoyo(new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.62, 18), mats.acero));
      tubo.rotation.z = Math.PI / 2; tubo.position.copy(b); g.add(tubo);
      g.add(caja(mats, 'marco', 0.045, 0.045, Math.max(0.05, zP - b.z), 0, b.y, (b.z + zP) / 2, 0.01));
      if (o.maquina) { g.add(caja(mats, 'marco', 0.07, b.y + 0.03, 0.07, 0, (b.y + 0.03) / 2, zP, 0.012)); g.add(caja(mats, 'marco', 0.5, 0.04, 0.3, 0, 0.02, zP, 0.01)); }
      return g;
    },
    pies: [['RightFoot', 0.08, 0.13]], vistas: VISTAS.pie, rom: [{ art: 'cadera', lado: 'L', p0: [140, 160], p1: [150, 175] }]
  };
  if (o.maquina) {
    sp.partes = function (mats, A0, M) { const h = A0.cadera.L; const pal = palanca(mats, V(h.x, h.y, h.z), (p, A) => { const a = this.ang(p) * RAD; return this.tob(p, A, M).add(V(0, Math.sin(a) * 0.105 + 0.1, -Math.cos(a) * 0.105)); /* 10,5 cm: el rodillo no se hunde en un gemelo grueso */ }, { largo: 0.6, ancho: 0.16, x: 0.15 }); apoyo(pal.obj.children[1]); return [pal, leva(mats, V(-0.36, 0.62, h.z + 0.02))]; };
    const pr = sp.props; sp.props = function (mats, A0, M) { // v260: poste del eje de la palanca y bastidor hasta el manillar
      const g = pr.call(this, mats, A0, M), h = A0.cadera.L, zP = this.barraApoyo(A0).z + 0.16, x = h.x + 0.26;
      g.add(caja(mats, 'marco', 0.065, h.y + 0.05, 0.065, x, (h.y + 0.05) / 2, h.z), viga(mats, V(x, 0.045, h.z), V(x, 0.045, zP), 0.06, 0.05), viga(mats, V(x, 0.045, zP), V(0, 0.045, zP), 0.06, 0.05), viga(mats, V(-0.36, 0.045, zP), V(0, 0.045, zP), 0.06, 0.05), viga(mats, V(-0.36, 0.045, h.z), V(-0.36, 0.045, zP), 0.06, 0.05), caja(mats, 'marco', 0.06, 0.6, 0.06, -0.36, 0.32, h.z)); return g; };
    return conPila(sp, -0.7, -0.4, V(-0.7, 0.9, -0.1));
  }
  sp.partes = function (mats, A0, M) { return [tobilleraPL(this, mats, M, V(0, 0.12, 0.62), (p) => n(0, -0.3, 1))]; };
  return conPila(sp, 0, 0.75, V(0, 0.12, 0.62));
}
SPECS.patadaGluteoPolea = patada();
SPECS.patadaGluteoMaquina = patada({ maquina: true });

// abducción / aducción sentado en máquina: las rodillas se abren (abducción) o se cierran (aducción) contra las almohadillas
function abduccion(o = {}) {
  const sp = {
    musculos: o.aduccion ? [['aductores']] : [['gluteos']], tempo: TEMPO.aislado, lineas: LP, asiento: 0.48,
    cuerpo(p, M) { return { pelvis: V(0, this.asiento + M.sentado + 0.012, 0), pitch: -10, curva: 0, cabeza: 6 }; },
    abre(p) { return o.aduccion ? lerp(38, 6, suave(p)) : lerp(6, 38, suave(p)); },
    rod(p, A, M, k) { const s = k === 'L' ? 1 : -1, a = this.abre(p) * RAD, h = A.cadera[k]; return V(h.x + s * Math.sin(a) * M.muslo, h.y + 0.01, h.z + Math.cos(a) * M.muslo); },
    manos(p, A) { const r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) { const h = A.cadera[k]; r[k] = mano(h.clone().add(V(s * 0.2, altoAsa(A.M), -0.02)), n(0, -0.3, 1), V(-s, 0, 0), V(s * 0.4, 0.2, -1)); } return r; },
    piernas(p, A, M) {
      const r = { pie: {}, rodilla: {} };
      for (const [k, s] of [['L', 1], ['R', -1]]) { const kn = this.rod(p, A, M, k); r.pie[k] = pieA(kn.clone().add(V(s * 0.02, -M.tibia * 0.99, 0.06)), dirAng(s * this.abre(p) * 0.6, -10), V(0, 1, 0)); r.rodilla[k] = n(s * Math.sin(this.abre(p) * RAD), 0.3, Math.cos(this.abre(p) * RAD)); }
      return r;
    },
    puntoCable(p, A, M) { return V(0, 0.3, A.caderaM.z - 0.25 - 0.1 * (o.aduccion ? 1 - p : p)); },
    partes(mats, A0, M) {
      const r = [];
      for (const [k, s] of [['L', 1], ['R', -1]]) {
        const g = new THREE.Group(); const h = A0.cadera[k]; g.position.set(h.x, h.y - 0.06, h.z + 0.02);
        const pad = apoyo(caja(mats, 'tapiz', 0.06, 0.2, 0.26, 0, 0, 0, 0.025)); g.add(pad);
        g.add(caja(mats, 'marco', 0.04, 0.04, M.muslo * 0.8, 0, -0.06, M.muslo * 0.4)); // v248: el brazo acaba antes de la rodilla (con gemelos gruesos rozaba)
        r.push({ obj: g, upd: (p, A) => { const a = this.abre(p) * RAD; g.rotation.y = s * a; const lado = o.aduccion ? -1 : 1; pad.position.set(s * lado * (o.aduccion ? 0.095 : 0.118), 0.02, M.muslo * 0.8); } }); // ronda 5: en la abducción el cojín va por fuera del muslo, más separado (se hundía en la parte de fuera)
      }
      return r;
    },
    props(mats, A0, M) {
      const g = new THREE.Group(), h = A0.caderaM;
      g.add(apoyo(caja(mats, 'tapiz', 0.44, 0.07, 0.4, 0, this.asiento - 0.035, h.z + 0.08, 0.025)));
      g.add(respaldo(mats, A0, M, { ancho: 0.44 }));
      g.add(caja(mats, 'marco', 0.3, this.asiento - 0.07, 0.4, 0, (this.asiento - 0.07) / 2, h.z));
      g.add(asasAsiento(mats, this, A0, M, this.asiento));
      return g;
    },
    pies: [], vistas: { lado: { az: 35, el: 14 }, frente: { az: 0, el: 20 }, atras: { az: 200, el: 25 }, arriba: { az: 0, el: 70 } },
    rom: []
  };
  return conPila(sp, 0, -0.7, V(0, 0.3, -0.45));
}
SPECS.abduccionMaquina = abduccion();
SPECS.aduccionMaquina = abduccion({ aduccion: true });

// abducción / aducción de pie en polea baja (tobillera en la pierna izquierda)
function abduccionPolea(o = {}) {
  const xP = o.aduccion ? 0.75 : -0.75;
  const sp = {
    musculos: o.aduccion ? [['aductores']] : [['gluteos']], tempo: TEMPO.aislado, lineas: ['PL'],
    cuerpo(p, M) { const c = caderaRod(M, 0, 176, -0.01, 0.0); return { pelvis: pelvisDe(M, c.y, c.z, 2), pitch: 2, roll: o.aduccion ? 0 : -3 * p, curva: 0, cabeza: 0 }; },
    abre(p) { return o.aduccion ? lerp(32, -6, suave(p)) : lerp(-4, 34, suave(p)); },
    tob(p, A, M) { const a = this.abre(p) * RAD, h = A.cadera.L, d = distRod(M, 166); return V(h.x + Math.sin(a) * d, h.y - Math.cos(a) * d, h.z + 0.02); },
    manos(p, A) {
      const lib = manosLibres(this, A, 'cintura');
      const k = xP > 0 ? 'L' : 'R', s = xP > 0 ? 1 : -1, sh = A.hombro[k];
      // v255: un asidero vertical unido a la columna, con el puño dentro (antes la mano se cerraba en el aire)
      lib[k] = mano(this.asidero().clone(), n(s, 0.1, 0.1), V(0, 0, 1), V(s * 0.2, -1, -0.5));
      return lib;
    },
    asidero() { if (!this._as || this._asM !== this.M) { this._asM = this.M; const h = anclasEn(this, 0).hombro[xP > 0 ? 'L' : 'R'], R = this.M.alcance * 0.94; this._as = V(Math.sign(xP) * (Math.abs(h.x) + Math.sqrt(R * R - 0.2 * 0.2 - 0.06 * 0.06)), h.y - 0.2, h.z + 0.06); } return this._as; },
    props(mats, A0, M) { // el tubo vertical y dos brazos hasta el poste de la columna
      const g = new THREE.Group(), c = this.asidero(), s = Math.sign(xP), xc = xP + s * 0.15 - s * 0.2, a = c.clone().add(V(0, 0.11, 0)), b = c.clone().add(V(0, -0.11, 0));
      g.add(tubo(mats, a, b)); for (const q of [a, b]) { const e = V(xc, q.y, 0.1); if (q.distanceTo(e) > 0.03) g.add(tubo(mats, q, e, 0.0125)); }
      return apoyo(g);
    },
    piernas(p, A, M) {
      const a = this.abre(p) * RAD;
      return { pie: { L: pieA(this.tob(p, A, M), dirAng(5, 3), V(-Math.sin(a), Math.cos(a), 0)), R: pie(-0.11, 0, dirAng(-6, -6)) }, rodilla: { L: dirAng(2, 0), R: dirAng(-6, 0) } };
    },
    puntoCable(p, A, M) { return this.tob(p, A, M).add(V(0, 0.02, 0.0)); },
    partes(mats, A0, M) { return [tobilleraPL(this, mats, M, V(xP, 0.12, 0), () => dirAng(2, 0))]; },
    pies: [['RightFoot', 0.08, 0.13]], vistas: { lado: { az: 0, el: 12 }, frente: { az: 30, el: 14 }, atras: { az: 180, el: 18 }, arriba: { az: 0, el: 65 } },
    rom: []
  };
  return conPila(sp, xP + Math.sign(xP) * 0.15, 0, V(xP, 0.12, 0));
}
SPECS.abduccionPolea = abduccionPolea();
SPECS.aduccionPolea = abduccionPolea({ aduccion: true });

/* =====================================================================
   PANTORRILLAS: el pie gira sobre la bola, apoyada en el borde de un escalón
   ===================================================================== */
function pantorrilla(o = {}) {
  const hS = o.sentado ? 0.06 : 0.08; // altura del escalón
  const sp = {
    equipo: o.smith ? { tipo: 'barra' } : o.manc ? { tipo: 'mancuernas' } : undefined,
    musculos: [['pantorrillas']], tempo: { con: 0.9, arriba: 0.7, exc: 1.6, abajo: 0.5 }, lineas: LP,
    a(p) { return lerp(-18, 32, suave(p)) * RAD; }, // flexión plantar del pie
    tobillo(p, M, s) { const a = this.a(p), bola = V(s * 0.12, hS + 0.02 + (o.sentado ? 0.03 : 0), 0.1); /* ronda 5: sentado, la planta quedaba 2-3 cm dentro del escalón */ return bola.add(V(0, Math.sin(a) * M.pieLargo + (M.tobillo - 0.03) * Math.cos(a), -Math.cos(a) * M.pieLargo + Math.sin(a) * (M.tobillo - 0.03) * 0.3)); },
    cuerpo(p, M) {
      const t = this.tobillo(p, M, 1);
      if (o.sentado) return { pelvis: V(0, 0.506 + M.sentado, t.z - M.muslo - 0.0), pitch: 4, curva: 2, cabeza: 6 };
      const L2 = distRod(M, 177), hy = t.y + Math.sqrt(L2 * L2 - 0.0016), pitch = o.smith ? 2 : 4;
      return { pelvis: pelvisDe(M, hy, t.z - 0.02, pitch), pitch, curva: -2, cabeza: -4 };
    },
    manos(p, A, M) {
      if (o.smith) { const b = A.detras(A.M.barraEspalda, 0.022 + A.M.barraFuera), r = {}; Object.assign(r, manosEspalda(A, b)); return r; }
      if (o.manc) return mancuernasColgando(this, A, { palma: V(-1, 0, 0) });
      if (o.sentado) { const r = {}, c = this.cojin(p, M); for (const [k, s] of [['L', 1], ['R', -1]]) r[k] = mano(V(s * 0.13, c.y + 0.125, c.z - 0.03), n(0, -0.2, 1), V(0, -1, -0.2), V(s * 0.6, -0.8, -0.4)); return r; } // v255: manos en el manillar del cojín (estaban cerradas en el aire)
      const r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) { r[k] = mano(this.hombrera(A, k).addScaledVector(A.nPecho, 0.19).add(V(s * 0.035, 0, 0)), n(0, 1, 0.1), V(-s, 0, 0), V(s * 0.6, -1, 0.2)); } return r; // v255: en los mangos de las hombreras
    },
    cojin(p, M) { const t = this.tobillo(p, M, 1); return V(0, t.y + M.tibia + M.musloDelante + 0.04, t.z + 0.03); },
    hombrera(A, k) { return A.hombro[k].clone().lerp(A.hombroM, 0.2).addScaledVector(A.uPecho, 0.14); },
    barra(p, A) { return { pos: A.detras(A.M.barraEspalda, 0.022 + A.M.barraFuera), eje: V(1, 0, 0) }; },
    piernas(p, A, M) {
      const a = this.a(p), d = V(0, -Math.sin(a), Math.cos(a)), up = V(0, Math.cos(a), Math.sin(a));
      const r = { pie: {}, rodilla: o.sentado ? { L: n(0.08, 1, 0.45), R: n(-0.08, 1, 0.45) } : { L: V(0.05, 0, 1), R: V(-0.05, 0, 1) } }; // v212: sentado, la rodilla mira arriba (con +z el muslo horizontal quedaba indeterminado y daba un salto)
      // de puntillas los dedos se quedan planos sobre el escalón (se doblan en la bola del pie); antes seguían al pie y se metían en él
      for (const [k, s] of [['L', 1], ['R', -1]]) { r.pie[k] = pieA(this.tobillo(p, M, s), d, up); if (a > 0) Object.assign(r.pie[k], { punta: V(0, 0, 1), puntaArriba: V(0, 1, 0) }); }
      return r;
    },
    props(mats, A0, M) {
      const g = new THREE.Group();
      g.add(caja(mats, 'marco', 0.7, hS, 0.22, 0, hS / 2, 0.16, 0.01));
      if (o.smith) g.add(smith(mats, A0.detras(A0.M.barraEspalda, 0.022 + A0.M.barraFuera).z));
      g.children[0].userData.apoyo = true;
      if (o.sentado) {
        const h = A0.caderaM; g.add(apoyo(caja(mats, 'tapiz', 0.4, 0.07, 0.3, 0, 0.5 - 0.035, h.z, 0.025)));
        g.add(caja(mats, 'marco', 0.25, 0.43, 0.3, 0, 0.215, h.z));
      }
      return g;
    },
    pies: [], vistas: { lado: { az: 90, el: 6 }, frente: { az: 30, el: 10 }, atras: { az: 200, el: 14 }, arriba: { az: 60, el: 50 } },
    rom: []
  };
  if (o.maquina || o.sentado) {
    sp.puntoCable = o.sentado ? function (p, A, M) { return A.caderaM.clone().add(V(0, M.musloDelante + 0.06, M.muslo * 0.75)); } : function (p, A) { return A.hombroM.clone().add(V(0, 0.08, -0.25)); };
    sp.partes = function (mats, A0, M) {
      if (o.sentado) { const pad = apoyo(new THREE.Group()); pad.add(caja(mats, 'tapiz', 0.42, 0.07, 0.16, 0, 0, 0, 0.03), caja(mats, 'marco', 0.05, 0.1, 0.03, 0, 0.075, -0.03, 0.008), tubo(mats, V(-0.2, 0.125, -0.03), V(0.2, 0.125, -0.03))); const c0 = this.cojin(0, M), piv = V(0, c0.y + 0.06, c0.z + 0.5), bz = caja(mats, 'marco', 0.05, 0.05, 1, 0, 1, 0, 0.008), g = new THREE.Group(), lv = leva(mats, piv); g.add(pad, bz);
        return [{ obj: g, upd: (p) => { const c = this.cojin(p, M); pad.position.copy(c); const e = c.clone().add(V(0, 0.05, 0)); bz.position.copy(e).lerp(piv, 0.5); bz.scale.z = e.distanceTo(piv); bz.quaternion.setFromUnitVectors(V(0, 0, 1), piv.clone().sub(e).normalize()); }, anilla: () => piv.clone().add(V(-0.04, -0.03, 0)) }, { obj: lv.obj, upd: () => {} }]; }
      const g = new THREE.Group();
      for (const s of [1, -1]) { const h = apoyo(caja(mats, 'tapiz', 0.09, 0.08, 0.2, 0, 0, 0, 0.03)); h.userData.s = s; h.add(tubo(mats, V(s * 0.035, 0, 0.08), V(s * 0.035, 0, 0.27))); g.add(h); }
      const tr = caja(mats, 'marco', 0.5, 0.05, 0.05, 0, 0, 0); g.add(tr);
      const zc = -0.55, br = [1, -1].map((s) => { const b = caja(mats, 'marco', 0.045, 0.05, 1, 0, 1, 0, 0.008), c = corredera(mats, V(0, 1, 0), 0.05, 0.16); g.add(b, c); return { s, b, c }; }), y2 = caja(mats, 'marco', 0.4, 0.05, 0.05, 0, 1, 0, 0.008); g.add(y2); // v260: brazos hasta los casquillos de la columna
      return [{ obj: g, upd: (p, A) => { g.children.forEach((h) => { if (!h.userData.s) return; h.position.copy(this.hombrera(A, h.userData.s > 0 ? 'L' : 'R')); h.quaternion.copy(A.qPecho); }); tr.position.copy(A.hombroM.clone().addScaledVector(A.uPecho, 0.14).addScaledVector(A.nPecho, -0.12)); for (const { s, b, c } of br) { b.position.set(s * 0.2, tr.position.y, (tr.position.z + zc) / 2); b.scale.z = tr.position.z - zc; c.position.set(s * 0.2, tr.position.y, zc); } y2.position.set(0, tr.position.y, -0.4); }, anilla: () => V(0, tr.position.y + 0.03, -0.4) }];
    };
    // ronda 5: sentado, la pila va delante y a un lado y el cable baja del rodillo a una polea en el suelo delante de las
    // rodillas (antes iba a una polea detrás de la espalda y atravesaba el tronco y la cabeza)
    return o.sentado ? conPila(sp, -0.62, 0.55, V(0, 0.14, 0.42)) : conPila(sp, 0, -0.65, V(0, 2.0, -0.4));
  }
  if (!sp.equipo) sp.equipo = { tipo: 'corporal' };
  return sp;
}
SPECS.pantorrillaDePie = pantorrilla({ maquina: true });
SPECS.pantorrillaSentado = pantorrilla({ sentado: true });
SPECS.pantorrillaSmith = pantorrilla({ smith: true });
SPECS.pantorrillaMancuernas = pantorrilla({ manc: true });

/* =====================================================================
   CUERPO COMPLETO: thruster, cargada de potencia, burpees
   ===================================================================== */
// thruster: sentadilla frontal y, al subir, la barra sigue hasta arriba con los brazos estirados
SPECS.thruster = {
  equipo: { tipo: 'barra' }, musculos: [['cuadriceps', 'delt_ant'], ['gluteos'], ['triceps']], tempo: { con: 1.2, arriba: 0.3, exc: 1.6, abajo: 0.2 }, lineas: ['L', 'R', 'PL', 'PR'],
  cuerpo(p, M) {
    const q = suave(Math.min(1, p / 0.62));
    const c = caderaRod(M, 0, lerp(76, 176, q), lerp(-0.12, -0.01, q), 0.2 - M.cadera.x - 0.03);
    const pitch = lerp(16, 2, q);
    return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: -4, cabeza: -6 * (1 - q) };
  },
  barra(p, A, M) {
    const t = suave(Math.max(0, (p - 0.45) / 0.55));
    const rackP = A.rack();
    const top = A.hombroM.clone().add(V(0, M.alc(176) * 0.97, -0.01));
    // v208: la barra rodea la cara por delante con un arco continuo (antes saltaba al salir de la zona de la cabeza)
    const c = A.cabezaC, rr = A.cabezaR + 0.04, zMin = (y) => { const dy = y - c.y; return Math.abs(dy) < rr ? c.z + Math.sqrt(rr * rr - dy * dy) : -1e9; };
    let amp = 0;
    for (let i = 6; i < 40; i++) { const u = i / 40, q0 = rackP.clone().lerp(top, u); amp = Math.max(amp, (zMin(q0.y) - q0.z) / Math.sin(Math.PI * u)); }
    const pos = rackP.clone().lerp(top, t); pos.z += Math.max(0, amp) * Math.sin(Math.PI * t);
    return { pos, eje: V(1, 0, 0) };
  },
  manos(p, A, M) {
    const b = this.barra(p, A, M).pos, t = suave(Math.max(0, (p - 0.45) / 0.55)), r = {};
    for (const k of ['L', 'R']) r[k] = manoRack(A, b, k, t);
    return r;
  },
  piernas() { return { pie: { L: pie(0.2, 0, dirAng(20, -6)), R: pie(-0.2, 0, dirAng(-20, -6)) }, rodilla: { L: dirAng(22, 0), R: dirAng(-22, 0) } }; },
  pies: PIES, vistas: VB, rom: rodROM(62, 100)
};

// cargada de potencia: del suelo a los hombros (posición de rack) con una extensión explosiva y recepción en media sentadilla
SPECS.cargadaPotencia = {
  quieto: true, // v247: movimiento explosivo propio; la capa «vivo» movía la barra entre tramos del apoyo (pico del antebrazo)
  equipo: { tipo: 'barra' }, musculos: [['gluteos', 'isquios'], ['trap_sup'], ['cuadriceps']], tempo: { con: 1.7, arriba: 0.5, exc: 1.6, abajo: 0.5 }, lineas: ['L', 'R', 'PL', 'PR'], // ronda 4b: más lento, la barra superaba 8 m/s en la recepción
  K(M) {
    return this._K || (this._K = [
      { p: 0, rod: 92, dz: -0.24, pitch: 55, bar: 0, talon: 0 },
      { p: 0.34, rod: 150, dz: -0.17, pitch: 30, bar: 0.5, talon: 0 },
      { p: 0.5, rod: 170, dz: -0.02, pitch: -4, bar: 0.68, talon: 0.07 }, // ronda 4b: 175° + talón: la pierna no llegaba al pie
      { p: 0.8, rod: 118, dz: -0.1, pitch: 12, bar: 1, talon: 0 },
      { p: 1, rod: 176, dz: -0.01, pitch: 3, bar: 1, talon: 0 }
    ]);
  },
  k(p) { return claves(p, this.K(this.M)); },
  cuerpo(p, M) { const k = this.k(p); const c = caderaRod(M, 0, k.rod, k.dz, 0.16 - M.cadera.x, 0.085 + Math.max(0, k.talon)); return { pelvis: pelvisDe(M, c.y, c.z, k.pitch), pitch: k.pitch, curva: -4, cabeza: -k.pitch * 0.5 }; }, // ronda 4b: los pies suben «talon» exacto (antes ×1.2: la pierna no llegaba y la punta temblaba)
  manos(p, A, M) {
    const k = this.k(p);
    if (k.bar < 0.999) {
      // tirón: brazos rectos colgando (al final, codos altos por fuera)
      const t = Math.max(0, (k.bar - 0.5) / 0.5), dL = V(0.27 - A.hombro.L.x, -0.62, 0.02).normalize();
      const L = brazoFK(this, A, 'L', dL.clone().lerp(V(0.7, -0.1, -0.2), t * 0.9), dL.clone().lerp(V(-0.4, 0.6, 0.6), t * 0.85), V(0, lerp(0, 1, t), -1), {});
      { // v248: brazo casi recto al empezar el tirón: el codo de la cinemática directa es ruido (en la mujer, que llega justa,
        // el codo giraba 2 cm en un cuadro) → mezcla continua con un codo fijo atrás y afuera
        const fijo = enPecho(A, V(0.35, -0.2, -1)).normalize(), h = A.hombro.L, u = L.muneca.clone().sub(h).normalize(), e = L.codoP.clone().sub(h);
        const perp = e.addScaledVector(u, -e.dot(u)), lp = perp.length(), f = Math.min(1, lp / 0.05);
        L.polo = fijo.multiplyScalar(1 - f).add(lp > 1e-6 ? perp.normalize().multiplyScalar(f) : V(0, 0, 0)).normalize(); }
      if (k.bar > 0.68) { const rk = this.rack(A); const w = suave((k.bar - 0.68) / 0.32); L.grip.lerp(rk.L.grip, w); L.dir.lerp(rk.L.dir, w).normalize(); L.eje.lerp(rk.L.eje, w).normalize(); { const lat = enPecho(A, V(1, 0, 0)), aba = enPecho(A, V(0.35, -1, 0.35)), u = 1 - w; L.polo.multiplyScalar(u * u * u).addScaledVector(lat, 3 * u * u * w).addScaledVector(aba, 3 * u * w * w).addScaledVector(rk.L.polo, w * w * w).normalize(); } /* v255: el codo pasa de atrás hacia fuera, abajo y delante, sin alinearse nunca con el brazo */ L.cierre = lerp(1, 0.55, w); /* la mano se abre poco a poco hasta la del rack */ } // ronda 4b: antes desde 0.75 y lineal (la barra subía 37 cm en 0.07 s)
      if (k.bar > 0.5 && this._rig.manos) {
        // avatar con dedos (4 y mujer): la mano no suelta el eje de la barra; la muñeca gira alrededor de ella de colgando (dedos abajo) a rack
        // (dedos hacia atrás). Antes la orientación salía del antebrazo y a mitad del tirón la mano quedaba 60° fuera de la barra.
        const rk = this.rack(A), w2 = suave(Math.min(1, Math.max(0, (k.bar - 0.7) / 0.3)));
        const L0 = brazoFK(this, A, 'L', dL, dL, V(0, 0, -1), {}), d0 = L0.dir, d1 = rk.L.dir;
        const a0 = Math.atan2(d0.z, d0.y); let da = Math.atan2(d1.z, d1.y) - a0; while (da < 0) da += 2 * Math.PI;
        const ang = a0 + da * w2, dx = lerp(d0.x, d1.x, w2), s = Math.sqrt(Math.max(0, 1 - dx * dx));
        // misma muñeca: el centro del puño se recoloca con la orientación nueva (si no, el brazo no llegaba al agarre)
        const G = this._rig.G.L, marco = (dd, ee) => { const e = ee.clone().addScaledVector(dd, -ee.dot(dd)).normalize(); return [e, dd, e.clone().cross(dd).normalize()]; };
        const fv = (m) => m[0].clone().multiplyScalar(G.x).addScaledVector(m[1], G.y).addScaledVector(m[2], G.z);
        const muneca = L.grip.clone().sub(fv(marco(L.dir.clone().normalize(), L.eje)));
        L.dir = V(dx, Math.cos(ang) * s, Math.sin(ang) * s).normalize();
        L.eje = L0.eje.clone().lerp(rk.L.eje, w2).normalize();
        L.grip = muneca.add(fv(marco(L.dir, L.eje)));
      }
      // avatar 4: la barra pasa rozando la cadera (más ancha): se adelanta con suavidad en ese tramo (antes la apartaba el
      // empuje en un solo tramo de la fase: 4 cm de golpe)
      { const zMin = 0.105, kz = 0.008, c01 = (x) => Math.min(1, Math.max(0, x)), w = suave(c01((k.bar - 0.55) / 0.1)) * (1 - suave(c01((k.bar - 0.9) / 0.1))); // máximo suave: no vuelve hacia la cadera
        L.grip.z = lerp(L.grip.z, L.grip.z + kz * Math.log(1 + Math.exp((zMin - L.grip.z) / kz)), w); }
      // v248: la barra rodea el frente medido del tronco (pecho, vientre) en todo el ancho: con más volumen delante ya no lo
      // atraviesa para que el empuje en vivo la saque de golpe (máximo suave; se apaga al llegar al rack)
      if (M || this.M) { const MM = M || this.M, c = V(0, L.grip.y, L.grip.z).sub(A.pecho), dy = c.dot(A.uPecho);
        let fz = -9; for (let j = -4; j <= 4; j++) fz = Math.max(fz, MM.frenteAnchoZ(dy + j * 0.01));
        const falta = fz + 0.0145 + 0.012 - c.dot(A.nPecho), kz = 0.006, wf = 1 - suave(Math.min(1, Math.max(0, (k.bar - 0.96) / 0.04)));
        L.grip.addScaledVector(A.nPecho, wf * kz * Math.log(1 + Math.exp(falta / kz))); }
      // v248: brazos cortos: adelantada la barra, el brazo recto ya no llega → sube lo justo para quedar a su alcance
      { const S = A.hombro.L, Rr = (M || this.M).alc(176), dx = L.grip.x - S.x, dz = L.grip.z - S.z;
        const yMin = S.y - Math.sqrt(Math.max(0, Rr * Rr - dx * dx - dz * dz)), ky = 0.01; L.grip.y += ky * Math.log(1 + Math.exp((yMin - L.grip.y) / ky)); } // máximo suave
      L.fija = true; return { L, R: espejo(L) };
    }
    return this.rack(A);
  },
  rack(A) { const b = A.rack(); const r = { L: manoRack(A, b, 'L'), R: manoRack(A, b, 'R') }; r.L.fija = r.R.fija = true; return r; },
  barra(p, A, M) { const m = this.manos(p, A, M); return { pos: centro(m), eje: V(1, 0, 0) }; },
  piernas(p, A, M) {
    // revisión #62: el pie usaba un tobillo a 8.5 cm mientras la cadera se calculaba con el tobillo real del avatar (M.tobillo):
    // la pierna quedaba 2 cm «larga», no llegaba en el segundo tirón y la punta atravesaba el suelo y volvía
    const k = this.k(p), t = Math.max(0, k.talon), yT = (M || this.M).tobillo; const d = n(0, -t * 4, 1), up = n(0, 1, t * 4); return { pie: { L: pieA(V(0.16, yT + t, 0), d.clone().add(V(0.1, 0, 0)), up), R: pieA(V(-0.16, yT + t, 0), d.clone().add(V(-0.1, 0, 0)), up) }, rodilla: { L: dirAng(12, 0), R: dirAng(-12, 0) } }; },
  pies: PIES, vistas: VB, rom: [{ art: 'rodilla', lado: 'L', p1: [160, 180] }]
};

// burpee: plancha → pies a las manos → de pie → salto con los brazos arriba (la vuelta es el mismo camino)
SPECS.burpees = {
  salidas: [0, 0.75], // al irse a otro ejercicio: desde la plancha o ya de pie, lo que quede más cerca
  equipo: { tipo: 'corporal' }, musculos: [['cuadriceps', 'pecho_med'], ['delt_ant'], ['abs_sup']], tempo: { con: 2.2, arriba: 0.45, exc: 2.2, abajo: 0.45 }, lineas: ['L', 'R', 'PL', 'PR'], // revisión #63: más lento, cada fase se lee
  K() {
    return [
      { p: 0, x: 0 }, { p: 0.35, x: 1 }, { p: 0.75, x: 2 }, { p: 1, x: 3 }
    ];
  },
  // v255: la plancha y la posición agachada salen de las medidas del cuerpo, con los hombros a la altura del brazo casi recto sobre las
  // manos (con alturas fijas las manos quedaban 10-19 cm en el aire)
  geo(M) {
    if (this._gB && this._gBM === M) return this._gB;
    const S = V(0, 0.013 + M.apoyo + 0.97 * (M.brazo + M.antebrazo), 0.42 - M.mano), ty = M.hombro.y - M.cadera.y, tz = M.hombro.z - M.cadera.z;
    const cad = (a) => V(0, S.y - (ty * Math.cos(a * RAD) - tz * Math.sin(a * RAD)), S.z - (ty * Math.sin(a * RAD) + tz * Math.cos(a * RAD))); // cadera con el tronco inclinado «a»°
    const Lb = M.pierna + Math.hypot(ty, tz) - 0.02, yA = altoPuntillas(M, 70.7), th = Math.asin(Math.min(0.99, (S.y - yA) / Lb));
    const a0 = 90 - th / RAD - Math.atan2(tz, ty) / RAD; let a1 = 60; while (a1 < 96 && cad(a1).y < 0.5) a1 += 0.5; // agachado: la cadera a ~50 cm
    this._gBM = M; return (this._gB = { a0, a1, cad, h0: cad(a0), h1: cad(a1), zA: S.z - Lb * Math.cos(th) });
  },
  est(p, M) {
    // 0 plancha, 1 agachado con manos en el suelo, 2 de pie, 3 salto
    const x = claves(p, this.K()).x;
    return x;
  },
  cuerpo(p, M) {
    const x = this.est(p, M), g = this.geo(M);
    if (x <= 1) {
      const t = suave(x);
      const pitch = lerp(g.a0, g.a1, t) + 15 * Math.sin(Math.PI * t), h = g.cad(pitch); // el salto adelante: la cadera sube girando sobre los hombros (las manos no se mueven)
      const pl = pelvisDe(M, h.y, h.z, pitch);
      return { pelvis: pl, pitch, curva: lerp(0, 6, t), cabeza: -12 };
    }
    // revisión #63: el arranque de la subida parte EXACTAMENTE de la pose agachada (antes la cadera saltaba ~30 cm)
    if (x <= 2) { const t = suave(x - 1); const c = caderaRod(M, -0.02, lerp(60, 176, t), lerp(-0.18, -0.01, t), 0.14 - M.cadera.x); if (!this._c0 || this._c0M !== M) { this._c0M = M; this._c0 = caderaRod(M, -0.02, 60, -0.18, 0.14 - M.cadera.x); } c.y += (g.h1.y - this._c0.y) * (1 - t); c.z += (g.h1.z - this._c0.z) * (1 - t); const pitch = lerp(g.a1, 2, Math.pow(t, 0.8)); return { pelvis: pelvisDe(M, c.y, c.z, pitch), pitch, curva: lerp(6, 0, t), cabeza: lerp(-12, 0, t) }; }
    const t = Math.sin((x - 2) * Math.PI / 2), c = caderaRod(M, -0.02, 176, -0.01, 0.14 - M.cadera.x, 0.085 + 0.12 * t); const pt = lerp(2, 0, t); return { pelvis: pelvisDe(M, c.y, c.z, pt), pitch: pt, curva: lerp(0, -3, t), cabeza: lerp(0, -4, t) };
  },
  manos(p, A, M) {
    const x = this.est(p, M);
    if (x <= 1.6) { const r = {}; for (const [k, s] of [['L', 1], ['R', -1]]) { const sh = A.hombro[k]; r[k] = mano(V(s * 0.2, 0.013, 0.42), n(0, 0, 1), V(0, -1, 0), V(s * 0.6, 0.2, -0.5), -1); } if (x > 1) { const t = suave((x - 1) / 0.6); const l = manosLibres(this, A, 'lados'); for (const k of ['L', 'R']) { const a = r[k], b = l[k], q = baseQ(a.dir, a.eje).slerp(baseQ(b.dir, b.eje), t); /* v260: la mano también gira poco a poco (daba un salto de 12 cm) */ a.grip.lerp(b.grip, t); a.dir = V(0, 1, 0).applyQuaternion(q); a.eje = V(0, 0, 1).applyQuaternion(q); a.polo.lerp(b.polo, t).normalize(); a.cierre = lerp(-1, b.cierre, t); } } return r; }
    const t = suave((x - 1.6) / 1.4); // ronda 4: los brazos empiezan a subir mientras se incorpora (más tiempo: sin latigazo) // ronda 4: arranca y frena suave (con el seno empezaba a velocidad máxima desde parado)
    // ronda 4: los brazos suben girando por delante a velocidad angular constante (antes se interpolaban dos vectores opuestos:
    // pasaban casi por cero y la mano saltaba ~30 cm en un cuadro)
    const g = Math.PI * t, arco = (x0, x1, z0) => V(lerp(x0, x1, t), -Math.cos(g), Math.sin(g) * 0.7 + z0);
    return brazosP(this, A, arco(0.12, 0.25, 0.1 * t), arco(0.05, 0.2, 0.1), V(-1, 0, 0.2).lerp(V(-0.2, 0, 1), t), { cierre: lerp(0.35, 0.25, t) });
  },
  piernas(p, A, M) {
    const x = this.est(p, M);
    let z = 0, y = 0.085;
    if (x <= 1) z = lerp(this.geo(M).zA, -0.02, suave(x));
    else if (x <= 2) z = -0.02;
    else { z = -0.02; y = 0.085 + 0.12 * Math.sin((x - 2) * Math.PI / 2); }
    // ronda 4b: el empeine es la punta girada 90° en el plano sagital (antes se interpolaba casi opuesto a ella y el pie se volteaba)
    // revisión #63: de puntillas (plancha) a pie plano con una transición suave, sin cambio brusco a mitad del recorrido
    const w = suave(Math.max(0, Math.min(1, (x - 0.6) / 0.4)));
    const toe = n(0, -1, 0.35).lerp(n(0, 0 - (x > 2 ? 0.6 * Math.sin((x - 2) * Math.PI / 2) : 0), 1), w).normalize(), up = V(0, toe.z, -toe.y).normalize(), yy = altoPuntillas(M, Math.atan2(-toe.y, toe.z) / RAD) + y - 0.085 + (x < 1 ? 0.07 * Math.sin(Math.PI * suave(x)) : 0);
    const dp = { punta: V(0, 0, 1).lerp(toe, w * w).normalize(), puntaArriba: V(0, 1, 0).lerp(up, w * w).normalize() }; // v255: los dedos doblados sobre el suelo, como en las flexiones
    return { pie: { L: Object.assign(pieA(V(0.12, yy, z), toe.clone().add(V(0.05, 0, 0)), up), dp), R: Object.assign(pieA(V(-0.12, yy, z), toe.clone().add(V(-0.05, 0, 0)), up), dp) }, rodilla: { L: n(0.1, 0, 1), R: n(-0.1, 0, 1) } };
  },
  props(mats) { const g = new THREE.Group(); g.add(esterilla(mats, -0.2)); return g; },
  pies: PIES, vistas: VISTAS.pie, rom: []
};

// v255: vistas en las que la máquina no tapa el cuerpo
for (const [k, frente] of [['patadaGluteoPolea', { az: 52, el: 14 }], ['prensa', { az: 130, el: 35 }], ['pantorrillaPrensa', { az: 130, el: 35 }]]) SPECS[k].vistas = Object.assign({}, SPECS[k].vistas, { frente });
