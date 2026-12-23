// v252 · Reparto del giro (torsión) del brazo, el antebrazo y el muslo. Al llevar las manos a la barra el húmero gira casi 180° sobre su propio
// eje; Mixamo solo tiene un hueso para todo el brazo y ese giro llegaba entero al deltoides, el pectoral y la axila.
// Aquí cada tramo recibe huesos auxiliares con la misma posición y dirección que el suyo pero con solo una parte del giro sobre su eje
// (0, ⅓ y ⅔): la articulación sigue al que no gira y la torsión aparece poco a poco hacia el otro extremo, como en un brazo real.
// v261: antes solo había un auxiliar (sin giro) y con ~180° la mitad del brazo se exprimía como un trapo (tríceps tras nuca, press tras nuca);
// con tres pasos ninguno pasa de ~60° y el grosor se conserva. Se añade el antebrazo: la pronación nace en la muñeca y no en el codo.
// El ángulo se sigue de forma continua: al cruzar 180° el brazo no da un salto al otro lado.
// No cambia ninguna animación (los huesos de siempre no se tocan) y no cuesta en la GPU: siguen siendo 4 huesos por vértice.
import * as THREE from 'three';

const Y = new THREE.Vector3(0, 1, 0), _d = new THREE.Quaternion(), _t = new THREE.Quaternion(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4();
const PASOS = [0, 1 / 3, 2 / 3], VUELTA = Math.PI * 2;

class Torsion {                                             // separa el giro local del hueso en balanceo · torsión sobre su eje
  constructor(hueso, arriba, lado) {
    this.b = hueso; this.q0 = hueso.quaternion.clone(); this.q0i = this.q0.clone().invert();
    this.eje = Y.clone().applyQuaternion(this.q0);          // eje del tramo en reposo, en el marco del padre
    this.arriba = arriba; this.lado = lado; this.ang = null; this.balanceo = new THREE.Quaternion();
  }
  medir() {
    _d.copy(this.b.quaternion).multiply(this.q0i);
    const k = _d.x * this.eje.x + _d.y * this.eje.y + _d.z * this.eje.z;
    let a = Math.hypot(k, _d.w) > 1e-6 ? 2 * Math.atan2(k, _d.w) : 0;
    this.balanceo.copy(_d).multiply(_t.setFromAxisAngle(this.eje, -a));
    // con el brazo en alto lo natural es que el pliegue del codo mire hacia la cabeza (~110° de torsión): de ahí se mide la vuelta más corta
    let c = 0; if (this.arriba) { const h = _u.copy(this.eje).applyQuaternion(this.balanceo).dot(this.arriba); c = -this.lado * 1.9 * suave(0.1, 1, h); }
    const cerca = (x, r) => x - VUELTA * Math.round((x - r) / VUELTA);
    a = cerca(a, this.ang == null ? c : this.ang); if (Math.abs(a - c) > 4.4) a = cerca(a, c);
    this.ang = a;
  }
}
class HuesoGiro extends THREE.Bone {
  constructor(torsion, k) { super(); this.name = torsion.b.name + (k ? 'Giro' + Math.round(k * 3) : 'SinGiro'); this.torsion = torsion; this.k = k; }
  seguir() {
    const t = this.torsion, b = t.b; t.medir();
    this.quaternion.copy(t.balanceo); if (this.k) this.quaternion.multiply(_t.setFromAxisAngle(t.eje, t.ang * this.k));
    this.quaternion.multiply(t.q0); this.position.copy(b.position); this.scale.copy(b.scale); this.updateMatrix();
  }
  updateMatrixWorld(f) { this.seguir(); super.updateMatrixWorld(f); }
  updateWorldMatrix(p, h) { this.seguir(); super.updateWorldMatrix(p, h); }
}

const suave = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const rampa = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * 0.7 + 0.3 * u * u * (3 - 2 * u); };   // casi lineal: el giro se nota menos cuanto más repartido

// mallas: todas las SkinnedMesh del avatar (cuerpo y ropa) en reposo; rig: el de crearRig
const TRAMOS = { Arm: ['ForeArm', 0.06, 0.92], ForeArm: ['Hand', 0.1, 0.9], UpLeg: ['Leg', 0.02, 0.72] };   // hueso: [siguiente, fracción donde empieza el giro, donde está completo]
export function repartirGiro(mallas, rig) {
  const nuevos = ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg'].map((k) => {
    const zona = k.replace(/^Left|^Right/, ''), lado = k[0] === 'L' ? 1 : -1, [sig, desde, hasta] = TRAMOS[zona], b = rig.H[k];
    const arriba = zona === 'Arm' ? Y.clone().applyQuaternion(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert()) : null;
    const t = new Torsion(b, arriba, lado), n = PASOS.map((p) => { const h = new HuesoGiro(t, p); b.parent.add(h); h.updateMatrixWorld(true); return h; });
    return { b, t, n, desde, hasta, largo: rig.H[k.replace(/(ForeArm|Arm|UpLeg)$/, sig)].position.length() };
  });
  for (const m of mallas) {
    const sk = m.skeleton, g = m.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pos = g.attributes.position, n = pos.count;
    const huesos = sk.bones.slice(), inv = sk.boneInverses.slice(), mapa = new Map();
    for (const x of nuevos) { const i = huesos.indexOf(x.b); if (i < 0) continue; mapa.set(i, { ...x, j: huesos.length, inv: inv[i] }); for (const h of x.n) { huesos.push(h); inv.push(inv[i].clone()); } }
    const I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
    for (let v = 0; v < n; v++) {
      let l = [];
      for (let c = 0; c < 4; c++) {
        const i = si.getComponent(v, c), w = sw.getComponent(v, c); if (w <= 0) continue;
        const x = mapa.get(i);
        if (!x) { l.push([i, w]); continue; }
        _m.multiplyMatrices(x.inv, m.bindMatrix); _v.fromBufferAttribute(pos, v).applyMatrix4(_m);
        const k = rampa(x.desde, x.hasta, _v.y / x.largo) * PASOS.length, e = Math.min(PASOS.length - 1, Math.floor(k)), f = k - e;   // entre qué dos pasos cae (el último es el hueso de siempre)
        if (f < 1) l.push([x.j + e, w * (1 - f)]); if (f > 0) l.push([e + 1 < PASOS.length ? x.j + e + 1 : i, w * f]);
      }
      if (l.length > 4) { l.sort((a, b) => b[1] - a[1]); const q = l[4][1]; l = l.slice(0, 4).map(([i, w]) => [i, Math.max(0, w - q)]); }   // corte continuo: sin saltos entre vértices vecinos
      const s = l.reduce((a, b) => a + b[1], 0) || 1;
      l.forEach(([i, w], c) => { I[v * 4 + c] = i; W[v * 4 + c] = w / s; });
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    m.bind(new THREE.Skeleton(huesos, inv), m.bindMatrix);
  }
  rig.giros = Object.fromEntries(nuevos.map((x) => [x.b.name.replace(/^mixamorig:?/, ''), x.t]));
}
