// LODE · avatar real con rig de Mixamo (v206).
// Las poses de los ejercicios se escriben en «coordenadas de ejercicio» (dónde va la pelvis, hacia dónde mira el pecho,
// dónde agarra cada mano, dónde apoya cada pie). Este módulo las traduce a CUALQUIER esqueleto estándar de Mixamo:
// mide el esqueleto en su pose de reposo y resuelve brazos y piernas con IK de dos huesos usando sus largos reales.
// Así las animaciones no dependen de la malla: cambiar de avatar = cambiar 3d/avatar/avatar.config.json.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { baseQ, baseQX, ik2 } from './cuerpo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), Z = V(0, 0, 1);
const LADOS = [['Left', 1, 'L'], ['Right', -1, 'R']];

export async function cargarAvatar(url, cfg) {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const raiz = g.scene;
  const mallas = [];
  raiz.traverse((o) => { if (o.isSkinnedMesh) { o.frustumCulled = false; mallas.push(o); } });
  return { raiz, mallas, rig: crearRig(raiz, cfg) };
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
    const dm = dedos[l].length ? dir(l + 'Hand', l + 'Dedo0') : df;
    C[l + 'Hand'] = baseQ(dm, palmaR);
    C[l + 'UpLeg'] = baseQ(dir(l + 'UpLeg', l + 'Leg'), Z);
    C[l + 'Leg'] = baseQ(dir(l + 'Leg', l + 'Foot'), Z);
    C[l + 'Foot'] = baseQ(V(0, 0, 1), Y);                      // pie plano hacia delante
  }
  // desfase: rotación real = convencional · O
  const O = {};
  for (const k in C) O[k] = C[k].clone().invert().multiply(R[k].q);
  const OD = {};
  for (const [l] of LADOS) OD[l] = dedos[l].map((b, i) => C[l + 'Hand'].clone().invert().multiply(R[l + 'Dedo' + i].q));
  const cierre = mano.cierre || [1, 1.2, 0.9];
  const M = {
    brazo: dist('LeftArm', 'LeftForeArm'), antebrazo: dist('LeftForeArm', 'LeftHand'),
    muslo: dist('LeftUpLeg', 'LeftLeg'), tibia: dist('LeftLeg', 'LeftFoot'),
    mano: mano.adelante != null ? mano.adelante : 0.085, palma: mano.palma != null ? mano.palma : 0.03,
    tobillo: R.LeftFoot.p.y,
    // del centro de la pelvis (hueso Hips) a cada articulación, en el marco del tronco erguido
    hombro: R.LeftArm.p.clone().sub(R.Hips.p), cadera: R.LeftUpLeg.p.clone().sub(R.Hips.p),
    cuello: R.Neck.p.y - R.Hips.p.y, altura: caja.max.y - caja.min.y,
    sentado: cfg.sentado != null ? cfg.sentado : 0.12
  };
  M.alcance = M.brazo + M.antebrazo + M.mano;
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
    b.updateMatrixWorld(true);
  }
  function brazo(l, k, m, polo) {
    const hombro = H[l + 'Arm'].getWorldPosition(V(0, 0, 0));
    const ant = polo.clone().negate();
    const qM = m.eje ? baseQX(m.dir, m.eje) : baseQ(m.dir, ant);
    const yM = V(0, 1, 0).applyQuaternion(qM), zM = V(0, 0, 1).applyQuaternion(qM);
    const muneca = m.grip.clone().addScaledVector(yM, -M.mano).addScaledVector(zM, -M.palma);
    const { medio: codo, fin } = ik2(hombro, muneca, M.brazo, M.antebrazo, polo);
    fijar(l + 'Arm', baseQ(codo.clone().sub(hombro), ant));
    const df = fin.clone().sub(codo).normalize();
    fijar(l + 'ForeArm', baseQ(df, mezclaGiro(df, ant, zM)));
    fijar(l + 'Hand', qM);
    // dedos cerrados alrededor del agarre (m.cierre = 0 los deja abiertos)
    const kC = m.cierre != null ? m.cierre : 1;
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
    const { medio, fin } = ik2(cadera, tob, M.muslo, M.tibia, rodilla);
    fijar(l + 'UpLeg', baseQ(medio.clone().sub(cadera), rodilla));
    fijar(l + 'Leg', baseQ(fin.clone().sub(medio), rodilla));
    fijar(l + 'Foot', baseQ(pie.dir, arriba));
  }
  // P: { pelvis, up, fwd, spine, chest, chestFwd, head, clav:{L,R}, mano:{L,R}:{grip,dir,eje?,cierre?}, codo:{L,R}, pie:{L,R}:{tobillo,dir}, rodilla:{L,R} }
  function posar(P) {
    const cf = P.chestFwd || P.fwd;
    const qH = baseQ(P.up, P.fwd);
    H.Hips.parent.updateMatrixWorld(true);
    H.Hips.position.copy(H.Hips.parent.worldToLocal(P.pelvis.clone()));
    fijar('Hips', qH);
    const sp = P.spine.clone().normalize(), ch = P.chest.clone().normalize();
    fijar('Spine', baseQ(sp, P.fwd));
    fijar('Spine1', baseQ(sp.clone().add(ch), P.fwd.clone().add(cf)));
    const qC = baseQ(ch, cf);
    fijar('Spine2', qC);
    fijar('Neck', baseQ(ch.clone().add(P.head.clone().normalize()), cf));
    fijar('Head', baseQ(P.head, cf));
    for (const [l, s, k] of LADOS) {
      const cl = (P.clav && P.clav[k]) || V(s, 0.1, -0.15);
      fijar(l + 'Shoulder', baseQ(cl.clone().normalize().applyQuaternion(qC), Z.clone().applyQuaternion(qC)));
      brazo(l, k, P.mano[k], P.codo[k]);
      pierna(l, P.pie[k], P.rodilla[k]);
    }
  }
  // en vivo (después del mixer): la mano vuelve exacta a su agarre aunque el clip venga de otra fuente
  function agarrar(l, grip, dirM, eje, polo, cierreM) {
    brazo(l, l[0], { grip, dir: dirM, eje, cierre: cierreM }, polo);
  }
  // punto del agarre (centro del puño) de una mano en la pose actual
  function puntoAgarre(l, out = V(0, 0, 0)) {
    const h = H[l + 'Hand'];
    h.getWorldPosition(out);
    h.getWorldQuaternion(_q).multiply(_qp.copy(O[l + 'Hand']).invert());
    return out.add(_v.set(0, M.mano, M.palma).applyQuaternion(_q));
  }
  const huesos = [];
  raiz.traverse((o) => { if (o.isBone) huesos.push(o); });
  return { raiz, H, huesos, M, posar, agarrar, puntoAgarre };
}

// referencia de giro a medio camino entre dos direcciones (perpendiculares al hueso): reparte el giro de la muñeca
// entre el antebrazo y la mano, como en un brazo real (Mixamo no trae huesos de giro)
function mezclaGiro(eje, a, b) {
  const pa = a.clone().addScaledVector(eje, -a.dot(eje)).normalize();
  const pb = b.clone().addScaledVector(eje, -b.dot(eje)).normalize();
  const s = pa.clone().add(pb);
  return s.lengthSq() < 1e-4 ? pa : s.normalize();
}
