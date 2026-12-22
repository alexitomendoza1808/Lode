// LODE · el paso humano de la caminata (v261).
// Las curvas DAT son el ciclo medio de marcha de personas reales: sujetos 07, 16 y 35 de la base de captura de movimiento de la
// Universidad Carnegie Mellon (mocap.cs.cmu.edu, uso libre), promediadas y simetrizadas; 24 muestras de un ciclo que empieza justo antes
// de que el talón izquierdo toque el suelo. El lado derecho es el espejo medio ciclo después. Los pies no salen de la captura: cada pisada se
// planta en el suelo (por eso no patinan) y las curvas dan cómo rueda, cuánto sube y cómo avanza el pie en el aire.
import * as THREE from 'three';

const DAT = {
  // pelvis: altura y vaivén lateral (largos de pierna), giro e inclinación (grados)
  pelY: [-0.0112, -0.0176, -0.0182, -0.0116, -0.0005, 0.0096, 0.0147, 0.0146, 0.0117, 0.008, 0.0035, -0.003, -0.0112, -0.0176, -0.0182, -0.0116, -0.0005, 0.0096, 0.0147, 0.0146, 0.0117, 0.008, 0.0035, -0.003],
  pelX: [-0.0296, -0.0217, -0.0107, 0.0018, 0.0134, 0.0222, 0.0278, 0.0309, 0.0326, 0.0338, 0.0345, 0.0336, 0.0296, 0.0217, 0.0107, -0.0018, -0.0134, -0.0222, -0.0278, -0.0309, -0.0326, -0.0338, -0.0345, -0.0336],
  pelYaw: [-3.81, -3.76, -3.63, -3.51, -3.35, -2.98, -2.23, -1.06, 0.37, 1.8, 2.92, 3.59, 3.81, 3.76, 3.63, 3.51, 3.35, 2.98, 2.23, 1.06, -0.37, -1.8, -2.92, -3.59],
  pelRol: [1.916, 2.9046, 3.6952, 4.234, 4.4842, 4.4289, 4.0717, 3.4371, 2.5682, 1.5243, 0.3766, -0.7969, -1.916, -2.9046, -3.6952, -4.234, -4.4842, -4.4289, -4.0717, -3.4371, -2.5682, -1.5243, -0.3766, 0.7969],
  // pecho: giro, inclinación lateral y vaivén adelante
  pecYaw: [3.14, 3.73, 4.23, 4.32, 3.77, 2.59, 1.07, -0.41, -1.51, -2.14, -2.45, -2.71, -3.14, -3.73, -4.23, -4.32, -3.77, -2.59, -1.07, 0.41, 1.51, 2.14, 2.45, 2.71],
  pecRol: [-1.13, -1.36, -1.58, -1.68, -1.58, -1.24, -0.72, -0.16, 0.31, 0.63, 0.82, 0.96, 1.13, 1.36, 1.58, 1.68, 1.58, 1.24, 0.72, 0.16, -0.31, -0.63, -0.82, -0.96],
  troPit: [0.82, 0.48, 0.02, -0.38, -0.63, -0.71, -0.66, -0.49, -0.19, 0.22, 0.64, 0.88, 0.82, 0.48, 0.02, -0.38, -0.63, -0.71, -0.66, -0.49, -0.19, 0.22, 0.64, 0.88],
  // brazo izquierdo: hombro adelante/atrás, separación, codo y antebrazo hacia dentro o hacia fuera
  braTh: [-13.4, -13.6, -13.3, -12.5, -11.3, -9.5, -7.3, -4.6, -1.8, 1.1, 3.9, 6.2, 7.5, 7.7, 6.7, 5, 3.2, 1.6, -0.1, -2.3, -4.9, -7.9, -10.6, -12.4],
  braAb: [0.4, -0.2, -0.7, -0.8, -0.5, 0.4, 1.7, 3.4, 5.2, 6.9, 8.2, 9, 9.3, 9.1, 8.4, 7.6, 6.6, 5.6, 4.7, 3.8, 3.1, 2.4, 1.7, 1.1],
  codo: [20.4, 17.2, 15.1, 14.6, 15.3, 17, 19.3, 22.2, 25.5, 28.8, 31.6, 33.7, 35.2, 36.2, 36.8, 36.5, 35.1, 32.9, 30.6, 29, 28.1, 27.5, 26.3, 23.8],
  antAb: [7, 7.3, 7.5, 7.9, 8.2, 8.4, 8.4, 7.8, 6.9, 5.7, 4.5, 3.5, 2.8, 2.6, 2.7, 3, 3.4, 3.8, 4.2, 4.8, 5.3, 5.9, 6.3, 6.7],
  // pie izquierdo (ángulos de los laboratorios de marcha, contacto del talón en 0): cabeceo (− punta arriba, + talón arriba), dedos, altura de la bola del pie
  pit: [-22, -11, -3, -0.5, 0, 0, 0, 0.5, 2, 4.5, 8.5, 15, 25, 37, 50.5, 62, 66, 60, 47.5, 31, 14, 0, -12, -20],
  dedos: [-22, -11, -3, -0.5, 0, 0, 0, 0, 0, 0.4, 1, 2.2, 5, 13, 36, 60, 66, 60, 47.5, 31, 14, 0, -12, -20],
  alto: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.012, 0.034, 0.07, 0.098, 0.1, 0.083, 0.056, 0.033, 0.015, 0.004]
};
const V = (x, y, z) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180, G = 9.81, DESP = 0.62; // DESP: fase en la que el pie se despega
const lerp = (a, b, t) => a + (b - a) * t, c01 = (x) => Math.min(1, Math.max(0, x)), sua = (x) => { x = c01(x); return x * x * (3 - 2 * x); };
const dAng = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
const LAD = [['L', 1], ['R', -1]], otro = (k) => (k === 'L' ? 'R' : 'L'), lado = (k) => (k === 'L' ? 1 : -1);
const cub = (p, q, r, s, x) => q + 0.5 * x * (r - p + x * (2 * p - 5 * q + 4 * r - s + x * (3 * (q - r) + s - p)));
// valor de una curva en la fase f (1 = un ciclo entero)
const cur = (k, f) => { const a = DAT[k], n = a.length, x = (f - Math.floor(f)) * n, i = Math.floor(x); return cub(a[(i + n - 1) % n], a[i], a[(i + 1) % n], a[(i + 2) % n], x - i); };
// avance del pie en el aire (0 → 1): sale del reposo, va más rápido pasada la mitad y frena justo antes de apoyar el talón
const VUELO = [0, 0.022, 0.085, 0.185, 0.31, 0.448, 0.592, 0.735, 0.862, 0.958, 1], vuelo = (x) => { x = c01(x) * 10; const i = Math.min(9, Math.floor(x)), v = (j) => (j < 0 ? VUELO[1] : j > 10 ? VUELO[9] : VUELO[j]); return cub(v(i - 1), v(i), v(i + 1), v(i + 2), x - i); };
// hombre y mujer: la misma marcha con el acento de cada uno
const ESTILO = {
  h: { sep: 0.062, pelYaw: 1, pelRol: 0.68, pelX: 0.8, pec: 1.35, bra: 1.3, ab: 8, punta: 6.5, vel: 1.36 },
  m: { sep: 0.044, pelYaw: 1.35, pelRol: 1.05, pelX: 1, pec: 1.1, bra: 1.15, ab: 9, punta: 4.5, vel: 1.28 }
};

