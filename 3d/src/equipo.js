// Equipo paramétrico: todo con geometría procedural; los discos van en InstancedMesh (una llamada de dibujo por tipo de pieza).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Medidas reales aproximadas (discos calibrados): diámetro y grosor en metros, color IWF
export const DISCO_KG = { 25: [0.45, 0.027, 0xd62828], 20: [0.45, 0.023, 0x1f5fd6], 15: [0.40, 0.021, 0xe8b90c], 10: [0.325, 0.021, 0x1ea153],
  5: [0.228, 0.018, 0xe9e9e4], 2.5: [0.19, 0.016, 0x2b2b2b], 1.25: [0.16, 0.012, 0xa7adb5] };
export const DISCO_LB = { 45: [0.45, 0.03, 0x1f5fd6], 35: [0.40, 0.027, 0xe8b90c], 25: [0.33, 0.024, 0x1ea153], 10: [0.26, 0.019, 0xe9e9e4],
  5: [0.22, 0.016, 0xd62828], 2.5: [0.16, 0.014, 0xa7adb5] };
// v209 · discos personalizados del usuario (p. ej. 30 lb, 7,5 kg, 0,5 kg): medidas interpoladas por peso entre los
// discos estándar; por encima del más pesado se mantiene el diámetro y crece el grosor; por debajo se encoge.
export function medidasDisco(k, unidad) {
  const T = unidad === 'lb' ? DISCO_LB : DISCO_KG;
  if (T[k]) return T[k];
  const ks = Object.keys(T).map(Number).sort((a, b) => a - b), min = ks[0], max = ks[ks.length - 1];
  if (k > max) { const [d, g, c] = T[max]; return [d, Math.min(0.08, g * k / max), c]; }
  if (k < min) { const [d, g] = T[min], f = Math.sqrt(k / min); return [Math.max(0.1, d * f), Math.max(0.008, g * f), 0xa7adb5]; }
  let i = 0; while (ks[i + 1] < k) i++;
  const A = T[ks[i]], B = T[ks[i + 1]], t = (k - ks[i]) / (ks[i + 1] - ks[i]);
  return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, (t < 0.5 ? A : B)[2]];
}

export function crearMateriales() {
  return {
    acero: new THREE.MeshStandardMaterial({ color: 0xd4d8de, metalness: 1, roughness: 0.26 }),
    aceroMate: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 1, roughness: 0.5 }),
    disco: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.15, roughness: 0.62 }),
    marco: new THREE.MeshStandardMaterial({ color: 0x1b1c20, metalness: 0.55, roughness: 0.45 }),
    tapiz: new THREE.MeshStandardMaterial({ color: 0x141416, metalness: 0, roughness: 0.7 }),
    placa: new THREE.MeshStandardMaterial({ color: 0x1a1b1e, metalness: 0.4, roughness: 0.48 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, metalness: 0.3, roughness: 0.6 }),
    pin: new THREE.MeshStandardMaterial({ color: 0xff6a2a, metalness: 0.4, roughness: 0.35, emissive: 0xff5a1a, emissiveIntensity: 1.4 })
  };
}

