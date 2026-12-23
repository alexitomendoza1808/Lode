// LODE · avatar real con rig de Mixamo (v206).
// Las poses de los ejercicios se escriben en «coordenadas de ejercicio» (dónde va la pelvis, hacia dónde mira el pecho,
// dónde agarra cada mano, dónde apoya cada pie). Este módulo las traduce a CUALQUIER esqueleto estándar de Mixamo:
// mide el esqueleto en su pose de reposo y resuelve brazos y piernas con IK de dos huesos usando sus largos reales.
// Así las animaciones no dependen de la malla: cambiar de avatar = cambiar 3d/avatar/avatar.config.json.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { baseQ, baseQX, ik2, ejeEstable } from './cuerpo.js';
import { crearManos } from './manos.js';
import { repartirGiro } from './giro.js';
import { cargarCorrectivos } from './correctivos.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), Z = V(0, 0, 1);
const LADOS = [['Left', 1, 'L'], ['Right', -1, 'R']];

export async function cargarAvatar(url, cfg) {
  // v248: también acepta el GLB ya en memoria (ArrayBuffer): la página de prueba no puede servir archivos .glb
  // v261: formas correctivas (hombros, glúteos) y sombra propia. Solo los avatares nuevos las traen y bajan a la vez que el GLB; si no llegan, el avatar se ve sin ellas
  const pideCorr = typeof url === 'string' && /avatar_(prueba|mujer)\.glb/.test(url) ? fetch(url.replace('.glb', '.corr.bin')).then((r) => { if (!r.ok) throw new Error('correctivos ' + r.status); return r.arrayBuffer(); }).catch((e) => { console.warn(e); return null; }) : null;
  const ld = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), g = url instanceof ArrayBuffer ? await ld.parseAsync(url, '') : await ld.loadAsync(url);
  const raiz = g.scene;
  const mallas = [], ropa = [];
  // v248: la tela (nodo «Ropa») es otra malla con skin; el cuerpo es lo demás
  raiz.traverse((o) => { if (o.isSkinnedMesh) { o.frustumCulled = false; (/^Ropa/.test(o.name) || (o.parent && /^Ropa/.test(o.parent.name)) ? ropa : mallas).push(o); } });
  const rig = crearRig(raiz, cfg);
  repartirGiro([...mallas, ...ropa], rig);   // v252: el giro del brazo se reparte del hombro al codo
  let corr = null;
  if (pideCorr) try { const b = await pideCorr; if (b) corr = await cargarCorrectivos(b, [...mallas, ...ropa], rig); } catch (e) { console.warn('correctivos', e); }
  return { raiz, mallas, ropa, rig, corr };
}