/* ---------- el cuerpo sobre el camino: un cuerpo que acelera, frena y gira como una persona ----------
   q: camino [[x, z]…]; ini: { p: [x, z], v: [vx, vz], yaw, w }; atras = película al revés (para frenar y encarar la llegada) */
function recorrer(q, ini, vm, atras) {
  const L = [0]; for (let i = 1; i < q.length; i++) L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const largo = L[L.length - 1], dt = 1 / 120, R = [], en = (x) => { if (x <= 0) return q[0]; if (x >= largo) return q[q.length - 1]; let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= x) a = m; else b = m; } const k = (x - L[a]) / (L[a + 1] - L[a] || 1); return [lerp(q[a][0], q[a + 1][0], k), lerp(q[a][1], q[a + 1][1], k)]; };
  // en las curvas cerradas se va más despacio, y se frena antes de llegar a ellas
  const nl = Math.ceil(largo / 0.05), VL = new Float64Array(nl + 1); for (let i = 0; i <= nl; i++) { const c = i * largo / nl, p0 = en(Math.max(0, c - 0.18)), p1 = en(c), p2 = en(Math.min(largo, c + 0.18)), g = Math.abs(dAng(Math.atan2(p1[0] - p0[0], p1[1] - p0[1]), Math.atan2(p2[0] - p1[0], p2[1] - p1[1]))); VL[i] = c < 0.1 || c > largo - 0.1 ? vm : Math.min(vm, Math.max(0.5, Math.sqrt(1.9 * 0.18 / Math.max(1e-3, g)))); }
  for (let i = nl - 1; i >= 0; i--) VL[i] = Math.min(VL[i], Math.sqrt(VL[i + 1] ** 2 + 2 * 1.7 * largo / nl)); const lim = (c) => VL[Math.max(0, Math.min(nl, Math.round(c / largo * nl)))];
  let [x, z] = ini.p, [vx, vz] = ini.v || [0, 0], y = ini.yaw, w = ini.w || 0, s = 0, quieto = Math.hypot(vx, vz) < 0.2, meta = null, arr = 0;
  for (let i = 0; i < 1400; i++) {
    const v = Math.hypot(vx, vz), t = i * dt;
    { let m = 9, c = s; for (let k = 0; k <= 0.5; k += 0.01) { if (s + k > largo) break; const a = en(s + k), e = Math.hypot(a[0] - x, a[1] - z) + k * 0.02; if (e < m) { m = e; c = s + k; } } s = Math.min(c, s + 0.03); }
    R.push({ t, x, z, y, v, s, vx, vz, w });
    if (s >= largo - 0.02) break;
    const o = en(s + 0.16 + 0.16 * v), dx = o[0] - x, dz = o[1] - z, d = Math.hypot(dx, dz) || 1, r = Math.atan2(dx, dz) + (atras ? Math.PI : 0);
    // hacia dónde girar: por el lado corto; en una media vuelta, por el lado del que sale el camino (y ya no se cambia)
    if (meta === null) { let g = dAng(y, r); if (Math.abs(g) > 2.5) { const c = en(s + 0.9), l = (c[0] - x) * Math.cos(y) - (c[1] - z) * Math.sin(y); const sg = Math.abs(l) > 0.06 ? Math.sign(l) * (atras ? -1 : 1) : Math.abs(w) > 0.3 ? Math.sign(w) : ini.lado || Math.sign(g); if (sg * g < 0) g += sg * 2 * Math.PI; } meta = y + g; } else meta += dAng(meta, r);
    const g = meta - y; let aw = 34 * g - 11.5 * w; aw = Math.max(-17, Math.min(17, aw)); w = Math.max(-3.5, Math.min(3.5, w + aw * dt)); y += w * dt;
    // no se echa a andar hasta estar casi de frente; en marcha frena si tiene que darse la vuelta
    const al = sua((1.75 - Math.abs(g)) / 1.2), vd = lim(s) * al; if (quieto) arr = Math.min(1, arr + dt / 0.28); else arr = 1;
    let ax = (vd * dx / d - vx) * 7, az = (vd * dz / d - vz) * 7; const ux = v > 0.15 ? vx / v : dx / d, uz = v > 0.15 ? vz / v : dz / d, am = (atras ? 2.1 : 2.3) * sua(arr), al0 = ax * ux + az * uz, la0 = ax * uz - az * ux, a = Math.max(-am, Math.min(am, al0)), b = Math.max(-4.5, Math.min(4.5, la0)); ax = a * ux + b * uz; az = a * uz - b * ux; vx += ax * dt; vz += az * dt; x += vx * dt; z += vz * dt;
  }
  R.largo = largo; return R;
}
const muestra = (R, t) => { const x = Math.max(0, Math.min(R.length - 1, t * 120)), i = Math.min(R.length - 2, Math.floor(x)), k = x - i, a = R[Math.max(0, i)], b = R[Math.min(R.length - 1, i + 1)]; return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), y: lerp(a.y, b.y, k) }; };