/* ---------- geometrías unitarias compartidas ---------- */
let G = null;
function geos() {
  if (G) return G;
  // disco: radio 1, grosor 1, eje a lo largo de X; cara con labio exterior y buje
  const prof = [[0.12, -0.5], [0.2, -0.5], [0.2, -0.38], [0.84, -0.28], [0.9, -0.5], [1, -0.5], [1, 0.5], [0.9, 0.5], [0.84, 0.28], [0.2, 0.38], [0.2, 0.5], [0.12, 0.5]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const disco = new THREE.LatheGeometry(prof, 48).rotateZ(-Math.PI / 2);
  const canto = new THREE.CylinderGeometry(1.004, 1.004, 0.62, 48, 1, true).rotateZ(-Math.PI / 2);
  const buje = new THREE.CylinderGeometry(0.2, 0.2, 1.04, 24, 1, true).rotateZ(-Math.PI / 2);
  const cil = new THREE.CylinderGeometry(1, 1, 1, 20).rotateZ(-Math.PI / 2); // cilindro unitario a lo largo de X
  const cilY = new THREE.CylinderGeometry(1, 1, 1, 12); // a lo largo de Y (cables, postes)
  G = { disco, canto, buje, cil, cilY };
  return G;
}
export function liberarGeos() { if (G) { Object.values(G).forEach((g) => g.dispose()); G = null; } }

const _o = new THREE.Object3D();
const suave = (dt, v) => 1 - Math.exp(-dt * v);

/* ---------- v210 · «estudio» (solo el creador mientras está en pruebas): los discos entran flotando por el aire, uno tras
   otro, se deslizan por la manga y se asientan como un imán; los que sobran salen flotando y se desvanecen. El collarín
   se retira antes y se vuelve a cerrar al final. Sin librerías: curvas de easing propias, todo dentro del bucle de render. */
export const ESTUDIO = { on: false };
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const iman = (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }; // llega, se pasa un poco y se asienta
const T_ENTRA = 0.82, T_SALE = 0.62, ESCALON = 0.14; // segundos
// material con opacidad por instancia (atributo aAlfa): permite el desvanecido sin un draw call por disco
function materialAlfa(base) {
  const m = base.clone();
  m.transparent = true; m.depthWrite = true;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAlfa;\nvarying float vAlfa;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlfa = aAlfa;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlfa;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vAlfa;');
  };
  m.customProgramCacheKey = () => 'lode-alfa-inst';
  return m;
}

