// LODE · la barra no atraviesa el cuerpo: mide la malla del avatar ya posada (piel real, no medidas del rig) y aparta la barra
// lo justo para que su superficie quede tocando la piel. Sirve para cualquier avatar: no hay distancias fijas de uno concreto.
//  · modo 'fuera': solo se aparta si se hunde (barra en las manos: remo al mentón, peso muerto…)
//  · modo 'apoyo': además se acerca si flota (barra apoyada en la cadera: hip thrust)
import * as THREE from 'three';

const HUESOS = /(Hips|Spine\d?|UpLeg(SinGiro|Giro\d)?)$/; // tronco, pelvis y muslos (los brazos agarran la barra y no cuentan)

export function crearApoyo(malla) {
  const g = malla.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, huesos = malla.skeleton.bones;
  const ok = huesos.map((b) => HUESOS.test(b.name)), muslo = huesos.map((b) => /UpLeg(SinGiro|Giro\d)?$/.test(b.name));
  const idx = [];
  for (let i = 0; i < si.count; i++) {
    let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > w) { w = x; b = si.getComponent(i, k); } }
    if (ok[b]) idx.push([i, muslo[b]]);
  }
  const paso = Math.max(1, Math.round(idx.length / 2600)); // ~2600 puntos: sobra para 1 cm y cuesta < 1 ms
  const sel = idx.filter((_, j) => j % paso === 0).map((x) => x[0]), esMuslo = idx.filter((_, j) => j % paso === 0).map((x) => x[1]);
  let conMuslo = true;
  const pts = new Float32Array(sel.length * 3), v = new THREE.Vector3();
  // posa los puntos (skinning en CPU) una vez por llamada
  function posar() {
    malla.updateMatrixWorld(true);
    malla.skeleton.update(); // las matrices de los huesos solo se actualizan al renderizar: sin esto se medía la pose del cuadro anterior
    for (let j = 0; j < sel.length; j++) { malla.getVertexPosition(sel[j], v).applyMatrix4(malla.matrixWorld); pts[3 * j] = v.x; pts[3 * j + 1] = v.y; pts[3 * j + 2] = v.z; }
  }
  // distancia mínima de la piel al eje de la barra (recta por c con dirección e, solo en el tramo |t| < medio)
  const w = new THREE.Vector3();
  function minDist(c, e, medio, mejor) {
    let m = 9;
    for (let j = 0; j < sel.length; j++) {
      if (!conMuslo && esMuslo[j]) continue;
      w.set(pts[3 * j] - c.x, pts[3 * j + 1] - c.y, pts[3 * j + 2] - c.z);
      const t = w.dot(e); if (Math.abs(t) > medio) continue;
      w.addScaledVector(e, -t); const d = w.length();
      if (d < m) { m = d; if (mejor) mejor.copy(w); }
    }
    return m;
  }
  // barra apoyada (hip thrust): cae en vertical sobre la piel y rueda hacia el pliegue más hondo cerca de donde la pone la spec
  // (la cadera flexionada forma una V entre el abdomen y los muslos). En el corte (h, y) perpendicular a la barra, la altura de
  // reposo sobre cada punto de piel es y + √(R² − Δh²); se toma la mínima de h(z) + k·(z − z0)² (k evita que ruede fuera
  // cuando la cadera, arriba, es una cúpula). Devuelve el desplazamiento desde c. «libre» = cuánto puede rodar (m).
  const corteH = [], corteY = [];
  function valle(c, e, r, libre = 0.08, holgura = 0.002, medio = 0.24) {
    posar(); conMuslo = true;
    const eu = e.clone().normalize(), up = new THREE.Vector3(0, 1, 0), hd = eu.clone().cross(up);
    if (hd.lengthSq() < 1e-6) return null;
    hd.normalize(); const upP = hd.clone().cross(eu).normalize(); // vertical dentro del corte
    const R = r + holgura;
    corteH.length = 0; corteY.length = 0;
    for (let j = 0; j < sel.length; j++) {
      w.set(pts[3 * j] - c.x, pts[3 * j + 1] - c.y, pts[3 * j + 2] - c.z);
      if (Math.abs(w.dot(eu)) > medio) continue;
      const hh = w.dot(hd); if (Math.abs(hh) > libre + R) continue;
      corteH.push(hh); corteY.push(w.dot(upP));
    }
    if (!corteH.length) return null;
    const altura = (z) => { let m = -9; for (let j = 0; j < corteH.length; j++) { const dz = z - corteH[j]; if (dz > R || dz < -R) continue; const y = corteY[j] + Math.sqrt(R * R - dz * dz); if (y > m) m = y; } return m; };
    // mínimo suave (media ponderada cerca del mínimo): en un pliegue ancho el mínimo exacto saltaría de un lado a otro
    const K = 6, zs = [], vs = []; let vmin = 9;
    for (let z = -libre; z <= libre + 1e-6; z += 0.004) { const y = altura(z); if (y < -8) continue; const v = y + K * z * z; zs.push(z); vs.push(v); if (v < vmin) vmin = v; }
    if (!zs.length) return null;
    let sw2 = 0, sz = 0; for (let j = 0; j < zs.length; j++) { const wj = Math.exp(-(vs[j] - vmin) / 0.005); sw2 += wj; sz += wj * zs[j]; }
    const zb = sz / sw2, yb = altura(zb);
    if (yb < -8) return null;
    return hd.multiplyScalar(zb).addScaledVector(upP, yb);
  }
  empujeF.valle = valle;
  // desplazamiento de la barra (centro c, eje e, radio r) a lo largo de «dir» (hacia fuera del cuerpo) para que su superficie
  // quede a «holgura» de la piel. En 'fuera' solo cuenta el tronco (la barra que baja rozando los muslos es técnica correcta)
  function empujeF(c, e, r, dir, modo = 'fuera', holgura = 0.002, medio = 0.24, max = 0.08) {
    posar();
    conMuslo = modo !== 'fuera'; // 'lado' (mancuernas colgando): también los muslos
    const eu = e.clone().normalize(), n = dir.clone().addScaledVector(eu, -dir.dot(eu));
    if (n.lengthSq() < 1e-8) return null;
    n.normalize();
    const R = r + holgura, d0 = minDist(c, eu, medio);
    if (d0 > 8) return null;
    if (modo !== 'apoyo' && d0 >= R) return null;
    // bisección sobre s (m) a lo largo de n: f(s) = distancia mínima − R
    let lo = modo === 'apoyo' ? -max : 0, hi = max;
    const c2 = new THREE.Vector3(), f = (s) => minDist(c2.copy(c).addScaledVector(n, s), eu, medio) - R;
    if (f(hi) < 0) return modo === 'apoyo' ? n.multiplyScalar(hi) : null; // muy hundida: no se arregla apartándola
    if (f(lo) > 0) return n.multiplyScalar(lo);
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (f(mid) < 0) lo = mid; else hi = mid; }
    // mancuernas: un roce casi tangente (pocos mm dentro) pedía apartarla varios cm en un solo tramo de la fase (salto de la
    // mano); v248: en vez de anularlo (un tramo con empuje y el siguiente sin él hacía saltar el codo), se acota de forma
    // continua a 4× lo que de verdad entra: con un roce mínimo el empuje es mínimo
    if (modo === 'lado') return n.multiplyScalar(Math.min(hi, Math.max(0.01, 4 * (R - d0)) * Math.min(1, (R - d0) / 0.0025)));
    return n.multiplyScalar(hi);
  }
  return empujeF;
}
