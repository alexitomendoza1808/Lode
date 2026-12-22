// v261 · Formas correctivas. El skinning (aunque sea DQS) solo mezcla giros: con el brazo arriba el deltoides se aplanaba y el brazo salía
// del torso como un tallo; al agacharse el glúteo perdía su forma. Aquí la piel lleva, además, la diferencia con la forma REAL en varias
// posturas clave (brazo a 90° de lado, de frente, arriba, cruzado…), calculada fuera de línea con una simulación de tejido blando (húmero,
// clavícula y omóplato rígidos dentro de carne de volumen constante: 3d/avatar/v251/corr/). En vivo solo se mezclan según hacia dónde
// apunta el hueso: es suave en todo el recorrido y cuesta unas lecturas de textura en los vértices de esas zonas.
// Archivo «<avatar>.corr.bin»: cabecera JSON + flujos comprimidos con meshopt (los hace corr/empacar.py).
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const KM = 8, ANCHO = 2048;                                 // claves como máximo por región; ancho de la textura
const LADO = ['Left', 'Right'], V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();

export async function cargarCorrectivos(b, mallas, rig) { // b: ArrayBuffer del .corr.bin
  await MeshoptDecoder.ready;
  const dv = new DataView(b), nj = dv.getUint32(4, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, nj)));
  let o = 8 + nj;
  const F = J.flujos.map(([n, s, l]) => { const t = new Uint8Array(n * s); MeshoptDecoder.decodeVertexBuffer(t, n, s, new Uint8Array(b, o, l)); o += l; return t; });
  const indices = (f) => { const d = new Uint32Array(F[f].buffer); let a = 0; return d.map((x) => (a += x)); };
  // sombra propia por vértice (corr/luz.py): oclusión del entorno, surco fino y surco medio; la usa materialPielAvatar
  J.mallas.forEach((m, i) => { if (m.luz != null && mallas[i]) mallas[i].geometry.setAttribute('luz', new THREE.BufferAttribute(new Int8Array(F[m.luz].buffer), 4, true)); });
  // 1) la forma de partida (deltoides de la mujer): se suma una vez a la malla
  J.mallas.forEach((m, i) => {
    if (!m.base || !mallas[i]) return;
    const g = mallas[i].geometry, id = indices(m.base[0]), d = new DataView(F[m.base[1]].buffer), v = V();
    for (const k of ['position', 'normal']) { const a = g.attributes[k], n = new Float32Array(a.count * 3); for (let j = 0; j < a.count; j++) { v.fromBufferAttribute(a, j); v.toArray(n, j * 3); } g.setAttribute(k, new THREE.BufferAttribute(n, 3)); }
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    id.forEach((q, j) => { for (let c = 0; c < 3; c++) { P[q * 3 + c] += d.getInt16(j * 12 + c * 2, true) * 1e-5; N[q * 3 + c] += d.getInt8(j * 12 + 8 + c) * 2 / 127; } const l = Math.hypot(N[q * 3], N[q * 3 + 1], N[q * 3 + 2]) || 1; N[q * 3] /= l; N[q * 3 + 1] /= l; N[q * 3 + 2] /= l; });
  });
  // 2) una textura con todos los bloques: por vértice, 2 téxeles por clave (posición + normal; la magnitud va en los dos cuartos canales)
  let tex = 0; for (const m of J.mallas) for (const [, , , f] of m.lados) tex += F[f].length / 4;
  const alto = Math.ceil(tex / ANCHO), T = new Int8Array(ANCHO * alto * 4), dir = []; let p = 0;
  J.mallas.forEach((m, i) => {
    if (!mallas[i]) return;
    const n = mallas[i].geometry.attributes.position.count, C = new Float32Array(n * 4).fill(-1);
    for (const [r, l, fi, fd] of m.lados) {
      const K = J.regiones[r].claves.length, id = indices(fi); T.set(new Int8Array(F[fd].buffer), p * 4);
      id.forEach((q, j) => { const h = /* dos zonas por vértice como mucho */ C[q * 4 + l * 2] < 0 ? l : 1 - l; C[q * 4 + h * 2] = p + j * K * 2; C[q * 4 + h * 2 + 1] = r * 2 + l; }); p += id.length * K * 2;
    }
    mallas[i].geometry.setAttribute('corr', new THREE.BufferAttribute(C, 4)); dir.push(C);
  });
  const textura = new THREE.DataTexture(T, ANCHO, alto, THREE.RGBAFormat, THREE.ByteType); textura.internalFormat = 'RGBA8_SNORM'; textura.needsUpdate = true;
  // 3) mezcla por dirección del hueso: funciones radiales sobre la esfera; las claves «nulas» son posturas donde la piel de siempre ya está bien
  const nR = J.regiones.length * 2, pesos = new Float32Array(nR * KM), uMax = J.regiones.flatMap((r) => [r.max, r.max]);
  const R = J.regiones.map((r) => {
    const K = [...r.claves, ...r.nulas].map((c) => V().fromArray(c).normalize()), s = r.sigma * Math.PI / 180, f = (a, b) => { const t = Math.acos(Math.min(1, Math.max(-1, a.dot(b)))) / s; return Math.exp(-t * t); };
    return { ...r, K, f, inv: invertir(K.map((a) => K.map((b) => f(a, b)))), sello: [NaN, NaN, NaN, NaN, NaN, NaN] };
  });
  const a = V(), c = V(), q = Q();
  // marco del cuerpo respecto del hueso, en reposo (con las inversas del esqueleto: no depende de la postura del momento). El codo usa el brazo de su lado
  const esq = mallas[0].skeleton, reposo = (h) => Q().setFromRotationMatrix(new THREE.Matrix4().extractRotation(new THREE.Matrix4().copy(esq.boneInverses[esq.bones.indexOf(h)])));   // inversa del hueso en reposo
  for (const r of R) r.hu = LADO.map((L) => { const h = rig.H[r.marco] || rig.H[L + r.marco]; return { h, q: reposo(h) }; });
  function actualizar() {
    let cambio = false;
    R.forEach((r, i) => {
      LADO.forEach((L, l) => {
        q.setFromRotationMatrix(_m.extractRotation(r.hu[l].h.matrixWorld)).multiply(r.hu[l].q).invert();
        a.setFromMatrixPosition(rig.H[L + r.de].matrixWorld); c.setFromMatrixPosition(rig.H[L + r.a].matrixWorld).sub(a).normalize().applyQuaternion(q); if (l) c.x = -c.x;
        const s = r.sello; if (Math.abs(s[l * 3] - c.x) + Math.abs(s[l * 3 + 1] - c.y) + Math.abs(s[l * 3 + 2] - c.z) < 1e-5) return;
        s[l * 3] = c.x; s[l * 3 + 1] = c.y; s[l * 3 + 2] = c.z; cambio = true;
        const g = r.K.map((k) => r.f(k, c)); let t = 0; const w = r.inv.map((fila) => { let x = 0; for (let j = 0; j < g.length; j++) x += fila[j] * g[j]; x = Math.max(0, x); t += x; return x; });
        for (let j = 0; j < KM; j++) pesos[(i * 2 + l) * KM + j] = j < r.claves.length ? w[j] / (t || 1) : 0;
      });
    });
    return cambio;
  }
  const u = { uCorrT: { value: textura }, uCorrW: { value: pesos }, uCorrM: { value: uMax }, uCorrK: { value: 1 } };
  const sis = { u, nR, actualizar, pesos, regiones: R };
  mallas.forEach((m) => { if (!m.geometry.attributes.corr) return; m.userData.corr = sis; const antes = m.onBeforeRender; m.onBeforeRender = function (...x) { actualizar(); antes.apply(this, x); };
    // la misma corrección en la CPU (dqs.js la suma antes de deformar): la revisión mide lo que se ve
    const C = m.geometry.attributes.corr.array; let ult = -1;
    m.userData.corrCPU = (i, v) => { const f = performance.now(); if (f - ult > 0) { actualizar(); ult = f; } for (let l = 0; l < 2; l++) { const o0 = C[i * 4 + l * 2]; if (o0 < 0) continue; const g = C[i * 4 + l * 2 + 1]; for (let k = 0; k < KM; k++) { const w = pesos[g * KM + k] * u.uCorrK.value; if (w < 5e-4) continue; const t = (o0 + k * 2) * 4, mg = (T[t + 3] * 128 + T[t + 7]) / 16255 * uMax[g] * w / 127; v.x += T[t] * mg; v.y += T[t + 1] * mg; v.z += T[t + 2] * mg; } } return v; }; });
  return sis;
}
const _m = new THREE.Matrix4();
function invertir(M) {   // Gauss-Jordan
  const n = M.length, A = M.map((f, i) => [...f, ...f.map((_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i]; for (let j = 0; j < 2 * n; j++) A[i][j] /= d; for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i]; if (f) for (let j = 0; j < 2 * n; j++) A[k][j] -= f * A[i][j]; } }
  return A.map((f) => f.slice(n));
}