/* ---------- andar: del estado de salida a los pies de llegada por el camino «q» ----------
   o: { yaw0, yaw1, f0: {L, R}, f1: {L, R}, suelo(x, z), sigue } · sigue: estado de una caminata interrumpida (estado()) */
export function andar(C, q, o) {
  const { M, yPie, postura, brazoLibre, pieSuelo } = C, LP = M.muslo + M.tibia, est = ESTILO[M.mujer ? 'm' : 'h'], { f1, suelo, sigue } = o, vm = Math.min(1.5, o.vm || est.vel);
  const ini = sigue ? { p: [sigue.x, sigue.z], v: [sigue.vx, sigue.vz], yaw: sigue.yaw, w: sigue.w, lado: sigue.aire === 'R' ? -1 : 1 } : { p: q[0], yaw: o.yaw0, lado: 1 };
  const F = recorrer(q, ini, vm), B = recorrer(q.slice().reverse(), { p: q[q.length - 1], yaw: o.yaw1 }, vm, true), largo = F.largo;
  // las dos películas (la de salir y la de llegar, al revés) se unen donde van a la misma velocidad
  let u = null, mj = 1e9; { let j = B.length - 1; for (let i = 0; i < F.length; i++) { const a = F[i]; while (j > 0 && largo - B[j].s < a.s) j--; const b = B[j], c = Math.abs(a.v - b.v) + Math.abs(dAng(a.y, b.y)) * 0.6 + Math.hypot(a.x - b.x, a.z - b.z) * 2 + Math.abs(a.s - largo * 0.5) * 0.02 + (Math.abs(largo - b.s - a.s) > 0.05 ? 1 : 0); if (c < mj) { mj = c; u = [i / 120, j / 120]; } } }
  const Tw = u[0] + u[1], n0 = Math.max(4, Math.ceil(Tw * 60)), dt = Tw / n0, X = new Float64Array(n0 + 1), Zc = new Float64Array(n0 + 1), Yw = new Float64Array(n0 + 1);
  { let vuelta = null; const an = Math.min(0.5, Tw * 0.35); for (let i = 0; i <= n0; i++) { const t = i * dt, k = sua((t - u[0]) / an + 0.5), a = muestra(F, Math.min(t, u[0] + an / 2)), b = muestra(B, Math.min(Tw - t, u[1] + an / 2)); if (vuelta === null && k > 0) vuelta = Math.round((a.y - b.y) / (2 * Math.PI)) * 2 * Math.PI; const by = b.y + (vuelta || 0); X[i] = lerp(a.x, b.x, k); Zc[i] = lerp(a.z, b.z, k); Yw[i] = lerp(a.y, by, k); }
    for (const A of [X, Zc, Yw]) for (let v = 0; v < 5; v++) { const c = A.slice(); for (let i = 1; i < n0; i++) A[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4; } }
  const de = (A, t) => { const x = c01(t / Tw) * n0, i = Math.min(n0 - 1, Math.floor(x)); return cub(A[Math.max(0, i - 1)], A[i], A[i + 1], A[Math.min(n0, i + 2)], x - i); };
  const cu = (t) => [de(X, t), de(Zc, t)], rumbo = (t) => de(Yw, t), velo = (t) => { const a = cu(Math.max(0, t - 0.03)), b = cu(Math.min(Tw, t + 0.03)), h = Math.min(Tw, t + 0.03) - Math.max(0, t - 0.03) || 1; return [(b[0] - a[0]) / h, (b[1] - a[1]) / h]; };
  const Ve = new Float64Array(n0 + 1), Vx = new Float64Array(n0 + 1), Vz = new Float64Array(n0 + 1); for (let i = 0; i <= n0; i++) { const [a, b] = velo(i * dt); Vx[i] = a; Vz[i] = b; Ve[i] = Math.hypot(a, b); }
  const vel = (t) => (t <= 0 && !sigue || t >= Tw ? 0 : de(Ve, t));

  /* pisadas alternas, a la cadencia natural de estas piernas a esta velocidad; las dos últimas caen en los pies de llegada */
  const Tn = 0.5 * 3.8 * Math.sqrt(LP / G) * Math.pow(0.45 / Math.max(0.3, vm / Math.sqrt(G * LP)), 0.4) * (o.prisa || 1);
  const g0 = dAng(rumbo(0), rumbo(Math.min(Tw, 0.7))), av = (f) => { const y = rumbo(Math.min(Tw, 0.4)); return f.x * Math.sin(y) + f.z * Math.cos(y); };
  const f0 = sigue ? sigue.pies : o.f0, dl = av(f0.L) - av(f0.R), aire = sigue && sigue.aire;
  let k0 = aire || (Math.abs(g0) > 0.35 && !sigue ? (g0 > 0 ? 'L' : 'R') : Math.abs(dl) > 0.07 ? (dl < 0 ? 'L' : 'R') : 'R');
  const xA = aire ? Math.min(0.88, sigue.xAire) : 0, t0 = aire ? Math.max(0.2, (1 - xA) * Tn * 0.76) : Math.min(0.46, Tw * 0.3), tF = Tw - 0.05, P = [];
  let n = Math.max(2, Math.round((tF - t0) / Tn) + 1), mejor = 9;
  for (const m of [n - 1, n, n + 1]) if (m >= 2) { const e = Math.abs((tF - t0) / (m - 1) / Tn - 1); if (e < mejor) { mejor = e; n = m; } }
  // la última pisada cae del lado que toca: se elige el número de pasos que deja el pie más atrasado para el final
  const Tp = (tF - t0) / (n - 1), Tc = 2 * Tp, ds = Tp * 2 * (DESP - 0.5);
  const vuelo1 = (a, p) => { let h = 9, co = 0; const dx = p.x - a.x, dz = p.z - a.z, D = Math.hypot(dx, dz) || 1, nx = dz / D, nz = -dx / D, sy = Math.sin(p.yaw || 0) * 0.08, cy = Math.cos(p.yaw || 0) * 0.08; for (const c of D > 0.12 ? [0, 0.07, -0.07, 0.14, -0.14, 0.2, -0.2] : [0]) { let m = 0; for (let x = 0.1; x < 0.95; x += 0.08) { const b = c * Math.sin(Math.PI * x); m = Math.max(m, suelo(lerp(a.x, p.x, x) + nx * b + sy, lerp(a.z, p.z, x) + nz * b + cy)); } if (m < h - 0.03) { h = m; co = c; } if (h < 0.03) break; } return [h, { x: nx * co, z: nz * co }]; }; // lo más alto que hay en el recorrido de un pie por el aire (y el rodeo que lo evita)
  for (let i = 0; i < n; i++) {
    const k = i % 2 ? otro(k0) : k0, t = t0 + i * Tp, sube = i === 0 ? (aire ? -t0 * xA / (1 - xA) : t0 * 0.22) : t0 + (i - 1) * Tp + ds, tm = Math.min(Tw, t + 0.245 * Tc), prev = P.length > 1 ? P[P.length - 2] : null, de0 = prev ? prev.p : f0[k], apo = P.length ? P[P.length - 1].p : f0[otro(k)]; let p;
    if (i >= n - 2) p = Object.assign({}, f1[k]); else {
      const c = cu(tm), y = rumbo(tm), sg = lado(k), fx = Math.sin(y), fz = Math.cos(y), lx = Math.cos(y), lz = -Math.sin(y), sep = est.sep + 0.03 * (1 - c01(vel(tm) / 0.9)); p = { x: c[0] + lx * sg * sep - fx * 0.03, z: c[1] + lz * sg * sep - fz * 0.03, yaw: y + sg * est.punta * RAD };
      // un pie nunca se cruza por delante del que está apoyado
      { const l = ((p.x - apo.x) * lx + (p.z - apo.z) * lz) * sg, f = (p.x - apo.x) * fx + (p.z - apo.z) * fz, mn = Math.abs(f) < 0.27 ? 0.155 : 0.07; if (l < mn) { p.x += lx * sg * (mn - l); p.z += lz * sg * (mn - l); } }
      // no pisa discos ni patas ni pasa el pie por encima de la máquina: si la pisada natural lo haría, busca cerca otra que no
      const ocup = (x, z) => Math.max(suelo(x + fx * 0.12, z + fz * 0.12), suelo(x, z), suelo(x - fx * 0.03, z - fz * 0.03)), fin = i >= n - 4 ? f1[k] : null, mira = (x, z) => { // lo que cuesta pisar ahí
        const oc = ocup(x, z), l = ((x - apo.x) * lx + (z - apo.z) * lz) * sg, f = (x - apo.x) * fx + (z - apo.z) * fz, mn = Math.abs(f) < 0.27 ? 0.14 : 0.05, h = vuelo1(de0, { x, z, yaw: p.yaw })[0], h2 = fin ? vuelo1({ x, z }, fin)[0] : 0;
        return (oc > 0.03 ? 2 + oc * 3 : 0) + (l < mn ? (mn - l) * 5 : 0) + (h > 0.03 ? 0.15 + h * 2.6 : 0) + (h2 > 0.03 ? 0.1 + h2 * 2 : 0) + Math.max(0, Math.hypot(x - de0.x, z - de0.z) - 1.85 * LP) * 4; };
      let b = mira(p.x, p.z); if (b > 0.05) { let m = p; for (let df = -0.4; df < 0.41; df += 0.08) for (let d2 = -0.24; d2 < 0.33; d2 += 0.06) { const x = p.x + fx * df + lx * sg * d2, z = p.z + fz * df + lz * sg * d2, c0 = Math.abs(df) + Math.abs(d2) * 1.3; if (c0 >= b) continue; const c2 = c0 + mira(x, z); if (c2 < b - 1e-6) { b = c2; m = { x, z, yaw: p.yaw }; } } p = m; }
    }
    // si en línea recta el pie pasaría por encima de algo (la pata del banco, un disco), lo rodea por fuera; si no se puede, lo sube
    const [h, co] = vuelo1(de0, p);
    P.push({ k, t, sube, p, de: de0, co, h: Math.min(0.45, h > 0.03 ? h + 0.05 : 0), d: Math.hypot(p.x - de0.x, p.z - de0.z) });
  }
  const zan = 1.62 * LP; // zancada natural: con pasos más cortos el pie rueda y sube menos
  const pieEn = (k, t) => { // estado del pie en el suelo o en el aire
    let u = null, sig = null; for (const x of P) if (x.k === k) { if (x.sube <= t) u = x; else { sig = x; break; } }
    const r = (x) => c01(x.d / zan * 1.12);
    if (u && t < u.t) {
      const x = c01((t - u.sube) / (u.t - u.sube)), f = DESP + (1 - DESP) * x, k1 = r(u), e = lerp(sua(x), vuelo(x), k1), pit = cur('pit', Math.min(f, 0.9999)), ini0 = u === P[0] && !aire ? sua(x / 0.45) : 1;
      const cv = Math.sin(Math.PI * x); return { x: lerp(u.de.x, u.p.x, e) + u.co.x * cv, z: lerp(u.de.z, u.p.z, e) + u.co.z * cv, yaw: u.de.yaw + dAng(u.de.yaw, u.p.yaw) * sua(x), pitch: pit * (pit > 0 ? 0.3 + 0.7 * k1 : k1 * k1) * ini0, h: Math.max(cur('alto', Math.min(f, 0.9999)) * LP * (0.25 + 0.75 * k1) * ini0, 0.03 * Math.sin(Math.PI * x)) + u.h * Math.pow(Math.sin(Math.PI * Math.pow(x, 0.85)), 1.1), dedos: pit > 1 ? c01(cur('dedos', Math.min(f, 0.9999)) / pit) : 1, aire: x };
    }
    const b = u ? u.p : f0[k]; let pi = 0, h = 0, dd = 0; if (u && t < u.t + 0.25 * Tc) { const f = (t - u.t) / Tc, a = cur('pit', f); pi = Math.min(0, a) * r(u) * r(u) * (1 - sua(f / 0.24)); dd = 1; }
    else if (!u && sigue && sigue.pies[k].pitch < 0) { pi = sigue.pies[k].pitch * (1 - sua(t / 0.12)); dd = 1; }
    if (sig) { const f = DESP - (sig.sube - t) / Tc; if (f > 0.36) { const k1 = (0.3 + 0.7 * r(sig)) * (sig === P[0] || sig === P[1] ? sua((f - 0.4) / 0.2) : 1); pi = Math.max(0, cur('pit', f)) * k1; h = Math.max(0, cur('alto', f)) * LP * (0.25 + 0.75 * r(sig)) * (f > 0.55 ? 1 : 0); dd = pi > 1 ? c01(cur('dedos', f) / Math.max(1, cur('pit', f))) : 0; if (sig === P[0]) h = pi = 0; } }
    if (!u && sigue && sigue.pies[k].pitch > 0) pi = Math.max(pi, sigue.pies[k].pitch * (1 - sua(t / 0.25)));
    return { x: b.x, z: b.z, yaw: b.yaw, pitch: pi, h, dedos: dd, aire: 0 };
  };
  // un pie que venía por el aire al interrumpir sigue su vuelo desde donde estaba
  const salto = {}, TS = Math.min(0.3, t0 * 0.95); if (sigue) for (const [k] of LAD) { const a = sigue.pies[k], b = pieEn(k, 0), b2 = pieEn(k, 0.01); salto[k] = { x: a.x - b.x, z: a.z - b.z, vx: (a.vx || 0) - (b2.x - b.x) * 100, vz: (a.vz || 0) - (b2.z - b.z) * 100, yaw: dAng(b.yaw, a.yaw), pitch: a.pitch - b.pitch, h: a.h - b.h, dedos: a.dedos - b.dedos }; }
  const pie = (k, t) => { const e = pieEn(k, t), s = salto[k]; if (s && t < TS) { const w = 1 - sua(t / TS), q = t * (1 - t / TS) ** 2; if (k === aire) { e.x += s.x * w + s.vx * q; e.z += s.z * w + s.vz * q; e.yaw += s.yaw * w; } e.pitch += s.pitch * w; e.h = Math.max(0, e.h + s.h * w); e.dedos = c01(e.dedos + s.dedos * w); } return e; };
  const LQ = LP * 0.9965, fas0 = k0 === 'L' ? 0 : 0.5, fase = (t) => (t - t0) / Tc + fas0, W = (t) => Math.pow(c01(vel(t) / (0.92 * Math.max(1.1, vm))), 0.8), Yaux = new THREE.Vector3(0, 1, 0);
  return { largo, Tw, vm, pasos: P, cu, rumbo, vel,
    // todo lo necesario para que otra caminata siga desde el instante t sin tirones
    estado(t) { t = Math.max(0, Math.min(Tw, t)); const [x, z] = cu(t), con = (k) => { const h = t > 0.01 ? 0.01 : -0.01, p = pie(k, t), o2 = pie(k, t - h); p.vx = (p.x - o2.x) / h; p.vz = (p.z - o2.z) / h; return p; }, pL = con('L'), pR = con('R'), a = pL.aire > 0 && pL.aire < 0.9 ? 'L' : pR.aire > 0 && pR.aire < 0.9 ? 'R' : null, w = (rumbo(Math.min(Tw, t + 0.03)) - rumbo(Math.max(0, t - 0.03))) / 0.06; return { x, z, vx: de(Vx, t), vz: de(Vz, t), v: vel(t), yaw: rumbo(t), w, aire: a, xAire: a ? (a === 'L' ? pL : pR).aire : 0, pies: { L: pL, R: pR } }; },
    E(t) {
      const w = W(t), f = fase(t) + 0.04, c = cu(t), y = rumbo(t), lx = Math.cos(y), lz = -Math.sin(y), pies = { L: pieSuelo(pie('L', t)), R: pieSuelo(pie('R', t)) }, v1 = vel(t + 0.06), v2 = vel(t - 0.06), ac = Math.max(-2.6, Math.min(2.6, (v1 - v2) / 0.12)), gi = Math.max(-3.5, Math.min(3.5, (rumbo(t + 0.05) - rumbo(t - 0.05)) / 0.1));
      const sw = cur('pelX', f) * LP * est.pelX * w, pel = V(c[0] + lx * sw, yPie - 0.004 - 0.014 * w + cur('pelY', f) * LP * 0.95 * w, c[1] + lz * sw), yp = cur('pelYaw', f) * est.pelYaw * w, ro = cur('pelRol', f) * est.pelRol * w - gi * 0.5 * vel(t);
      const pit = 1.5 + 2.2 * w + ac * 1.7 + cur('troPit', f) * w, pe = cur('pecYaw', f) * est.pec * w + gi * 3.2, rp = cur('pecRol', f) * w - ro;
      // la pierna de apoyo siempre llega al suelo: la cadera baja lo justo (límite suave)
      { const qH = new THREE.Quaternion().setFromAxisAngle(Yaux, y + yp * RAD); let m = 9; for (const [k, sg] of LAD) { const h = V(sg * Math.abs(M.cadera.x), 0, M.cadera.z || 0).applyQuaternion(qH), alz = sg * Math.abs(M.cadera.x) * Math.sin(ro * RAD), tb = pies[k].tobillo, d = Math.hypot(pel.x + h.x - tb.x, pel.z + h.z - tb.z); m = Math.min(m, tb.y + Math.sqrt(Math.max(0.05, LQ * LQ - d * d)) - M.cadera.y - alz); } const x = pel.y - m + 0.018; if (x > 0) pel.y -= x < 0.036 ? x * x / 0.072 : x - 0.018; }
      const bra = {}; for (const [k, sg] of LAD) { const fk = k === 'L' ? f : f + 0.5, wb = w * est.bra; bra[k] = (A) => brazoLibre(A, k, sg, { yaw: y + yp * RAD * 0.3 + pe * RAD * 0.5, th: lerp(3, cur('braTh', fk) + 2, w) * 1 + (wb - w) * cur('braTh', fk), fl: lerp(15, cur('codo', fk), w), ab: est.ab + (M.abreBrazos || 0) + (cur('braAb', fk) - 4) * 0.45 * w, abA: lerp(2, cur('antAb', fk) - 4, w), cierre: 0.46 }); }
      return postura({ pelvis: pel, yaw: y + yp * RAD, pitch: pit, roll: ro, giro: pe - yp, rolPecho: rp, curva: 1.5, cabeza: -pit * 0.75, mira: rumbo(Math.min(Tw, t + 0.38)), pies, manos: bra });
    } };
}
