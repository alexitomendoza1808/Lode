// v248 · Skinning con cuaterniones duales (DQS): conserva el volumen en las articulaciones.
// El skinning lineal de three.js (LBS) mezcla MATRICES: en un giro grande (hombro con la barra en la espalda, cadera en
// la sentadilla profunda) la media de dos rotaciones se encoge y la zona se aplasta («efecto caramelo»). Con DQS se mezclan
// rotaciones rígidas: hombros, glúteos y caderas mantienen su forma en los extremos del recorrido.
// Cada matriz de hueso es rígida salvo una escala uniforme (la del armazón al exportar, p. ej. 0,875): se mezcla aparte
// y se aplica antes de girar (sin ella el cuerpo con DQS salía ~10 % más grande que las manos y la cabeza más alta). «uDQS» mezcla DQS con LBS (1 = solo DQS).
import * as THREE from 'three';

const GLSL_FN = /* glsl */`
vec4 dqQuat(mat4 m) {
  vec3 c0 = normalize(m[0].xyz), c1 = normalize(m[1].xyz), c2 = normalize(m[2].xyz);
  float m00 = c0.x, m11 = c1.y, m22 = c2.z, tr = m00 + m11 + m22, s;
  vec4 q;
  if (tr > 0.) { s = sqrt(tr + 1.) * 2.; q = vec4((c1.z - c2.y) / s, (c2.x - c0.z) / s, (c0.y - c1.x) / s, .25 * s); }
  else if (m00 > m11 && m00 > m22) { s = sqrt(1. + m00 - m11 - m22) * 2.; q = vec4(.25 * s, (c1.x + c0.y) / s, (c2.x + c0.z) / s, (c1.z - c2.y) / s); }
  else if (m11 > m22) { s = sqrt(1. + m11 - m00 - m22) * 2.; q = vec4((c1.x + c0.y) / s, .25 * s, (c2.y + c1.z) / s, (c2.x - c0.z) / s); }
  else { s = sqrt(1. + m22 - m00 - m11) * 2.; q = vec4((c2.x + c0.z) / s, (c2.y + c1.z) / s, .25 * s, (c0.y - c1.x) / s); }
  return q;
}
vec4 dqDual(vec4 q, vec3 t) { return .5 * vec4(q.w * t + cross(t, q.xyz), -dot(t, q.xyz)); }
vec3 dqRot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 dqTras(vec4 r, vec4 d) { return 2. * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz)); }
`;

export function conDQS(mat, mezcla = 1) {
  const u = { uDQS: { value: mezcla } };
  const previo = mat.onBeforeCompile;
  mat.onBeforeCompile = function (sh, r) {
    if (previo) previo.call(this, sh, r);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n#ifdef USE_SKINNING\nuniform float uDQS;\nattribute float dqsk;\n' + GLSL_FN + '#endif')
      .replace('#include <skinnormal_vertex>', `#ifdef USE_SKINNING
  vec3 beginNormalDQ = objectNormal;
#endif
#include <skinnormal_vertex>
#ifdef USE_SKINNING
  vec4 dqR, dqD; float dqS;
  {
    vec4 qx = dqQuat(boneMatX), qy = dqQuat(boneMatY), qz = dqQuat(boneMatZ), qw = dqQuat(boneMatW);
    // el signo se alinea con el hueso de MÁS peso (con el primero a secas, un peso 0 en x volteaba los demás: picos)
    vec4 ref = qx; float wm = skinWeight.x;
    if (skinWeight.y > wm) { ref = qy; wm = skinWeight.y; } if (skinWeight.z > wm) { ref = qz; wm = skinWeight.z; } if (skinWeight.w > wm) ref = qw;
    if (dot(qx, ref) < 0.) qx = -qx; if (dot(qy, ref) < 0.) qy = -qy; if (dot(qz, ref) < 0.) qz = -qz; if (dot(qw, ref) < 0.) qw = -qw;
    dqR = skinWeight.x * qx + skinWeight.y * qy + skinWeight.z * qz + skinWeight.w * qw;
    dqD = skinWeight.x * dqDual(qx, boneMatX[3].xyz) + skinWeight.y * dqDual(qy, boneMatY[3].xyz)
        + skinWeight.z * dqDual(qz, boneMatZ[3].xyz) + skinWeight.w * dqDual(qw, boneMatW[3].xyz);
    float ln = max(length(dqR), 1e-6); dqR /= ln; dqD /= ln;
    dqS = skinWeight.x * length(boneMatX[0].xyz) + skinWeight.y * length(boneMatY[0].xyz) + skinWeight.z * length(boneMatZ[0].xyz) + skinWeight.w * length(boneMatW[0].xyz);
  }
  {
    vec3 nB = mat3(bindMatrix) * vec3(beginNormalDQ);
    vec3 nD = mat3(bindMatrixInverse) * dqRot(dqR, nB);
    objectNormal = normalize(mix(objectNormal, nD, uDQS * dqsk));
  }
#endif`)
      .replace('#include <skinning_vertex>', `#ifdef USE_SKINNING
  vec3 dqAntes = transformed;
#endif
#include <skinning_vertex>
#ifdef USE_SKINNING
  {
    vec3 pB = (bindMatrix * vec4(dqAntes, 1.)).xyz;
    vec3 pD = (bindMatrixInverse * vec4(dqRot(dqR, pB * dqS) + dqTras(dqR, dqD), 1.)).xyz;
    transformed = mix(transformed, pD, uDQS * dqsk);
  }
#endif`);
  };
  const clave = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.customProgramCacheKey = () => clave() + '|dqs';
  mat.userData.dqs = u;
  return mat;
}