/* ---------- cargador: discos sobre un manguito, a los dos lados de x = 0; entran y salen deslizando ---------- */
class Cargador {
  constructor(mats, cap, x0, fin) {
    const g = geos();
    this.x0 = x0; this.fin = fin; this.lista = []; this.estilo = 'negro'; this.mats = mats; this.reloj = 0; this.finAnim = 0; this.morph = false;
    this.cuerpo = new THREE.InstancedMesh(g.disco, mats.disco, cap);
    this.canto = new THREE.InstancedMesh(g.canto, mats.acero, cap);
    this.buje = new THREE.InstancedMesh(g.buje, mats.acero, cap);
    for (const m of [this.cuerpo, this.canto, this.buje]) { m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    this.cuerpo.setColorAt(0, new THREE.Color());
    this.cap = cap;
    this.grupo = new THREE.Group();
    this.grupo.add(this.cuerpo, this.canto, this.buje);
    this.color = new THREE.Color();
  }
  // discos: [{d, g, color}] de dentro hacia fuera (por lado)
  poner(discos, animar = true) {
    if (ESTUDIO.on) return this.ponerEstudio(discos, animar);
    const viejos = this.lista.filter((x) => !x.sale);
    const nuevos = [];
    let x = this.x0;
    discos.forEach((d, i) => {
      const xc = x + d.g / 2;
      x += d.g + 0.0015;
      for (const lado of [1, -1]) {
        const v = viejos.find((o) => !o.usado && o.lado === lado && o.i === i && o.d === d.d && o.g === d.g);
        if (v) { v.usado = true; v.xObj = xc; v.color = d.color; v.kg = d.kg; nuevos.push(v); }
        else nuevos.push({ i, lado, kg: d.kg, d: d.d, g: d.g, color: d.color, x: animar ? this.fin + 0.12 : xc, xObj: xc, e: animar ? 0.35 : 1, eObj: 1, usado: true });
      }
    });
    viejos.forEach((v) => { if (!v.usado) { v.sale = true; v.xObj = this.fin + 0.14; v.eObj = 0; nuevos.push(v); } v.usado = false; });
    nuevos.forEach((v) => { v.usado = false; });
    this.lista = nuevos.slice(0, this.cap);
    this.borde = x; // donde va el collarín
    this.actualizar(animar ? 0 : 1e3);
  }
  // ---- modo estudio ----
  activarAlfa() {
    if (this.alfa) return;
    const cap = this.cap;
    this.alfa = new THREE.InstancedBufferAttribute(new Float32Array(cap).fill(1), 1);
    this.alfa.setUsage(THREE.DynamicDrawUsage);
    for (const m of [this.cuerpo, this.canto, this.buje]) {
      m.geometry = m.geometry.clone(); m.geometry.setAttribute('aAlfa', this.alfa);
      m.material = materialAlfa(m.material);
      this.propios = (this.propios || []).concat([m.geometry, m.material]);
    }
  }
  ponerEstudio(discos, animar) {
    this.activarAlfa();
    const ahora = this.reloj;
    const viejos = this.lista.filter((x) => !x.sale);
    const nuevos = [], entran = [];
    let x = this.x0;
    discos.forEach((d, i) => {
      const xc = x + d.g / 2;
      x += d.g + 0.0015;
      for (const lado of [1, -1]) {
        // mancuerna (morph): se reutiliza el disco de esa posición aunque cambie de tamaño; barra: solo si es el mismo disco
        const v = viejos.find((o) => !o.usado && o.lado === lado && o.i === i && (this.morph || (o.d === d.d && o.g === d.g)));
        if (v) { v.usado = true; v.xObj = xc; v.dObj = d.d; v.gObj = d.g; v.color = d.color; v.kg = d.kg; nuevos.push(v); continue; }
        const n = { i, lado, kg: d.kg, d: d.d, g: d.g, dObj: d.d, gObj: d.g, color: d.color, x: xc, xObj: xc, e: 1, eObj: 1, a: 1, y: 0, z: 0, rot: 0, usado: true };
        if (animar) { n.anim = 'entra'; n.a = 0; entran.push(n); }
        nuevos.push(n);
      }
    });
    // los que sobran salen primero, del de fuera hacia dentro; los nuevos llegan después, de dentro hacia fuera, uno tras otro
    const salen = viejos.filter((v) => !v.usado).sort((a, b) => b.i - a.i);
    const pasos = new Set(salen.map((v) => v.i)).size;
    const ordenSale = [...new Set(salen.map((v) => v.i))];
    salen.forEach((v) => { v.sale = true; v.anim = animar ? 'sale' : null; v.t0 = ahora + ordenSale.indexOf(v.i) * ESCALON * 0.8; v.x0a = v.x; if (!animar) v.a = 0; nuevos.push(v); });
    const tSalida = salen.length ? (pasos - 1) * ESCALON * 0.8 + T_SALE * 0.55 : 0;
    const iesEntran = [...new Set(entran.map((v) => v.i))].sort((a, b) => a - b);
    entran.forEach((v) => { v.t0 = ahora + tSalida + iesEntran.indexOf(v.i) * ESCALON; });
    viejos.forEach((v) => { v.usado = false; });
    nuevos.forEach((v) => { v.usado = false; });
    // los que ya estaban saliendo terminan su salida
    this.lista = nuevos.concat(this.lista.filter((v) => v.sale && v.anim === 'sale')).filter((v) => !(v.sale && !animar)).slice(0, this.cap);
    this.borde = x;
    this.finAnim = animar && (entran.length || salen.length) ? ahora + tSalida + (iesEntran.length ? (iesEntran.length - 1) * ESCALON + T_ENTRA : 0) : 0;
    this.cambio = !!(entran.length || salen.length);
    this.actualizar(animar ? 0 : 1e3);
  }
  actualizarEstudio(dt) {
    this.reloj += dt;
    const ahora = this.reloj, k = suave(dt, 14), fin = this.fin;
    let n = 0, mov = false;
    this.lista = this.lista.filter((v) => !(v.sale && v.anim === 'sale' && ahora - v.t0 > T_SALE) && !(v.sale && !v.anim));
    for (const v of this.lista) {
      let x = v.x, y = 0, z = 0, rot = 0, a = 1, esc = 1;
      if (this.morph) { v.d += (v.dObj - v.d) * suave(dt, 10); v.g += (v.gObj - v.g) * suave(dt, 10); }
      if (v.anim === 'entra') {
        const t = (ahora - v.t0) / T_ENTRA;
        if (t >= 1) { v.anim = null; v.x = v.xObj; x = v.xObj; }
        else if (this.morph) { // mancuerna: el disco nuevo crece en su sitio
          const u = easeOut(clamp01(t)); esc = u; a = clamp01(t * 2); x = v.xObj;
        } else {
          const ent = fin + 0.035, S = { x: fin + 0.34, y: 0.3, z: 0.24 };
          if (t < 0) { x = S.x; y = S.y; z = S.z; a = 0; rot = 0.8; }
          else if (t < 0.58) { // flota por el aire hasta la punta de la manga, girando suave
            const u = easeIO(t / 0.58);
            x = S.x + (ent - S.x) * u; y = S.y * (1 - u) + Math.sin(u * Math.PI) * 0.035; z = S.z * (1 - u); rot = 0.8 * (1 - u); a = clamp01(t / 0.58 * 2.2);
          } else { const w = (t - 0.58) / 0.42; x = ent + (v.xObj - ent) * iman(w); } // se desliza y se asienta
          v.x = x;
        }
        mov = true;
      } else if (v.anim === 'sale') {
        const t = (ahora - v.t0) / T_SALE;
        if (this.morph) { const u = clamp01(t); esc = 1 - easeIO(u); a = 1 - u; x = v.x; }
        else {
          const ent = fin + 0.035, D = { x: fin + 0.3, y: 0.26, z: 0.2 };
          if (t < 0) x = v.x0a;
          else if (t < 0.4) x = v.x0a + (ent - v.x0a) * easeIO(t / 0.4);
          else { const u = easeIO((t - 0.4) / 0.6); x = ent + (D.x - ent) * u; y = D.y * u; z = D.z * u; rot = -0.9 * u; a = 1 - u; }
        }
        mov = true;
      } else {
        v.x += (v.xObj - v.x) * k; x = v.x;
        if (Math.abs(v.xObj - v.x) > 1e-4 || (this.morph && Math.abs(v.dObj - v.d) > 1e-4)) mov = true;
      }
      const r = v.d / 2 * (this.morph ? Math.max(0.05, esc) : 1), gr = v.g * Math.max(0.05, esc);
      _o.position.set(v.lado * x, y, v.lado * 0 + z);
      _o.rotation.set(0, v.lado * rot * 0.5, rot * 0.35);
      _o.scale.set(gr, r, r);
      _o.updateMatrix();
      this.cuerpo.setMatrixAt(n, _o.matrix); this.canto.setMatrixAt(n, _o.matrix); this.buje.setMatrixAt(n, _o.matrix);
      this.color.setHex(this.estilo === 'iwf' ? v.color : this.estilo === 'goma' ? 0x0a0a0b : 0x161618);
      this.cuerpo.setColorAt(n, this.color);
      this.alfa.setX(n, a);
      n++;
    }
    _o.rotation.set(0, 0, 0);
    for (const m of [this.cuerpo, this.canto, this.buje]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    if (this.cuerpo.instanceColor) this.cuerpo.instanceColor.needsUpdate = true;
    this.alfa.needsUpdate = true;
    this.canto.visible = this.estilo !== 'goma';
    return mov;
  }
  actualizar(dt) {
    if (this.alfa) return this.actualizarEstudio(dt);
    const k = suave(dt, 16);
    let n = 0;
    this.lista = this.lista.filter((v) => !(v.sale && v.e < 0.03));
    for (const v of this.lista) {
      v.x += (v.xObj - v.x) * k;
      v.e += (v.eObj - v.e) * k;
      const r = v.d / 2 * (0.6 + 0.4 * v.e), gr = v.g * Math.max(0.05, v.e);
      _o.position.set(v.lado * v.x, 0, 0);
      _o.scale.set(gr, r, r);
      _o.updateMatrix();
      this.cuerpo.setMatrixAt(n, _o.matrix);
      _o.scale.set(gr, r, r); _o.updateMatrix();
      this.canto.setMatrixAt(n, _o.matrix);
      this.buje.setMatrixAt(n, _o.matrix);
      this.color.setHex(this.estilo === 'iwf' ? v.color : this.estilo === 'goma' ? 0x0a0a0b : 0x161618);
      this.cuerpo.setColorAt(n, this.color);
      n++;
    }
    for (const m of [this.cuerpo, this.canto, this.buje]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    if (this.cuerpo.instanceColor) this.cuerpo.instanceColor.needsUpdate = true;
    this.canto.visible = this.estilo !== 'goma';
    return this.lista.some((v) => Math.abs(v.xObj - v.x) > 1e-4 || Math.abs(v.eObj - v.e) > 1e-3);
  }
  dispose() { [this.cuerpo, this.canto, this.buje].forEach((m) => m.dispose()); (this.propios || []).forEach((x) => x.dispose()); }
}

/* ---------- barra olímpica (2,2 m; manguitos de 41,5 cm) ---------- */
export class Barra {
  // v208: o.cuernos = x donde empiezan los manguitos de una máquina de discos (prensa): sin barra central, solo los
  // dos «cuernos» a los lados del carro, cargados con los discos exactos
  constructor(mats, o = {}) {
    const g = geos();
    this.grupo = new THREE.Group();
    const add = (geo, mat, sx, sy, sz, x = 0) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.x = x; this.grupo.add(m); return m; };
    const x0 = o.cuernos || 0.655;
    if (o.ez) {
      // ronda 3 #153: barra Z (EZ): tramo central con dos «uves» simétricas donde agarran las manos (agarre semisupino)
      const pts = [[0.655, 0], [0.31, 0], [0.255, 0.032], [0.175, -0.004], [0.12, 0.03], [0, 0.03]];
      for (const sg of [1, -1]) for (let i = 0; i < pts.length - 1; i++) {
        const [xa, za] = pts[i], [xb, zb] = pts[i + 1], dx = (xb - xa) * sg, dz = zb - za, L = Math.hypot(dx, dz) + 0.004;
        const m = add(g.cil, mats.aceroMate, L, 0.0145, 0.0145, sg * (xa + xb) / 2); m.position.z = (za + zb) / 2; m.rotation.y = -Math.atan2(dz, dx);
      }
    } else if (!o.cuernos) add(g.cil, mats.aceroMate, 1.31, 0.0145, 0.0145);
    for (const s of [1, -1]) {
      add(g.cil, mats.acero, 0.415, 0.025, 0.025, s * (x0 + 0.2075));
      add(g.cil, mats.acero, 0.02, 0.039, 0.039, s * (x0 - 0.01));
    }
    this.carga = new Cargador(mats, 28, x0 + 0.002, x0 + 0.415);
    this.grupo.add(this.carga.grupo);
    this.collar = [1, -1].map((s) => { const m = add(g.cil, mats.marco, 0.032, 0.036, 0.036); m.userData.s = s; return m; });
    this.cxObj = x0 + 0.035; this.cx = x0 + 0.035;
  }
  poner(discos, animar) {
    this.carga.poner(discos, animar);
    this.cxObj = this.carga.borde + 0.018;
    if (!animar) this.cx = this.cxObj;
    // estudio: el collarín sale antes de que lleguen o se vayan discos y se vuelve a cerrar al final
    if (ESTUDIO.on && animar && this.carga.cambio) { this.collarHasta = this.carga.finAnim; this.collarDesde = this.carga.reloj; }
  }
  actualizar(dt) {
    const mov = this.carga.actualizar(dt);
    let esc = 1;
    if (ESTUDIO.on && this.collarHasta) {
      const ahora = this.carga.reloj, fuera = this.carga.fin + 0.05;
      if (ahora < this.collarHasta) { // retirado: se desliza fuera y se encoge
        const u = easeOut(clamp01((ahora - this.collarDesde) / 0.22));
        this.cx += (fuera - this.cx) * suave(dt, 18); esc = 1 - u;
      } else { // vuelve y se asienta con un pequeño rebote
        const w = clamp01((ahora - this.collarHasta) / 0.38);
        if (w < 1) { this.cx = fuera + (this.cxObj - fuera) * iman(w); esc = easeOut(Math.min(1, w * 2)); }
        else { this.collarHasta = 0; this.cx = this.cxObj; }
      }
    } else this.cx += (this.cxObj - this.cx) * suave(dt, 16);
    this.collar.forEach((m) => { m.position.x = m.userData.s * this.cx; m.scale.set(0.032, 0.036 * Math.max(0.001, esc), 0.036 * Math.max(0.001, esc)); m.visible = esc > 0.01; });
    return mov || !!this.collarHasta;
  }
  ancla(out) { return out.set(this.cx + 0.08, 0.05, 0).applyMatrix4(this.grupo.matrixWorld); }
  dispose() { this.carga.dispose(); }
}

/* ---------- mancuerna: el tamaño de las cabezas y el número de discos crecen con el peso ---------- */
export class Mancuerna {
  constructor(mats) {
    const g = geos();
    this.grupo = new THREE.Group();
    const mango = new THREE.Mesh(g.cil, mats.aceroMate); mango.scale.set(0.15, 0.0145, 0.0145); this.grupo.add(mango);
    this.tope = [1, -1].map((s) => { const m = new THREE.Mesh(g.cil, mats.acero); m.scale.set(0.012, 0.027, 0.027); m.position.x = s * 0.078; this.grupo.add(m); return m; });
    this.eje = [1, -1].map((s) => { const m = new THREE.Mesh(g.cil, mats.acero); m.scale.set(0.1, 0.0125, 0.0125); this.grupo.add(m); m.userData.s = s; return m; });
    this.tuerca = [1, -1].map((s) => { const m = new THREE.Mesh(g.cil, mats.marco); m.scale.set(0.022, 0.03, 0.03); this.grupo.add(m); m.userData.s = s; return m; });
    this.carga = new Cargador(mats, 16, 0.086, 0.24);
    this.carga.morph = true; // estudio: los discos cambian de tamaño suavemente en vez de cambiarse
    this.grupo.add(this.carga.grupo);
    this.tx = 0.1; this.txObj = 0.1;
  }
  poner(kg, animar) {
    const w = Math.max(0, kg);
    const discos = [];
    if (w > 0) {
      const n = Math.min(6, Math.max(1, Math.ceil(w / 5)));
      const r = 0.05 + 0.055 * Math.sqrt(Math.min(w, 50) / 50);
      const largo = Math.min(0.12, Math.max(0.028, 0.018 + w * 0.0026));
      for (let i = 0; i < n; i++) discos.push({ d: 2 * r * (i === n - 1 && n > 1 ? 0.9 : 1), g: largo / n, color: 0x1a1a1c });
    }
    this.carga.poner(discos, animar);
    this.txObj = this.carga.borde + 0.011;
    if (!animar) this.tx = this.txObj;
  }
  actualizar(dt) {
    const mov = this.carga.actualizar(dt);
    this.tx += (this.txObj - this.tx) * suave(dt, ESTUDIO.on ? 9 : 16);
    this.tuerca.forEach((m) => { m.position.x = m.userData.s * this.tx; });
    this.eje.forEach((m) => { m.scale.x = Math.max(0.02, this.tx - 0.08); m.position.x = m.userData.s * (0.08 + m.scale.x / 2); });
    return mov;
  }
  ancla(out) { return out.set(0, 0.11, 0).applyMatrix4(this.grupo.matrixWorld); }
  dispose() { this.carga.dispose(); }
}

/* ---------- revisión #49: kettlebell (pesa rusa) de hierro fundido: el diámetro de la bola crece con la raíz cúbica del peso
   (8 kg ≈ 16.5 cm, 16 kg ≈ 21 cm, 24 kg ≈ 24 cm, 32 kg ≈ 26 cm). Marco local: x = asa, y = de las manos hacia la bola ---------- */
export class Kettlebell {
  constructor(mats) {
    this.mats = mats; this.grupo = new THREE.Group(); this.kg = -1; this.alto = 0.2;
    this.carga = { estilo: 'negro', lista: [], dispose() {} };
    this.poner(16);
  }
  poner(kg) {
    const w = Math.max(2, Math.min(60, kg || 16));
    if (Math.abs(w - this.kg) < 1e-6) return;
    this.kg = w;
    for (const c of [...this.grupo.children]) { this.grupo.remove(c); c.geometry.dispose(); }
    const d = 0.165 * Math.cbrt(w / 8), R = d / 2, hw = Math.max(0.12, 0.62 * d), hh = 0.05 + 0.25 * d, ra = 0.0165 + 0.004 * Math.cbrt(w / 8);
    this.radio = ra; // los dedos del avatar se cierran con este radio
    const m = this.mats.hierro || this.mats.marco;
    const asa = new THREE.Mesh(new THREE.CylinderGeometry(ra, ra, hw, 14), m); asa.rotation.z = Math.PI / 2; this.grupo.add(asa);
    for (const s of [1, -1]) {
      const cu = new THREE.Mesh(new THREE.CylinderGeometry(ra, ra * 1.15, hh + R * 0.35, 12), m);
      cu.position.set(s * (hw / 2 - ra * 0.3), (hh + R * 0.35) / 2, 0); cu.rotation.z = s * 0.18; this.grupo.add(cu);
    }
    const bola = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 20), m); bola.scale.y = 0.96; bola.position.y = hh + R * 0.85; this.grupo.add(bola);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.55, 0.01, 24), m); base.position.y = hh + R * 0.85 + R * 0.92; this.grupo.add(base);
    this.alto = hh + R * 1.85;
  }
  actualizar() { return false; }
  ancla(out) { return out.set(0, this.alto, 0).applyMatrix4(this.grupo.matrixWorld); }
  dispose() { for (const c of this.grupo.children) c.geometry.dispose(); }
}