// el shader: suma la corrección a la posición y a la normal ANTES del skinning
export function conCorrectivos(mat, sis) {
  const previo = mat.onBeforeCompile, clave = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = function (sh, r) {
    if (previo) previo.call(this, sh, r);
    Object.assign(sh.uniforms, sis.u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 corr;
uniform highp sampler2D uCorrT; uniform float uCorrW[${sis.nR * KM}]; uniform float uCorrM[${sis.nR}]; uniform float uCorrK;
void corrLado(float o, float g, inout vec3 p, inout vec3 n) {
  int b = int(o + .5), r = int(g + .5);
  for (int k = 0; k < ${KM}; k++) {
    float w = uCorrW[r * ${KM} + k] * uCorrK; if (w < 5e-4) continue;
    int t = b + k * 2; vec4 a = texelFetch(uCorrT, ivec2(t % ${ANCHO}, t / ${ANCHO}), 0); t++; vec4 c = texelFetch(uCorrT, ivec2(t % ${ANCHO}, t / ${ANCHO}), 0);
    p += a.xyz * ((a.w * 128. + c.w) * (127. / 16255.) * uCorrM[r] * w); n += c.xyz * (2. * w);
  }
}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vec3 corrP = vec3(0.), corrN = vec3(0.);
if (corr.x >= 0.) corrLado(corr.x, corr.y, corrP, corrN); if (corr.z >= 0.) corrLado(corr.z, corr.w, corrP, corrN);
objectNormal = normalize(objectNormal + corrN);`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += corrP;');
  };
  mat.customProgramCacheKey = () => clave() + '|corr';
  return mat;
}
