// v252 · Reparto del giro del brazo y del muslo. Al llevar las manos a la barra el húmero gira casi 180° sobre su propio eje; Mixamo solo
// tiene un hueso para todo el brazo y ese giro llegaba entero al deltoides, el pectoral y la axila: pliegue delante del hombro y
// triángulos dados la vuelta (con cuaterniones duales, a ~180° dos vértices vecinos giran cada uno por un lado).
// Aquí cada brazo recibe un hueso auxiliar con la misma posición y dirección que el brazo pero SIN giro sobre su eje: el hombro
// lo sigue a él y el giro aparece poco a poco hacia el codo, como en un brazo real. No cambia ninguna animación (los huesos de
// siempre no se tocan) y no cuesta nada en la GPU: siguen siendo 4 huesos por vértice. Con el muslo pasa lo mismo (la rodilla
// mira hacia fuera en la sentadilla): el giro se reparte de la cadera hacia la rodilla y la piel del muslo no ondula.
import * as THREE from 'three';

const Y = new THREE.Vector3(0, 1, 0), _d = new THREE.Quaternion(), _t = new THREE.Quaternion(), _v = new THREE.Vector3(), _m = new THREE.Matrix4();

class HuesoSinGiro extends THREE.Bone {
  constructor(brazo) {
    super();
    this.name = brazo.name + 'SinGiro';
    this.brazo = brazo;
    this.q0i = brazo.quaternion.clone().invert(); this.q0 = brazo.quaternion.clone();
    this.eje = Y.clone().applyQuaternion(this.q0);          // eje del brazo en reposo, en el marco del hombro
  }
  seguir() {                                                // giro local del brazo = balanceo · torsión → se queda el balanceo
    const b = this.brazo;
    _d.copy(b.quaternion).multiply(this.q0i);
    const k = _d.x * this.eje.x + _d.y * this.eje.y + _d.z * this.eje.z;
    _t.set(this.eje.x * k, this.eje.y * k, this.eje.z * k, _d.w);
    if (_t.lengthSq() > 1e-8) _d.multiply(_t.normalize().invert());
    this.quaternion.copy(_d).multiply(this.q0); this.position.copy(b.position); this.scale.copy(b.scale);
    this.updateMatrix();
  }
  updateMatrixWorld(f) { this.seguir(); super.updateMatrixWorld(f); }
  updateWorldMatrix(p, h) { this.seguir(); super.updateWorldMatrix(p, h); }
}

const suave = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

// mallas: todas las SkinnedMesh del avatar (cuerpo y ropa) en reposo; rig: el de crearRig
const TRAMOS = { Arm: ['ForeArm', 0.12, 0.9], UpLeg: ['Leg', 0.02, 0.72] };   // hueso: [siguiente, fracción donde empieza el giro, donde está completo]
export function repartirGiro(mallas, rig) {
  const nuevos = ['LeftArm', 'RightArm', 'LeftUpLeg', 'RightUpLeg'].map((k) => {
    const [sig, desde, hasta] = TRAMOS[k.replace(/^Left|^Right/, '')], b = rig.H[k], n = new HuesoSinGiro(b);
    b.parent.add(n); b.userData.sinGiro = n; n.updateMatrixWorld(true);
    return { b, n, desde, hasta, largo: rig.H[k.replace(/(Arm|UpLeg)$/, sig)].position.length() };
  });
  for (const m of mallas) {
    const sk = m.skeleton, g = m.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pos = g.attributes.position, n = pos.count;
    const huesos = sk.bones.slice(), inv = sk.boneInverses.slice(), mapa = new Map();
    for (const x of nuevos) { const i = huesos.indexOf(x.b); if (i < 0) continue; mapa.set(i, { ...x, j: huesos.length, inv: inv[i] }); huesos.push(x.n); inv.push(inv[i].clone()); }
    const I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
    for (let v = 0; v < n; v++) {
      let l = [];
      for (let c = 0; c < 4; c++) {
        const i = si.getComponent(v, c), w = sw.getComponent(v, c); if (w <= 0) continue;
        const x = mapa.get(i);
        if (!x) { l.push([i, w]); continue; }
        _m.multiplyMatrices(x.inv, m.bindMatrix); _v.fromBufferAttribute(pos, v).applyMatrix4(_m);
        const k = suave(x.desde, x.hasta, _v.y / x.largo);       // 0 = hombro (sin giro) → 1 = codo (giro completo)
        if (k < 1) l.push([x.j, w * (1 - k)]); if (k > 0) l.push([i, w * k]);
      }
      if (l.length > 4) { l.sort((a, b) => b[1] - a[1]); const q = l[4][1]; l = l.slice(0, 4).map(([i, w]) => [i, Math.max(0, w - q)]); }   // corte continuo: sin saltos entre vértices vecinos
     
      const s = l.reduce((a, b) => a + b[1], 0) || 1;
      l.forEach(([i, w], c) => { I[v * 4 + c] = i; W[v * 4 + c] = w / s; });
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    m.bind(new THREE.Skeleton(huesos, inv), m.bindMatrix);
  }
}