/* ---------- disco suelto sostenido con las manos (crunch con peso, russian twist): tamaño real según el peso ---------- */
export class DiscoSuelto {
  constructor(mats) {
    const g = geos();
    this.grupo = new THREE.Group();
    this.cuerpo = new THREE.Mesh(g.disco, mats.placa);
    this.canto = new THREE.Mesh(g.canto, mats.acero);
    this.grupo.add(this.cuerpo, this.canto);
    this.carga = { lista: [] };
    this.poner(10);
  }
  poner(kg) {
    const ks = Object.keys(DISCO_KG).map(Number).sort((a, b) => a - b);
    const k = ks.find((x) => x >= kg - 1e-6) || ks[ks.length - 1];
    const [d, gr] = DISCO_KG[k];
    this.r = d / 2; this.g = gr;
    for (const m of [this.cuerpo, this.canto]) m.scale.set(gr, d / 2, d / 2);
    this.carga.lista = [{ lado: 0, x: 0, d, g: gr }];
  }
  actualizar() { return false; }
  ancla(out) { return out.set(0, this.r + 0.04, 0).applyMatrix4(this.grupo.matrixWorld); }
  dispose() {}
}

/* ---------- pila de placas con pin; las placas elegidas suben con el cable ---------- */
export class Pila {
  constructor(mats, pos, nPlacas = 20) {
    const g = geos();
    this.grupo = new THREE.Group();
    this.grupo.position.copy(pos);
    this.n = nPlacas; this.alto = 0.03; this.base = 0.1;
    this.geoPlaca = new RoundedBoxGeometry(0.32, 0.026, 0.15, 2, 0.006);
    this.placas = new THREE.InstancedMesh(this.geoPlaca, mats.placa, nPlacas);
    this.placas.frustumCulled = false;
    this.placas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.grupo.add(this.placas);
    for (const s of [1, -1]) { // guías
      const r = new THREE.Mesh(g.cilY, mats.acero); r.scale.set(0.009, 1.75, 0.009); r.position.set(s * 0.1, 0.95, 0); this.grupo.add(r);
    }
    this.vastago = new THREE.Mesh(g.cilY, mats.acero); this.vastago.scale.set(0.008, 0.5, 0.008); this.grupo.add(this.vastago);
    this.tapa = new THREE.Mesh(new RoundedBoxGeometry(0.33, 0.04, 0.16, 2, 0.008), mats.marco); this.grupo.add(this.tapa);
    this.pin = new THREE.Mesh(g.cil, mats.pin); this.pin.scale.set(0.09, 0.006, 0.006); this.grupo.add(this.pin);
    this.sel = 0; this.subida = 0;
    this.poner(0);
  }
  topY() { return this.base + this.n * this.alto; }
  poner(sel) { this.sel = Math.max(0, Math.min(this.n, sel)); if (!ESTUDIO.on || this.selF == null) this.selF = this.sel; }
  actualizar(subida) {
    this.subida = subida;
    // estudio: el pin sale, viaja a la placa nueva y vuelve a entrar
    const ahora = performance.now() / 1000, dt = Math.min(0.1, this.tPrev ? ahora - this.tPrev : 0); this.tPrev = ahora;
    if (this.selF == null) this.selF = this.sel;
    const lejos = Math.abs(this.sel - this.selF);
    if (ESTUDIO.on) this.selF += (this.sel - this.selF) * suave(dt, 7); else this.selF = this.sel;
    if (Math.abs(this.sel - this.selF) < 0.02) this.selF = this.sel;
    const selVis = Math.round(this.selF), saca = ESTUDIO.on ? Math.min(1, lejos * 1.5) : 0;
    for (let i = 0; i < this.n; i++) { // i = 0 es la placa de arriba
      const y = this.base + (this.n - 1 - i) * this.alto + this.alto / 2 + (i < selVis ? subida : 0);
      _o.position.set(0, y, 0); _o.scale.set(1, 1, 1); _o.updateMatrix();
      this.placas.setMatrixAt(i, _o.matrix);
    }
    this.placas.instanceMatrix.needsUpdate = true;
    const top = this.topY() + (selVis > 0 ? subida : 0);
    this.tapa.position.set(0, top + 0.02, 0);
    this.vastago.position.set(0, top - 0.25, 0);
    this.pin.visible = this.selF > 0.05;
    if (this.pin.visible) this.pin.position.set(0.12 + saca * 0.09, this.base + (this.n - Math.max(1, this.selF)) * this.alto + this.alto / 2 + (selVis > 0 ? subida : 0), 0.0);
  }
  arriba(out) { return out.set(0, this.topY() + (this.sel > 0 ? this.subida : 0) + 0.04, 0).add(this.grupo.position); }
  ancla(out) { return out.set(0.2, this.topY() + 0.06, 0).add(this.grupo.position); }
  dispose() { this.placas.dispose(); this.geoPlaca.dispose(); this.tapa.geometry.dispose(); }
}