export function crearRig(raiz, cfg) {
  const pref = (cfg.prefijoHuesos || 'mixamorig:').replace(/[^\w-]/g, ''); // GLTFLoader quita los «:» de los nombres
  const nombre = (k) => pref + ((cfg.huesos && cfg.huesos[k]) || k);
  const porNombre = {};
  raiz.traverse((o) => { if (o.isBone) porNombre[o.name] = o; });
  const H = {};
  const STD = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'];
  for (const [l] of LADOS) STD.push(l + 'Shoulder', l + 'Arm', l + 'ForeArm', l + 'Hand', l + 'UpLeg', l + 'Leg', l + 'Foot', l + 'ToeBase');
  for (const k of STD) { const b = porNombre[nombre(k)]; if (!b) throw new Error('Falta el hueso ' + k); H[k] = b; }
  const dedos = { Left: [], Right: [] };
  for (const [l] of LADOS) for (const d of (cfg.huesos.dedos || [])) { const b = porNombre[pref + l + d]; if (b) dedos[l].push(b); }
  // v207: la mano cerrada es una forma de la malla (agarre_L / agarre_R, creada por preparar.py) y el centro del puño
  // viene medido en el propio GLB (extras «lode»); los huesos de los dedos se quedan en reposo
  let extra = null;
  const formas = [];
  raiz.traverse((o) => {
    if (!extra && o.userData && o.userData.lode) { try { extra = JSON.parse(o.userData.lode); } catch (e) { /* sin datos */ } }
    if (o.isMesh && o.morphTargetDictionary && o.morphTargetDictionary.agarre_L != null) formas.push(o);
  });
  const dedosReposo = new Map();
  for (const l in dedos) for (const b of dedos[l]) dedosReposo.set(b, b.quaternion.clone());
  const puntaReposo = {};
  for (const [l] of LADOS) if (H[l + 'ToeBase']) puntaReposo[l] = H[l + 'ToeBase'].quaternion.clone();
  // el cuerpo apoyado en el suelo (y = 0) y centrado en x/z
  raiz.position.set(0, 0, 0);
  raiz.updateMatrixWorld(true);
  const caja = new THREE.Box3();
  raiz.traverse((o) => { if (o.isSkinnedMesh) { o.computeBoundingBox(); caja.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } }); // con el skin aplicado
  const p0 = H.Hips.getWorldPosition(V(0, 0, 0));
  raiz.position.set(-p0.x, -caja.min.y, -p0.z);
  raiz.updateMatrixWorld(true);

  /* ---------- medidas del reposo ---------- */
  const R = {}; // nombre -> { p: posición mundo, q: rotación mundo }
  for (const k in H) R[k] = { p: H[k].getWorldPosition(V(0, 0, 0)), q: H[k].getWorldQuaternion(new THREE.Quaternion()) };
  for (const l in dedos) dedos[l].forEach((b, i) => { R[l + 'Dedo' + i] = { p: b.getWorldPosition(V(0, 0, 0)), q: b.getWorldQuaternion(new THREE.Quaternion()) }; });
  const dir = (a, b) => R[b].p.clone().sub(R[a].p).normalize();
  const dist = (a, b) => R[a].p.distanceTo(R[b].p);
  const mano = cfg.mano || {};
  const palmaR = V(...(mano.palmaReposo || [0, -1, 0])).normalize();
  // marco «convencional» de reposo de cada hueso (el mismo criterio con el que se escriben las poses)
  const C = {};
  for (const k of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) C[k] = new THREE.Quaternion(); // erguido = postura natural del avatar
  for (const [l, s] of LADOS) {
    C[l + 'Shoulder'] = baseQ(V(s, 0.1, -0.15), Z);            // clavícula «neutra» de las poses
    C[l + 'Arm'] = baseQ(dir(l + 'Arm', l + 'ForeArm'), Z);    // codo hacia atrás en la T
    const df = dir(l + 'ForeArm', l + 'Hand');
    C[l + 'ForeArm'] = baseQ(df, mezclaGiro(df, Z, palmaR));
    const med = porNombre[pref + l + 'HandMiddle1'];
    const dm = med ? med.getWorldPosition(V(0, 0, 0)).sub(R[l + 'Hand'].p).normalize() : dedos[l].length ? dir(l + 'Hand', l + 'Dedo0') : df;
    C[l + 'Hand'] = baseQ(dm, palmaR);
    C[l + 'UpLeg'] = baseQ(dir(l + 'UpLeg', l + 'Leg'), Z);
    C[l + 'Leg'] = baseQ(dir(l + 'Leg', l + 'Foot'), Z);
    C[l + 'Foot'] = baseQ(V(0, 0, 1), Y);                      // pie plano hacia delante
    if (H[l + 'ToeBase']) C[l + 'ToeBase'] = baseQ(V(0, 0, 1), Y); // ronda 5: dedos del pie planos hacia delante (solo se usan con pie.punta)
  }
  // desfase: rotación real = convencional · O
  const O = {};
  for (const k in C) O[k] = C[k].clone().invert().multiply(R[k].q);
  const OD = {};
  for (const [l] of LADOS) OD[l] = dedos[l].map((b, i) => C[l + 'Hand'].clone().invert().multiply(R[l + 'Dedo' + i].q));
  const cierre = mano.cierre || [1, 1.2, 0.9];
  const agE = extra && extra.agarre;
  const conForma = !!(agE && formas.length);
  // centro del puño en el marco convencional de la mano (x = lado del pulgar, y = hacia los dedos, z = afuera de la palma)
  const G = { L: conForma ? V(...agE.L) : V(0, mano.adelante != null ? mano.adelante : 0.085, mano.palma != null ? mano.palma : 0.03) };
  G.R = conForma ? V(...agE.R) : G.L.clone().setX(-G.L.x);
  // las dos manos de la malla no son idénticas (el puño derecho queda ~9 mm más lejos de la muñeca): se usa un puño
  // simétrico (promedio de los dos) para que los brazos bloqueen igual; avatar.config.json → mano.puñoSimetrico: false lo desactiva
  if (conForma && mano.puñoSimetrico !== false) {
    const m = V((G.L.x - G.R.x) / 2, (G.L.y + G.R.y) / 2, (G.L.z + G.R.z) / 2);
    G.L.copy(m); G.R.copy(m).setX(-m.x);
  }
  // dedos de verdad (5 cadenas de 3 huesos + punta): se cierran alrededor del mango con su radio real
  const manos = !conForma ? crearManos(raiz, porNombre, pref, R, C, H, mano.radioAgarre || 0.0145) : null;
  if (manos) { G.L.copy(manos.G.L); G.R.copy(manos.G.R); }
  const M = {
    brazo: dist('LeftArm', 'LeftForeArm'), antebrazo: dist('LeftForeArm', 'LeftHand'),
    muslo: dist('LeftUpLeg', 'LeftLeg'), tibia: dist('LeftLeg', 'LeftFoot'),
    mano: (G.L.y + G.R.y) / 2, palma: (G.L.z + G.R.z) / 2, radioAgarre: (agE && agE.radio) || mano.radioAgarre || 0.016,
    tobillo: R.LeftFoot.p.y, apoyo: manos ? manos.apoyo : 0.06, // apoyo: altura del hueso de la mano sobre la superficie con la mano plana
   
    // del centro de la pelvis (hueso Hips) a cada articulación, en el marco del tronco erguido
    hombro: R.LeftArm.p.clone().sub(R.Hips.p), cadera: R.LeftUpLeg.p.clone().sub(R.Hips.p),
    cuello: R.Neck.p.y - R.Hips.p.y, altura: caja.max.y - caja.min.y,
    sentado: 0.12
  };
  M.alcance = M.brazo + M.antebrazo + M.mano; M.mujer = M.hombro.x / M.cadera.x < 1.9; // caderas anchas para sus hombros: camina con el acento de mujer (marcha.js)
  M.pieLargo = R.LeftToeBase ? Math.hypot(R.LeftToeBase.p.z - R.LeftFoot.p.z, R.LeftToeBase.p.y - R.LeftFoot.p.y) : 0.13; // tobillo → bola del pie
  // de pie: altura de la bola del pie y su distancia hacia delante desde el tobillo
  M.bola = R.LeftToeBase ? R.LeftToeBase.p.y : 0.025; M.pieZ = R.LeftToeBase ? R.LeftToeBase.p.z - R.LeftFoot.p.z : 0.125;
  M.largos = { L: [M.brazo, M.antebrazo], R: [dist('RightArm', 'RightForeArm'), dist('RightForeArm', 'RightHand')] };
  M.piernaLargos = { L: [M.muslo, M.tibia], R: [dist('RightUpLeg', 'RightLeg'), dist('RightLeg', 'RightFoot')] };
  // distancia hombro -> centro del puño con el codo a «grados» (180 = brazo recto); con la mano que menos alcanza
  M.alc = (grados = 175) => Math.sqrt(M.brazo ** 2 + M.antebrazo ** 2 - 2 * M.brazo * M.antebrazo * Math.cos(grados * Math.PI / 180)) + Math.min(G.L.y, G.R.y);
  M.dzPecho = R.Spine2.p.z - R.Hips.p.z; M.dyPecho = R.Spine2.p.y - R.Hips.p.y;
  // giro del pecho que deja la línea de los hombros paralela al eje x (el avatar de leofinearts viene ~2,4° girado; otros, 0°):
  // los ejercicios tumbados lo usan para nivelar los hombros sobre el banco
  M.giroHombros = Math.atan2(R.LeftArm.p.z - R.RightArm.p.z, R.LeftArm.p.x - R.RightArm.p.x) * 180 / Math.PI;
  // v248: altura de la barra en la espalda sobre Spine2 (trapecio alto); cada avatar la ajusta con extras «lode».medidas
  M.cabezaTumbado = 12; M.barraEspalda = 0.12; M.barraFuera = 0; M.abreBrazos = 0;
  /* ---------- v207: medidas de la malla en reposo (perfil del pecho, cabeza) para colocar el equipo respecto del cuerpo ---------- */
  {
    const mallas = [];
    raiz.traverse((o) => { if (o.isSkinnedMesh && !/^Ropa/.test(o.name) && !(o.parent && /^Ropa/.test(o.parent.name))) mallas.push(o); });
    const m = mallas[0], pos = m.geometry.attributes.position;
    m.skeleton.update();
    const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; const cara = m.geometry.attributes._cara;
    const iHead = m.skeleton.bones.indexOf(H.Head), iMuslo = m.skeleton.bones.indexOf(H.LeftUpLeg), iTibia = m.skeleton.bones.indexOf(H.LeftLeg);
    // espalda: lo que más sobresale en el ancho del banco (±13 cm): con una espalda musculosa la columna queda en un surco
    const iPie = m.skeleton.bones.indexOf(H.LeftFoot), talon = [], sec = { x: 0, f: 0, a: 0 };
    // v255: altura del tobillo con el talón apoyado y la punta levantada «a»°
    M.altoTalon = (a) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); let mn = 0; for (const [y, z] of talon) mn = Math.min(mn, y * c + z * s); return -mn; };
    const v = V(0, 0, 0), cab = [], frente = new Map(), frenteA = new Map(), espalda = new Map(), muslo = { d: [], a: [] }, tibia = { d: [], a: [] };
    // grosor de un segmento (muslo, tibia) delante y detrás de su hueso, en reposo (de pie: delante = +z)
    const grosor = (out, a, b, q) => { const ab = b.clone().sub(a), t = q.clone().sub(a).dot(ab) / ab.lengthSq(); if (t < 0.15 || t > 0.85) return; const r = q.clone().sub(a).addScaledVector(ab, -t); if (Math.abs(r.x) > 0.05) return; (r.z > 0 ? out.d : out.a).push(Math.abs(r.z)); };
    const yN = R.Neck.p.y, yH = R.Hips.p.y; const ladoX = new Map();
    const brazoB = new Set(m.skeleton.bones.map((b, j) => /Arm|Hand|Shoulder|Index|Middle|Ring|Pinky|Thumb/.test(b.name) ? j : -1).filter((j) => j >= 0));
    // v249: los perfiles del tronco (frente, espalda) no cuentan la cabeza: la barbilla no es pecho (y cambiar la cara no mueve el equipo)
    for (let i = 0; i < pos.count; i++) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); // con el skin aplicado (reposo)
      let best = 0, bi = -1;
      for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j); if (w > best) { best = w; bi = si.getComponent(i, j); } }
      if (bi === iHead && best > 0.5 && !(cara && cara.getX(i) > 0.5 && cara.getX(i) < 1.5)) cab.push(v.clone());   // v249: sin la máscara de la cara lisa
      if (bi === iMuslo && best > 0.5) grosor(muslo, R.LeftUpLeg.p, R.LeftLeg.p, v);
      if (Math.abs(v.y - R.LeftFoot.p.y - 0.075) < 0.03 && Math.abs(v.x - R.LeftFoot.p.x) < 0.09 && Math.abs(v.z - R.LeftFoot.p.z) < 0.12) { sec.x = Math.max(sec.x, Math.abs(v.x - R.LeftFoot.p.x)); sec.f = Math.max(sec.f, v.z - R.LeftFoot.p.z); sec.a = Math.max(sec.a, R.LeftFoot.p.z - v.z); } // v260: contorno sobre el tobillo (tobillera)
      if (bi === iPie && best > 0.5) talon.push([v.y - R.LeftFoot.p.y, v.z - R.LeftFoot.p.z]);
      if (bi === iTibia && best > 0.5) grosor(tibia, R.LeftLeg.p, R.LeftFoot.p, v);
      // v248: ancho lateral de cadera y muslos por cm de altura (sin brazos): mancuernas colgando por fuera de unas caderas anchas
      if (!brazoB.has(bi) && v.y > yH - 0.4 && v.y < yH + 0.2) { const k = Math.round((v.y - yH) * 100); ladoX.set(k, Math.max(ladoX.get(k) || 0, Math.abs(v.x - R.Hips.p.x))); }
      if (bi !== iHead && Math.abs(v.x - R.Hips.p.x) < 0.13 && v.y > yH - 0.2 && v.y < yN + 0.05) { const k = Math.round(v.y * 100); espalda.set(k, Math.min(espalda.has(k) ? espalda.get(k) : 9, v.z)); }
      // v248: frente en todo el ancho del tronco (pecho de mujer fuera de la línea media; muslos al tumbarse boca abajo)
      if (bi !== iHead && Math.abs(v.x - R.Hips.p.x) < 0.13 && v.y > yH - 0.16 && v.y < yN + 0.05) { const k = Math.round(v.y * 100); frenteA.set(k, Math.max(frenteA.get(k) || -9, v.z)); }
      if (bi !== iHead && Math.abs(v.x - R.Hips.p.x) < 0.035 && v.y > yH && v.y < yN + 0.05) { const k = Math.round(v.y * 100); frente.set(k, Math.max(frente.get(k) || -9, v.z)); }
    }
    const c = cab.reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(1 / Math.max(1, cab.length));
    let rc = 0; for (const q of cab) rc += q.distanceTo(c); rc = rc / Math.max(1, cab.length) * 1.18;
    // v248: una cabeza alargada (moño, nuca saliente) sobresale de la esfera media: al menos el 95 % de sus vértices dentro
    { const ds = cab.map((q) => q.distanceTo(c)).sort((a, b) => a - b); if (ds.length) M.cabezaR95 = ds[Math.floor(ds.length * 0.95)]; rc = Math.max(rc, (M.cabezaR95 || 0) * 0.9); }
    // v248: cuánto sale la cara (barbilla, nariz) por delante del centro y la nuca por detrás: la barra que rodea la cabeza los respeta
    let fz = 0, bz = 0; for (const q of cab) { fz = Math.max(fz, q.z - c.z); bz = Math.max(bz, c.z - q.z); }
    const pf = new Map(), pb = new Map();   // perfil por alturas (cm respecto del centro): lo más adelantado y lo más atrasado
    for (const q of cab) { const k = Math.round((q.y - c.y) * 100); pf.set(k, Math.max(pf.has(k) ? pf.get(k) : -9, q.z - c.z)); pb.set(k, Math.max(pb.has(k) ? pb.get(k) : -9, c.z - q.z)); }
    { const f = (k) => Math.max(ladoX.get(k - 1) || 0, ladoX.get(k) || 0, ladoX.get(k + 1) || 0);   // interpolado: sin escalones al subir la mano
      M.ladoX = (dy) => { const x = dy * 100, k = Math.floor(x); return f(k) + (f(k + 1) - f(k)) * (x - k); }; }
    M.cabeza = { c: c.sub(R.Head.p), r: rc, f: fz, b: bz, pf, pb };       // centro respecto del hueso Head (marco convencional = mundo en reposo)
    const ys = [...frente.keys()].sort((a, b) => a - b);
    // superficie delantera del tronco a cada altura, respecto del hueso Spine2 (en el marco del pecho)
    M.frente = ys.map((k) => [k / 100 - R.Spine2.p.y, frente.get(k) - R.Spine2.p.z]);
    M.frenteZ = (dy) => interp(M.frente, dy);
    const ye = [...espalda.keys()].sort((a, b) => a - b);
    M.espalda = ye.map((k) => [k / 100 - R.Spine2.p.y, R.Spine2.p.z - espalda.get(k)]); // cuánto sobresale la espalda por detrás
    M.espaldaZ = (dy) => interp(M.espalda, dy);
    // v252: tumbado boca arriba la cabeza DESCANSA en el banco: el ángulo del cuello (medio en Neck, entero en Head) que deja la nuca
    // a 2 cm del plano de la espalda (el banco queda algo por encima de él). Antes 12° fijos: con un cuello adelantado la cabeza flotaba 9 cm sobre el banco
    {
      let zB = 9; for (const [k, z] of espalda) { const y = k / 100; if (y > R.Spine2.p.y - 0.12 && y < R.Neck.p.y - 0.02) zB = Math.min(zB, z); }
      const N = R.Neck.p, D = R.Head.p.clone().sub(N), nuca = cab.filter((q) => q.z < R.Head.p.z + 0.02).map((q) => [q.y - R.Head.p.y, q.z - R.Head.p.z]);
      const atras = (g) => { const a = g * Math.PI / 180, z0 = N.z + D.y * Math.sin(a / 2) + D.z * Math.cos(a / 2); let m = 9; for (const [y, z] of nuca) m = Math.min(m, z0 + y * Math.sin(a) + z * Math.cos(a)); return m; };
      if (nuca.length && zB < 9) { let g = 14; while (g > -14 && atras(g - 0.5) >= zB + 0.022) g -= 0.5; M.cabezaTumbado = g; }
    }
    const pc = (a, q) => { a.sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : 0.06; };
    // v248: 0,98 (muslos gruesos: la barra los rozaba)
    M.musloDelante = pc(muslo.d, 0.98); M.musloAtras = pc(muslo.a, 0.95);
    if (sec.x > 0.015) M.tobilloSec = { x: sec.x, z: (sec.f + sec.a) / 2, dz: (sec.f - sec.a) / 2 };
    M.tibiaDelante = pc(tibia.d, 0.95); M.tibiaAtras = pc(tibia.a, 0.95);
    // espalda bajo los glúteos respecto del hueso Hips (para tumbarse) y altura del hueso Hips sentado en un asiento
    // v248: ventana más baja (−14 cm): unos glúteos grandes sobresalen más abajo del hueso Hips
    M.atrasHips = R.Hips.p.z - Math.min(...[...espalda.entries()].filter(([k]) => k / 100 - R.Hips.p.y > -0.14 && k / 100 - R.Hips.p.y < 0.06).map(([, z]) => z));
    const yf = [...frenteA.keys()].sort((a, b) => a - b);
    M.frenteAncho = yf.map((k) => [k / 100 - R.Spine2.p.y, frenteA.get(k) - R.Spine2.p.z]);
    M.frenteAnchoZ = (dy) => interp(M.frenteAncho, dy);
    M.sentado = cfg.sentado != null ? cfg.sentado : (M.musloAtras * 0.85 - (R.LeftUpLeg.p.y - R.Hips.p.y));
    // v247: cada avatar puede ajustar sus medidas desde su GLB (extras «lode».medidas): p. ej. glúteos más llenos al sentarse
    if (extra && extra.medidas) for (const [k, d] of Object.entries(extra.medidas)) if (typeof M[k] === 'number') M[k] += d;
    M.cuelloDy = R.Neck.p.y - R.Spine2.p.y;
    M.caderaDy = R.Hips.p.y - R.Spine2.p.y;
  }
  M.pierna = M.muslo + M.tibia;

  /* ---------- poner una pose ---------- */
  const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _v = V(0, 0, 0);
  const Wq = {};
  function fijar(k, qConv) { // rotación del mundo convencional -> local del hueso
    const b = H[k];
    const w = qConv.clone().multiply(O[k]);
    Wq[k] = w;
    b.parent.getWorldQuaternion(_qp);
    b.quaternion.copy(_q.copy(_qp).invert().multiply(w));
    // v266: aquí solo se pone al día este hueso; los que cuelgan de él, de una vez al final (posar, agarrar). Antes se recorría
    // el esqueleto entero en cada hueso y cambiar de ejercicio congelaba los teléfonos modestos
    b.updateMatrix(); b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
  }
  // un hueso y todo lo que cuelga de él, con los huesos de giro que van a su lado
  function propagar(b) { b.updateMatrixWorld(true); if (b.userData.sinGiro) b.userData.sinGiro.updateMatrixWorld(true); }
  const LARGO = {};
  function brazo(l, k, m, polo) {
    const hombro = H[l + 'Arm'].getWorldPosition(V(0, 0, 0));
    const ant = polo.clone().negate();
    const qM = m.eje ? baseQX(m.dir, m.eje) : baseQ(m.dir, ant);
    let g = manos ? manos.centro(k, m.radio) : G[k];
    if (m.cierre < 0) g = g.clone().setZ(g.z + (M.apoyo - g.z) * -m.cierre); // v255: mano plana, el agarre es el punto de la superficie bajo la palma
    const lb = LARGO[l] || (LARGO[l] = [dist(l + 'Arm', l + 'ForeArm'), dist(l + 'ForeArm', l + 'Hand')]); // cada brazo con sus propios largos
    const resolver = (q) => {
      const muneca = m.grip.clone().sub(g.clone().applyQuaternion(q));
      // v252: estirar el brazo del todo sin tirones: los últimos «estira» metros antes del largo máximo se acercan de forma suave. Con el
      // corte seco, cerca del brazo recto 2 mm de mano movían el codo 2 cm en un cuadro (hip thrust, curl con barra Z, frontales).
      // Con el brazo del todo estirado la mano queda como mucho a 4 mm del centro del agarre
      const s = m.estira || 0.01, L = lb[0] + lb[1] - 1e-3, dm = muneca.clone().sub(hombro), d = dm.length();
      if (d > L - s) muneca.copy(hombro).addScaledVector(dm, (L - s * Math.exp(-(d - L + s) / s)) / d);
      return ik2(hombro, muneca, lb[0], lb[1], polo);
    };
    let r = resolver(qM);
    // v255: muñeca natural. La mano cerrada gira alrededor del mango (el agarre no se mueve) hasta quedar en línea con el antebrazo: como
    // mucho ~38° hacia atrás y ~28° hacia la palma. Antes llegaba a 90° en los press, el hip thrust o el remo invertido
    const libre = m.fija === true ? 0 : 1 - (m.fija || 0), kG = manos && m.eje && libre > 0 ? libre * Math.max(0, Math.min(1, ((m.cierre != null ? m.cierre : 1) - 0.6) / 0.3)) : 0;
    if (kG > 0) {
      const q0 = qM.clone(), y0 = V(0, 1, 0).applyQuaternion(q0), z0 = V(0, 0, 1).applyQuaternion(q0);
      const tope = (x, a, b) => (x <= a ? x : a + (b - a) * (1 - Math.exp(-(x - a) / (b - a))));
      let giro = 0;
      for (let i = 0; i < 8; i++) {
        const f = r.fin.clone().sub(r.medio), al = Math.atan2(f.dot(z0), f.dot(y0));
        const nuevo = kG * (al - (al >= 0 ? tope(al, 0.3, 0.66) : -tope(-al, 0.2, 0.49)));
        if (Math.abs(nuevo - giro) < 1e-4) break;
        giro += (nuevo - giro) * 0.8;
        qM.copy(q0).multiply(_q.setFromAxisAngle(V(1, 0, 0), giro));
        r = resolver(qM);
      }
    }
    const zM = V(0, 0, 1).applyQuaternion(qM);
    const { medio: codo, fin, plano } = r;
    const dB = codo.clone().sub(hombro);
    fijar(l + 'Arm', baseQ(dB, ejeEstable(dB, ant, plano.clone().negate())));
    const df = fin.clone().sub(codo).normalize();
    fijar(l + 'ForeArm', baseQ(df, mezclaGiro(df, ant, zM)));
    fijar(l + 'Hand', qM);
    // mano cerrada alrededor del agarre (m.cierre = 0 la deja abierta)
    const kC = m.cierre != null ? m.cierre : 1;
    if (conForma) {
      const nombreForma = 'agarre_' + k;
      for (const o of formas) o.morphTargetInfluences[o.morphTargetDictionary[nombreForma]] = Math.min(1, Math.max(0, kC));
      for (const b of dedos[l]) { b.quaternion.copy(dedosReposo.get(b)); b.updateMatrixWorld(true); }
      return;
    }
    if (manos) { manos.cerrar(l, k, qM, Wq[l + 'Hand'], m.radio, kC, true); return; }
    let ang = 0;
    dedos[l].forEach((b, i) => {
      ang += (cierre[i] || 0) * kC;
      const w = qM.clone().multiply(_q.setFromAxisAngle(V(1, 0, 0), ang)).multiply(OD[l][i]);
      b.parent.getWorldQuaternion(_qp);
      b.quaternion.copy(_qp.invert().multiply(w));
      b.updateMatrixWorld(true);
    });
  }
  function pierna(l, pie, rodilla) {
    const cadera = H[l + 'UpLeg'].getWorldPosition(V(0, 0, 0));
    const arriba = pie.arriba || Y;
    const tob = pie.tobillo.clone().addScaledVector(arriba, (pie.alto != null ? pie.alto : M.tobillo) - 0.085);
    const lp = M.piernaLargos[l[0]];
    const { medio, fin, plano } = ik2(cadera, tob, lp[0], lp[1], rodilla);
    const dM = medio.clone().sub(cadera), dT = fin.clone().sub(medio);
    fijar(l + 'UpLeg', baseQ(dM, ejeEstable(dM, rodilla, plano)));
    fijar(l + 'Leg', baseQ(dT, ejeEstable(dT, rodilla, plano)));
    // v255: apoyado en el suelo, la planta va plana: las specs traen la punta 6-8° hacia abajo y los dedos se hundían 2 cm
    const plano0 = !pie.arriba && pie.dir.y < 0 && pie.dir.y > -0.16;
    fijar(l + 'Foot', baseQ(plano0 ? V(pie.dir.x, 0, pie.dir.z) : pie.dir, arriba));
    // ronda 5: dedos doblados (flexiones, en puntillas…): pie.punta = hacia dónde apuntan los dedos, pie.puntaArriba = su dorso
    // v253: sin pie.punta vuelven al reposo; si no, al cambiar de ejercicio se quedaban doblados como en el anterior
    const punta = H[l + 'ToeBase'];
    if (!punta) return;
    if (pie.punta) fijar(l + 'ToeBase', baseQ(pie.punta, pie.puntaArriba || Y));
    else punta.quaternion.copy(puntaReposo[l]);
  }
  // P: { pelvis, up, fwd, spine, chest, chestFwd, head, clav:{L,R}, mano:{L,R}:{grip,dir,eje?,cierre?}, codo:{L,R}, pie:{L,R}:{tobillo,dir}, rodilla:{L,R} }
  function posarTronco(P) {
    const cf = P.chestFwd || P.fwd;
    const qH = baseQ(P.up, P.fwd);
    H.Hips.parent.updateWorldMatrix(true, false);
    H.Hips.position.copy(H.Hips.parent.worldToLocal(P.pelvis.clone()));
    fijar('Hips', qH);
    const sp = P.spine.clone().normalize(), ch = P.chest.clone().normalize();
    fijar('Spine', baseQ(sp, P.fwd));
    fijar('Spine1', baseQ(sp.clone().add(ch), P.fwd.clone().add(cf)));
    const qC = baseQ(ch, cf);
    fijar('Spine2', qC);
    fijar('Neck', baseQ(ch.clone().add(P.head.clone().normalize()), P.headFwd ? cf.clone().add(P.headFwd) : cf));
    fijar('Head', baseQ(P.head, P.headFwd || cf)); // v260: headFwd = hacia dónde mira (caminata)
    for (const [l, s, k] of LADOS) {
      const cl = (P.clav && P.clav[k]) || V(s, 0.1, -0.15);
      fijar(l + 'Shoulder', baseQ(cl.clone().normalize().applyQuaternion(qC), Z.clone().applyQuaternion(qC)));
    }
  }
  function posar(P) {
    posarTronco(P);
    for (const [l, , k] of LADOS) {
      brazo(l, k, P.mano[k], P.codo[k]);
      pierna(l, P.pie[k], P.rodilla[k]);
    }
    propagar(H.Hips);
  }
  // v207: pone solo el tronco y devuelve dónde quedan las articulaciones (para escribir los ejercicios respecto del cuerpo real)
  const wp = (k) => H[k].getWorldPosition(V(0, 0, 0));
  function tronco(P) {
    posarTronco(P);
    const q = H.Spine2.getWorldQuaternion(new THREE.Quaternion()).multiply(_q.copy(O.Spine2).invert());
    const qc = H.Head.getWorldQuaternion(new THREE.Quaternion()).multiply(_q.copy(O.Head).invert());
    const qp = H.Hips.getWorldQuaternion(new THREE.Quaternion()).multiply(_q.copy(O.Hips).invert());
    return {
      hombro: { L: wp('LeftArm'), R: wp('RightArm') }, cadera: { L: wp('LeftUpLeg'), R: wp('RightUpLeg') },
      cuello: wp('Neck'), cabeza: wp('Head'), pecho: wp('Spine2'), pelvis: wp('Hips'),
      qPecho: q, qCabeza: qc, qPelvis: qp
    };
  }
  // en vivo (después del mixer): la mano vuelve exacta a su agarre aunque el clip venga de otra fuente
  function agarrar(l, grip, dirM, eje, polo, cierreM, radio, estira, fija) {
    brazo(l, l[0], { grip, dir: dirM, eje, cierre: cierreM, radio, estira, fija }, polo);
    propagar(H[l + 'Arm']);
  }
  // v260: brazo por giros locales (caminata: manos libres); los dedos se cierran como siempre
  function brazoFK(l, k, qs, radio, cierreM) {
    ['Arm', 'ForeArm', 'Hand'].forEach((h, i) => H[l + h].quaternion.copy(qs[i])); H[l + 'Arm'].updateMatrixWorld(true);
    const w = H[l + 'Hand'].getWorldQuaternion(new THREE.Quaternion()); if (manos) manos.cerrar(l, k, w.clone().multiply(O[l + 'Hand'].clone().invert()), w, radio, cierreM != null ? cierreM : 1);
  }
  // punto del agarre (centro del puño) de una mano en la pose actual
  function puntoAgarre(l, out = V(0, 0, 0)) {
    const h = H[l + 'Hand'];
    h.getWorldPosition(out);
    h.getWorldQuaternion(_q).multiply(_qp.copy(O[l + 'Hand']).invert());
    return out.add(_v.copy(manos ? manos.centro(l[0], manos.ultimo[l[0]]) : G[l[0]]).applyQuaternion(_q));
  }
  const huesos = [];
  raiz.traverse((o) => { if (o.isBone) huesos.push(o); });
  return { raiz, H, huesos, M, posar, tronco, agarrar, brazoFK, puntoAgarre, conForma, G, formas, dedos, manos, extra };
}

function interp(f, x) {
  if (x <= f[0][0]) return f[0][1];
  for (let i = 1; i < f.length; i++) if (f[i][0] >= x) { const t = (x - f[i - 1][0]) / (f[i][0] - f[i - 1][0] || 1); return f[i - 1][1] + (f[i][1] - f[i - 1][1]) * t; }
  return f[f.length - 1][1];
}
// referencia de giro a medio camino entre dos direcciones (perpendiculares al hueso): reparte el giro de la muñeca
// entre el antebrazo y la mano, como en un brazo real (Mixamo no trae huesos de giro)
function mezclaGiro(eje, a, b) {
  const pa = a.clone().addScaledVector(eje, -a.dot(eje)).normalize();
  const pb = b.clone().addScaledVector(eje, -b.dot(eje)).normalize();
  const s = pa.clone().add(pb);
  return s.lengthSq() < 1e-4 ? pa : s.normalize();
}
