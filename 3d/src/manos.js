// LODE · manos con dedos de verdad: cada dedo se cierra alrededor del mango (barra, mancuerna, maneral)
// hasta tocarlo, falange por falange, con el grosor real de la malla. Funciona con cualquier avatar que traiga
// las 5 cadenas de Mixamo (HandThumb/Index/Middle/Ring/Pinky 1-4); si no las trae, devuelve null.
// Todo se calcula en el marco «convencional» de la mano (x = de lado a lado, y = hacia los dedos, z = afuera de la palma)
// y se guarda por radio de mango: en cada cuadro solo se componen unos pocos cuaterniones.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DEDOS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
const X = V(1, 0, 0), Z = V(0, 0, 1);
// flexión máxima de cada falange (grados) y cuánto se juntan los dedos al cerrar (0 = nada, 1 = paralelos)
const MAX = [95, 110, 90], MAX_P = [60, 75, 80], JUNTAR = 0.9;

export function crearManos(raiz, porNombre, pref, R, C, H, radio0) {
  const lados = ['Left', 'Right'];
  const cad = {};
  for (const l of lados) {
    cad[l] = {};
    for (const d of DEDOS) {
      const c = [1, 2, 3, 4].map((i) => porNombre[pref + l + 'Hand' + d + i]);
      if (c.some((b) => !b)) return null;
      cad[l][d] = c;
    }
  }
  let malla = null;
  raiz.traverse((o) => { if (o.isSkinnedMesh && !/^Ropa/.test(o.name) && !(o.parent && /^Ropa/.test(o.parent.name)) && (!malla || o.geometry.attributes.position.count > malla.geometry.attributes.position.count)) malla = o; });
  if (!malla) return null;

  /* ---------- medidas del reposo, en el marco de cada mano ---------- */
  const base = {};
  for (const l of lados) {
    const qi = C[l + 'Hand'].clone().invert(), p0 = R[l + 'Hand'].p;
    const loc = (p) => p.clone().sub(p0).applyQuaternion(qi);
    const b = { pts: {}, od: {}, grosor: {}, qi, loc };
    for (const d of DEDOS) {
      b.pts[d] = cad[l][d].map((h) => loc(h.getWorldPosition(V(0, 0, 0))));
      b.od[d] = cad[l][d].slice(0, 3).map((h) => qi.clone().multiply(h.getWorldQuaternion(new THREE.Quaternion())));
      b.grosor[d] = [[], [], []];
    }
    b.palma = [];
    base[l] = b;
  }
  // grosor de cada falange y superficie de la palma, medidos en la malla (vértices de cada hueso)
  {
    const sk = malla.skeleton, si = malla.geometry.attributes.skinIndex, sw = malla.geometry.attributes.skinWeight;
    const ref = new Map();
    for (const l of lados) {
      ref.set(sk.bones.indexOf(H[l + 'Hand']), { l, palma: true });
      for (const d of DEDOS) cad[l][d].slice(0, 3).forEach((h, j) => ref.set(sk.bones.indexOf(h), { l, d, j }));
    }
    sk.update();
    const v = V(0, 0, 0);
    for (let i = 0; i < si.count; i++) {
      let best = 0, bi = -1;
      for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j); if (w > best) { best = w; bi = si.getComponent(i, j); } }
      const r = best > 0.6 && ref.get(bi);
      if (!r) continue;
      const b = base[r.l];
      const q = b.loc(malla.getVertexPosition(i, v).applyMatrix4(malla.matrixWorld));
      if (r.palma) { b.palma.push(q); continue; }
      const P = b.pts[r.d], a = P[r.j], ab = P[r.j + 1].clone().sub(a), t = q.clone().sub(a).dot(ab) / ab.lengthSq();
      if (t < 0.15 || t > 0.85) continue;
      b.grosor[r.d][r.j].push(q.clone().sub(a).addScaledVector(ab, -t).length());
    }
  }
  const mediana = (a, def) => { if (!a.length) return def; a.sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
  for (const l of lados) {
    const b = base[l];
    for (const d of DEDOS) b.grosor[d] = b.grosor[d].map((a, j) => Math.min(0.0105, mediana(a, [0.009, 0.008, 0.007][j]))); // la base del pulgar incluye la eminencia tenar: tope de 1 cm
    // nudillos (cabeza de la falange proximal de índice a meñique) y superficie de la palma bajo ellos
    const nud = DEDOS.slice(1).map((d) => b.pts[d][0]);
    const xs = nud.map((p) => p.x), yN = nud.reduce((s, p) => s + p.y, 0) / 4;
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const yG = yN - 0.012;
    const zs = b.palma.filter((p) => p.y > yG - 0.03 && p.y < yN && p.x > x0 && p.x < x1).map((p) => p.z).sort((u, w) => u - w);
    const zPalma = zs.length ? zs[Math.floor(zs.length * 0.9)] : 0.02;
    b.g0 = V((x0 + x1) / 2, yG, zPalma);
    // v255: lo que más sobresale de la palma (con el talón de la mano): la altura del hueso sobre el suelo con la mano plana
    const zp = b.palma.filter((p) => p.y > 0.01 && p.y < yN).map((p) => p.z).sort((u, w) => u - w);
    b.apoyo = zp.length ? zp[Math.floor(zp.length * 0.97)] : 0.03;
  }
  // puño simétrico: las dos manos con el mismo centro (espejo en x)
  {
    const gl = base.Left.g0, gr = base.Right.g0;
    const m = V((gl.x - gr.x) / 2, (gl.y + gr.y) / 2, (gl.z + gr.z) / 2);
    base.Left.g0 = m.clone(); base.Right.g0 = m.clone().setX(-m.x);
  }
  const apoyo = (base.Left.apoyo + base.Right.apoyo) / 2;
  const centro = (k, r) => base[k === 'L' ? 'Left' : 'Right'].g0.clone().setZ(base[k === 'L' ? 'Left' : 'Right'].g0.z + (r || radio0));

  /* ---------- cierre alrededor de un mango de radio r (se calcula una vez por radio) ---------- */
  const _q = new THREE.Quaternion();
  const girar = (pts, desde, piv, eje, ang) => { _q.setFromAxisAngle(eje, ang); for (let i = desde; i < pts.length; i++) pts[i].sub(piv).applyQuaternion(_q).add(piv); };
  // cada falange gira hasta que su punta llega a la superficie del mango (sin hundirse más de 3 mm por el medio)
  // distancia de un segmento al eje del mango (recta por g con dirección x)
  const distEje = (a, b, g) => {
    let m = 1e9;
    for (let t = 0.3; t <= 1.0001; t += 0.1) { const y = a.y + (b.y - a.y) * t - g.y, z = a.z + (b.z - a.z) * t - g.z; m = Math.min(m, Math.hypot(y, z)); }
    return m;
  };
  const distRecta = (a, b, g) => { // para el pulgar: misma recta, en 3D
    let m = 1e9;
    for (let t = 0.3; t <= 1.0001; t += 0.1) { const p = a.clone().lerp(b, t); m = Math.min(m, Math.hypot(p.y - g.y, p.z - g.z)); }
    return m;
  };
  const cache = new Map();
  function resolver(l, r) {
    const key = l + Math.round(r * 2000);
    if (cache.has(key)) return cache.get(key);
    const b = base[l], g = b.g0.clone().setZ(b.g0.z + r), pasos = {}, curvo = {};
    for (const d of [...DEDOS.slice(1), 'Thumb']) {
      const P = b.pts[d].map((p) => p.clone()), lista = [];
      if (d !== 'Thumb') {
        // juntar los dedos: girar alrededor de la normal de la palma hacia la dirección de la mano
        const d0 = P[1].clone().sub(P[0]);
        const lat = Math.atan2(d0.x, d0.y), fi = lat * JUNTAR;
        girar(P, 1, P[0].clone(), Z, fi);
        lista.push({ eje: Z.clone(), ang: fi });
        const eje = X.clone(); // todos los dedos se doblan en el mismo plano, perpendicular al mango
        for (let j = 0; j < 3; j++) {
          const R0 = r + b.grosor[d][j] * 0.92;
          let ang = 0;
          const paso = Math.PI / 180 * 1.5;
          while (ang < MAX[j] * Math.PI / 180 && Math.hypot(P[j + 1].y - g.y, P[j + 1].z - g.z) > R0 && distEje(P[j], P[j + 1], g) > R0 - 0.003) { girar(P, j + 1, P[j].clone(), eje, paso); ang += paso; }
          lista.push({ eje: eje.clone(), ang });
        }
      } else {
        // pulgar: la base va por el lado de la palma (cerca del mango, del lado de la muñeca) y las falanges cruzan por
        // encima de los dedos cerrados hasta descansar sobre las puntas de índice y medio (agarre envolvente)
        const I = curvo.Index, Me = curvo.Middle;
        const sobre = I[2].clone().add(I[3]).add(Me[2]).add(Me[3]).multiplyScalar(0.25);
        const rad = V(0, sobre.y - g.y, sobre.z - g.z).normalize();
        let extra = b.grosor.Index[2] + b.grosor[d][2] * 0.8, Q = null, P2 = null;
        const lim = MAX_P.map((a) => a * Math.PI / 180);
        const angQ = (q) => 2 * Math.acos(Math.min(1, Math.abs(q.w)));
        for (let intento = 0; intento < 5; intento++) {
          const meta = sobre.clone().addScaledVector(rad, extra);
          const w = V(b.pts[d][1].x, g.y - 0.6 * (r + b.grosor[d][0] + 0.004), g.z + 0.8 * (r + b.grosor[d][0] + 0.004));
          P2 = b.pts[d].map((p) => p.clone());
          Q = [0, 1, 2].map(() => new THREE.Quaternion());
          const tot = [0, 1, 2].map(() => new THREE.Quaternion());
          const rotar = (k, hacia, ref) => {
            const a = P2[ref].clone().sub(P2[k]).normalize(), t = hacia.clone().sub(P2[k]).normalize();
            const q = new THREE.Quaternion().setFromUnitVectors(a, t);
            const nuevo = q.clone().multiply(tot[k]);
            if (angQ(nuevo) > lim[k]) { const lleva = angQ(tot[k]), f = Math.max(0, lim[k] - lleva) / Math.max(1e-6, angQ(q)); q.identity().slerp(new THREE.Quaternion().setFromUnitVectors(a, t), Math.min(1, f)); }
            tot[k].premultiply(q);
            for (let m = k + 1; m < 4; m++) P2[m].sub(P2[k]).applyQuaternion(q).add(P2[k]);
            for (let m = k; m < 3; m++) Q[m].premultiply(q);
          };
          rotar(0, w, 1);
          for (let it = 0; it < 16; it++) { rotar(2, meta, 3); rotar(1, meta, 3); }
          let pen = 0;
          for (let k = 1; k < 3; k++) pen = Math.max(pen, r + b.grosor[d][k] * 0.85 - distRecta(P2[k], P2[k + 1], g));
          if (pen <= 0.001) break;
          extra += pen;
        }
        P.splice(0, 4, ...P2);
        lista.Q = Q; lista.P = P2.map((p) => p.toArray().map((x) => +x.toFixed(3))); lista.meta = sobre.clone().addScaledVector(rad, extra).toArray().map((x) => +x.toFixed(3)); lista.g = g.toArray().map((x) => +x.toFixed(3));
      }
      curvo[d] = P;
      pasos[d] = lista;
    }
    cache.set(key, pasos);
    return pasos;
  }

  /* ---------- mano plana (apoyada en el suelo o en un banco): los dedos se estiran hasta tocar la superficie ---------- */
  const planas = {};
  function plana(l) {
    if (planas[l]) return planas[l];
    const b = base[l], res = {};
    for (const d of DEDOS) {
      const P = b.pts[d].map((p) => p.clone()), Q = [0, 1, 2].map(() => new THREE.Quaternion());
      for (let j = 0; j < 3; j++) {
        const s = P[j + 1].clone().sub(P[j]), L = s.length(), zT = apoyo - b.grosor[d][j] - 0.005;
        const quiere = Math.asin(Math.max(-0.6, Math.min(0.6, (zT - P[j].z) / L))), ang = quiere - Math.asin(Math.max(-1, Math.min(1, s.z / L)));
        const q = new THREE.Quaternion().setFromAxisAngle(s.clone().cross(Z).normalize(), ang);
        for (let m = j + 1; m < 4; m++) P[m].sub(P[j]).applyQuaternion(q).add(P[j]);
        for (let m = j; m < 3; m++) Q[m].premultiply(q);
      }
      res[d] = Q;
    }
    return (planas[l] = res);
  }

  /* ---------- poner los dedos (qM = rotación convencional de la mano, qH = rotación real del hueso de la mano) ---------- */
  const ultimo = { L: radio0, R: radio0 };
  const _a = new THREE.Quaternion(), _w = new THREE.Quaternion(), _p = new THREE.Quaternion();
  // kC: 1 = puño alrededor del mango, 0 = relajada, −1 = plana
  function cerrar(l, k, qM, qH, r, kC, luego) { // luego: quien llama pone al día los huesos después
    r = r || radio0;
    ultimo[k] = r;
    const b = base[l], pl = kC < 0 ? plana(l) : null, pasos = pl ? null : resolver(l, r);
    for (const d of DEDOS) {
      if (pl) {
        _p.copy(qH);
        for (let j = 0; j < 3; j++) { _w.copy(qM).multiply(_a.identity().slerp(pl[d][j], -kC)).multiply(b.od[d][j]); cad[l][d][j].quaternion.copy(_p.clone().invert().multiply(_w)); _p.copy(_w); }
        continue;
      }
      const lista = pasos[d], c = cad[l][d];
      const acum = new THREE.Quaternion(); // rotación acumulada en el marco de la mano
      let i0 = 0;
      if (d !== 'Thumb') { acum.setFromAxisAngle(lista[0].eje, lista[0].ang * kC); i0 = 1; }
      _p.copy(qH);
      for (let j = 0; j < 3; j++) {
        if (lista.Q) acum.identity().slerp(lista.Q[j], kC);
        else { const s = lista[i0 + j]; acum.premultiply(_a.setFromAxisAngle(s.eje, s.ang * kC)); }
        _w.copy(qM).multiply(acum).multiply(b.od[d][j]);
        c[j].quaternion.copy(_p.clone().invert().multiply(_w));
        _p.copy(_w);
      }
    }
    if (!luego) cad[l].Thumb[0].parent.updateMatrixWorld(true);
  }
  return { G: { L: centro("L"), R: centro("R") }, centro, cerrar, apoyo, ultimo, cad, base, resolver };
}