/* ---------- cable: segmentos rectos que se recalculan cada frame ---------- */
export class Cable {
  constructor(mats, nSeg) {
    const g = geos();
    this.grupo = new THREE.Group();
    this.seg = Array.from({ length: nSeg }, () => { const m = new THREE.Mesh(g.cilY, mats.cable); this.grupo.add(m); return m; });
  }
  poner(puntos) {
    const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
    this.seg.forEach((m, i) => {
      const a = puntos[i], b = puntos[i + 1];
      if (!a || !b) { m.visible = false; return; }
      m.visible = true;
      d.subVectors(b, a);
      const len = d.length();
      m.position.addVectors(a, b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(up, d.normalize());
      m.scale.set(0.0045, len, 0.0045);
    });
  }
}

/* ---------- utilería ---------- */
export function banco(mats, largo = 1.2, alto = 0.44, ancho = 0.29) {
  const g = new THREE.Group();
  const pad = new THREE.Mesh(new RoundedBoxGeometry(ancho, 0.07, largo, 3, 0.03), mats.tapiz);
  pad.position.y = alto - 0.035; g.add(pad);
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.05, largo * 0.9, 2, 0.01), mats.marco); base.position.y = alto - 0.095; g.add(base);
  for (const z of [-largo * 0.38, largo * 0.38]) {
    const p = new THREE.Mesh(new RoundedBoxGeometry(0.07, alto - 0.1, 0.07, 2, 0.01), mats.marco); p.position.set(0, (alto - 0.1) / 2, z); g.add(p);
    const pie = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.04, 0.08, 2, 0.01), mats.marco); pie.position.set(0, 0.02, z); g.add(pie);
  }
  return g;
}
export function rack(mats, z, alto = 1.25) {
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new RoundedBoxGeometry(0.06, alto, 0.06, 2, 0.008), mats.marco); p.position.set(s * 0.56, alto / 2, z); g.add(p);
    const h = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.06, 0.12, 2, 0.008), mats.marco); h.position.set(s * 0.56, 1.06, z + 0.05); g.add(h);
    const pie = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.04, 0.5, 2, 0.01), mats.marco); pie.position.set(s * 0.56, 0.02, z); g.add(pie);
  }
  return g;
}
// polea: disco de acero con aro oscuro
export function polea(mats, r = 0.05) {
  const g = geos();
  const grupo = new THREE.Group();
  const d = new THREE.Mesh(g.cil, mats.acero); d.scale.set(0.022, r, r); grupo.add(d);
  const c = new THREE.Mesh(g.cil, mats.marco); c.scale.set(0.04, r * 0.35, r * 0.35); grupo.add(c);
  return grupo;
}
export function caja(mats, mat, w, h, d, x, y, z, r = 0.01) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), mats[mat] || mat);
  m.position.set(x, y, z);
  return m;
}
export function liberar(obj) {
  obj.traverse((o) => { if (o.geometry && !Object.values(G || {}).includes(o.geometry)) o.geometry.dispose(); });
}