// Ejercicios con skinning lineal: el cuerpo se apoya en un asiento, banco o almohadilla (o el equipo va pegado a la cadera o
// entre los muslos). Ahí la piel SÍ se comprime contra el mueble; con DQS el glúteo o el hombro conservan su volumen y se
// meten en el acolchado. Sale de la revisión automática (revisar.cjs) con los dos avatares.
export const CLIPS_LBS = new Set([
  'sentadillaHack', 'sentadillaPendular', 'prensa', 'pantorrillaPrensa', 'pantorrillaSentado', 'pantorrillaDePie', 'pantorrillaSmith',
  'extensionCuadriceps', 'extensionUnaPierna', 'curlFemoralSentado', 'curlFemoralTumbado', 'curlFemoralMancuerna', 'curlFemoralDePie',
  'curlNordico', 'hipThrust', 'hipThrustMaquina', 'hipThrustSmith', 'abduccionMaquina', 'aduccionMaquina', 'pullThrough',
  'kettlebellSwing', 'sentadillaGoblet', 'sentadillaSumoMancuerna', 'stepUp', 'pesoMuertoSumo', 'rumanoSmith', 'lateralPolea',
]);

/* ---------- la misma deformación en la CPU (getVertexPosition), para que la revisión mida lo que se ve ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _si = new THREE.Vector4(), _sw = new THREE.Vector4();
// manos y dedos quedan con LBS: sus huesos se escalan al cerrar el puño (crearManos) y DQS supone huesos rígidos
const SIN_DQS = /Hand|Thumb|Index|Middle|Ring|Pinky|Dedo|Foot|Toe/i;
export function dqsCPU(malla, mezcla = 1) {
  const mz = () => (typeof mezcla === 'object' ? mezcla.uDQS.value : mezcla); // el uniform del material: un cambio en vivo vale para GPU y CPU
  const base = malla.applyBoneTransform.bind(malla);
  const g0 = malla.geometry, n = g0.attributes.position.count, kk = new Float32Array(n);
  const fuera = malla.skeleton.bones.map((b) => SIN_DQS.test(b.name));
  for (let i = 0; i < n; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (fuera[g0.attributes.skinIndex.getComponent(i, k)]) w += g0.attributes.skinWeight.getComponent(i, k);
    kk[i] = 1 - Math.min(1, w * 1.5);
  }
  g0.setAttribute('dqsk', new THREE.BufferAttribute(kk, 1));
  const lbs = new THREE.Vector3(), r = [0, 0, 0, 0], d = [0, 0, 0, 0], q0 = new THREE.Quaternion();
  malla.applyBoneTransform = function (i, v) {
    if (this.userData.corrCPU) this.userData.corrCPU(i, v);   // v261: formas correctivas (correctivos.js)
    const km = mz() * kk[i];
    if (km <= 0) return base(i, v);
    lbs.copy(v); base(i, lbs);
    const sk = this.skeleton, g = this.geometry;
    _si.fromBufferAttribute(g.attributes.skinIndex, i); _sw.fromBufferAttribute(g.attributes.skinWeight, i);
    r.fill(0); d.fill(0); let hay = false, esc = 0;
    let kMax = 0; for (let k = 1; k < 4; k++) if (_sw.getComponent(k) > _sw.getComponent(kMax)) kMax = k;
    _m.multiplyMatrices(sk.bones[_si.getComponent(kMax)].matrixWorld, sk.boneInverses[_si.getComponent(kMax)]); _m.decompose(_p, q0, _s); hay = true;
    for (let k = 0; k < 4; k++) {
      const w = _sw.getComponent(k); if (!w) continue;
      _m.multiplyMatrices(sk.bones[_si.getComponent(k)].matrixWorld, sk.boneInverses[_si.getComponent(k)]);
      _m.decompose(_p, _q, _s); esc += w * _s.x;
      if (!hay) { q0.copy(_q); hay = true; } else if (_q.dot(q0) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
      const t = _p; // parte dual = ½ (t, 0) ⊗ q
      const dx = 0.5 * (_q.w * t.x + (t.y * _q.z - t.z * _q.y)), dy = 0.5 * (_q.w * t.y + (t.z * _q.x - t.x * _q.z));
      const dz = 0.5 * (_q.w * t.z + (t.x * _q.y - t.y * _q.x)), dw = -0.5 * (t.x * _q.x + t.y * _q.y + t.z * _q.z);
      r[0] += w * _q.x; r[1] += w * _q.y; r[2] += w * _q.z; r[3] += w * _q.w;
      d[0] += w * dx; d[1] += w * dy; d[2] += w * dz; d[3] += w * dw;
    }
    const ln = Math.hypot(r[0], r[1], r[2], r[3]) || 1;
    for (let k = 0; k < 4; k++) { r[k] /= ln; d[k] /= ln; }
    _p.copy(v).applyMatrix4(this.bindMatrix).multiplyScalar(esc);
    const qv = new THREE.Vector3(r[0], r[1], r[2]), c1 = qv.clone().cross(_p).addScaledVector(_p, r[3]);
    _p.add(qv.clone().cross(c1).multiplyScalar(2));
    const dv = new THREE.Vector3(d[0], d[1], d[2]);
    _p.add(dv.clone().multiplyScalar(r[3]).addScaledVector(qv, -d[3]).add(qv.clone().cross(dv)).multiplyScalar(2));
    _p.applyMatrix4(this.bindMatrixInverse);
    return v.copy(lbs).lerp(_p, km);
  };
  return malla;
}
