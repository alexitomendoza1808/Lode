// Equipo paramétrico: todo con geometría procedural; los discos van en InstancedMesh (una llamada de dibujo por tipo de pieza).
import * as THREE from 'three';
import { geoCaja, torno, cilindro, tuboCurvo, uvMoleta, fundir, rematar, letrero, adorno, AtlasDiscos, geoCaras, materialCaras, tapaNumero } from './diseno.js';
export { crearMateriales, liberarMateriales } from './diseno.js';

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
  if (k < min) { const [d, g] = T[min], f = Math.sqrt(k / min); return [Math.max(0.13, d * f), Math.max(0.008, g * f), 0xa7adb5]; }
  let i = 0; while (ks[i + 1] < k) i++;
  const A = T[ks[i]], B = T[ks[i + 1]], t = (k - ks[i]) / (ks[i + 1] - ks[i]);
  return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, (t < 0.5 ? A : B)[2]];
}

/* ---------- geometrías unitarias compartidas ---------- */
let G = null;
const fundirUno = (l) => fundir(l.map((g) => [g, 'x'])).children[0].geometry;
// atlas con el peso de cada disco: uno por motor (se crea la primera vez que hay una barra)
let atlas = null, matCaras = null;
const atlasDiscos = () => { if (!atlas) { atlas = new AtlasDiscos(4, gamaAtlas); matCaras = materialCaras(atlas); } return atlas; };
const gamaAtlas = 256;
function geos() {
  if (G) return G;
  // disco: radio 1, grosor 1, eje a lo largo de X. v260: buje, escalón, cara rebajada donde va el peso y labio redondeado
  const medio = [[0.115, 0.5], [0.19, 0.5], [0.205, 0.46], [0.215, 0.3], [0.25, 0.27], [0.84, 0.27], [0.87, 0.34], [0.885, 0.46], [0.905, 0.5], [0.965, 0.5], [0.99, 0.44], [1, 0.33]];
  const disco = torno([...medio.map(([r, y]) => [r, -y]), ...medio.slice().reverse()], 56);
  const canto = torno([[1, -0.2], [1.006, -0.14], [1.006, 0.14], [1, 0.2]], 56);
  const buje = torno([[0.112, -0.53], [0.17, -0.53], [0.182, -0.48], [0.182, 0.48], [0.17, 0.53], [0.112, 0.53]], 28);
  const caras = geoCaras();
  // cabeza de mancuerna: cuerpo de uretano con bisel y ranura; aro de acero embutido en las caras
  const cabeza = torno([[0.1, -0.5], [0.8, -0.5], [0.93, -0.44], [1, -0.3], [1, -0.07], [0.982, -0.04], [0.982, 0.04], [1, 0.07], [1, 0.3], [0.93, 0.44], [0.8, 0.5], [0.1, 0.5]], 44);
  const aro = torno([[0.1, -0.512], [0.6, -0.512], [0.64, -0.49], [0.64, 0.49], [0.6, 0.512], [0.1, 0.512]], 36);
  const cil = new THREE.CylinderGeometry(1, 1, 1, 20).rotateZ(-Math.PI / 2); // cilindro unitario a lo largo de X
  const cilY = new THREE.CylinderGeometry(1, 1, 1, 10); // a lo largo de Y (cables, postes)
  // collarín de apriete: dos anillos y la palanca
  const collarin = fundirUno([torno([[0.72, -0.5], [0.95, -0.5], [1, -0.42], [1, -0.1], [0.9, -0.04], [0.9, 0.04], [1, 0.1], [1, 0.42], [0.95, 0.5], [0.72, 0.5]], 28), geoCaja(0.72, 0.34, 0.5, 0.08, 1).translate(0, 1.04, 0), geoCaja(0.34, 0.16, 1.1, 0.06, 1).translate(0.05, 1.2, 0.3)]);
  G = { disco, canto, buje, cil, cilY, caras, cabeza, aro, collarin };
  return G;
}
export function liberarGeos() { if (G) { Object.values(G).forEach((g) => g.dispose()); G = null; } if (atlas) { atlas.dispose(); matCaras.dispose(); atlas = matCaras = null; } }

const _o = new THREE.Object3D();
const suave = (dt, v) => 1 - Math.exp(-dt * v);

/* ---------- v210 · «estudio» (solo el creador mientras está en pruebas): los discos entran flotando por el aire, uno tras
   otro, se deslizan por la manga y se asientan como un imán; los que sobran salen flotando y se desvanecen. El collarín
   se retira antes y se vuelve a cerrar al final. Sin librerías: curvas de easing propias, todo dentro del bucle de render. */
export const ESTUDIO = { on: false };
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
// v289 (pedido de Alejandro: «más fluida y sin ningún brinco»): ya no hay rebote ni paradas a medio camino. Cada disco recorre
// UNA sola curva con velocidad continua: avanza por x con un easing suave y la altura (y, z) se funde a cero justo al llegar
// a la punta de la manga, así entra alineado y se asienta sin pasarse.
const suaveIO = (t) => t * t * t * (t * (t * 6 - 15) + 10); // smootherstep: velocidad y aceleración cero en los dos extremos
const llegar = (t) => 1 - Math.pow(1 - t, 4); // frena suave al final, sin pasarse
const T_ENTRA = 0.9, T_SALE = 0.7, ESCALON = 0.16; // segundos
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
  constructor(mats, cap, x0, fin, cabeza) { // cabeza: mancuerna (uretano y aro de acero, sin caras con peso)
    const g = geos();
    this.x0 = x0; this.fin = fin; this.lista = []; this.estilo = 'negro'; this.mats = mats; this.reloj = 0; this.finAnim = 0; this.morph = false;
    this.cuerpo = new THREE.InstancedMesh(cabeza ? g.cabeza : g.disco, mats.disco, cap);
    this.canto = new THREE.InstancedMesh(g.canto, mats.acero, cap); this.sinCanto = !!cabeza;
    this.buje = new THREE.InstancedMesh(cabeza ? g.aro : g.buje, cabeza ? mats.aceroMate : mats.acero, cap);
    this.mallas = [this.cuerpo, this.canto, this.buje];
    if (!cabeza) { // cara de cada disco con su peso
      atlasDiscos(); const gc = g.caras.clone(); this.celda = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); this.celda.setUsage(THREE.DynamicDrawUsage); gc.setAttribute('aCelda', this.celda);
      this.cara = new THREE.InstancedMesh(gc, matCaras, cap); this.cara.renderOrder = 2; this.cara.userData.adorno = true; this.geoCara = gc; this.mallas.push(this.cara);
    }
    for (const m of this.mallas) { m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    this.cuerpo.setColorAt(0, new THREE.Color());
    this.cap = cap;
    this.grupo = new THREE.Group();
    this.grupo.add(...this.mallas);
    this.color = new THREE.Color();
  }
  ponerCara(n, v, a) { // celda del atlas y opacidad de la cara del disco n
    if (!this.cara) return;
    const oscuro = v.esp || this.estilo === 'iwf' && ((v.color >> 16 & 255) * 0.3 + (v.color >> 8 & 255) * 0.59 + (v.color & 255) * 0.11) > 165;
    this.celda.setXY(n, v.kg ? atlasDiscos().celda(v.kg, v.u || 'kg', oscuro) : 0, v.kg && v.d > 0.12 ? a : 0);
  }
  colorDisco(v) { return v.esp ? 0x99a3b3 : this.estilo === 'iwf' ? v.color : this.estilo === 'goma' ? 0x0f1012 : 0x1a1b1f; }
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
        if (v) { v.usado = true; v.xObj = xc; v.color = d.color; v.kg = d.kg; v.u = d.u; v.esp = d.esp; nuevos.push(v); }
        else nuevos.push({ i, lado, kg: d.kg, u: d.u, esp: d.esp, d: d.d, g: d.g, color: d.color, x: animar ? this.fin + 0.12 : xc, xObj: xc, e: animar ? 0.35 : 1, eObj: 1, usado: true });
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
        if (v) { v.usado = true; v.xObj = xc; v.dObj = d.d; v.gObj = d.g; v.color = d.color; v.kg = d.kg; v.u = d.u; v.esp = d.esp; nuevos.push(v); continue; }
        const n = { i, lado, kg: d.kg, u: d.u, esp: d.esp, d: d.d, g: d.g, dObj: d.d, gObj: d.g, color: d.color, x: xc, xObj: xc, e: 1, eObj: 1, a: 1, y: 0, z: 0, rot: 0, usado: true };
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
          const u = t < 0 ? 0 : llegar(suaveIO(clamp01(t)) * 0.35 + clamp01(t) * 0.65); // un solo recorrido, continuo
          x = S.x + (v.xObj - S.x) * u;
          const h = S.x > ent ? clamp01((x - ent) / (S.x - ent)) : 0, alto = h * h * (3 - 2 * h); // 1 en el aire, 0 ya en la manga
          y = S.y * alto; z = S.z * alto; rot = 0.8 * alto; a = t < 0 ? 0 : clamp01(t * 3.2);
          v.x = x;
        }
        mov = true;
      } else if (v.anim === 'sale') {
        const t = (ahora - v.t0) / T_SALE;
        if (this.morph) { const u = clamp01(t); esc = 1 - easeIO(u); a = 1 - u; x = v.x; }
        else {
          const ent = fin + 0.035, D = { x: fin + 0.3, y: 0.26, z: 0.2 };
          const u = t < 0 ? 0 : suaveIO(clamp01(t)); // v289: la misma curva continua, al revés
          x = v.x0a + (D.x - v.x0a) * u;
          const h = D.x > ent ? clamp01((x - ent) / (D.x - ent)) : 0, alto = h * h * (3 - 2 * h);
          y = D.y * alto; z = D.z * alto; rot = -0.9 * alto; a = 1 - clamp01((u - 0.45) / 0.55);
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
      this.color.setHex(this.colorDisco(v));
      this.cuerpo.setColorAt(n, this.color);
      this.alfa.setX(n, a); if (this.cara) { this.cara.setMatrixAt(n, _o.matrix); this.ponerCara(n, v, a); }
      n++;
    }
    _o.rotation.set(0, 0, 0);
    for (const m of this.mallas) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    if (this.celda) this.celda.needsUpdate = true;
    if (this.cuerpo.instanceColor) this.cuerpo.instanceColor.needsUpdate = true;
    this.alfa.needsUpdate = true;
    this.canto.visible = this.estilo !== 'goma' && !this.sinCanto;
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
      this.buje.setMatrixAt(n, _o.matrix); if (this.cara) { this.cara.setMatrixAt(n, _o.matrix); this.ponerCara(n, v, Math.min(1, v.e)); }
      this.color.setHex(this.colorDisco(v));
      this.cuerpo.setColorAt(n, this.color);
      n++;
    }
    for (const m of this.mallas) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    if (this.celda) this.celda.needsUpdate = true;
    if (this.cuerpo.instanceColor) this.cuerpo.instanceColor.needsUpdate = true;
    this.canto.visible = this.estilo !== 'goma' && !this.sinCanto;
    return this.lista.some((v) => Math.abs(v.xObj - v.x) > 1e-4 || Math.abs(v.eObj - v.e) > 1e-3);
  }
  dispose() { this.mallas.forEach((m) => m.dispose()); if (this.geoCara) this.geoCara.dispose(); (this.propios || []).forEach((x) => x.dispose()); }
}

/* ---------- barra olímpica (2,2 m; manguitos de 41,5 cm) ---------- */
export class Barra {
  // v208: o.cuernos = x donde empiezan los manguitos de una máquina de discos (prensa): sin barra central, solo los
  // dos «cuernos» a los lados del carro, cargados con los discos exactos
  constructor(mats, o = {}) {
    const g = geos();
    this.grupo = new THREE.Group();
    const add = (geo, mat, sx, sy, sz, x = 0) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.x = x; this.grupo.add(m); return m; };
    // cuerpo de la barra para la revisión y los toques (no se dibuja: lo que se ve son las piezas de abajo)
    const x0 = o.cuernos || 0.655;
    const pz = [], eje = V3(1, 0, 0);
    const cuerpoR = (a, b, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 12), mats.acero); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); m.layers.set(1); m.userData.oculto = true; this.grupo.add(m); };
    if (o.ez) { const q = [[0.655, 0], [0.31, 0], [0.255, 0.032], [0.175, -0.004], [0.12, 0.03], [0, 0.03]]; for (const s of [1, -1]) for (let i = 0; i < 5; i++) cuerpoR(V3(s * q[i][0], 0, q[i][1]), V3(s * q[i + 1][0], 0, q[i + 1][1]), 0.0145); } else if (!o.cuernos) cuerpoR(V3(-0.655, 0, 0), V3(0.655, 0, 0), 0.0145);
    for (const s of [1, -1]) { cuerpoR(V3(s * x0, 0, 0), V3(s * (x0 + 0.415), 0, 0), 0.025); cuerpoR(V3(s * (x0 - 0.02), 0, 0), V3(s * x0, 0, 0), 0.039); }
    if (o.ez) {
      // ronda 3 #153: barra Z (EZ): tramo central con dos «uves» simétricas donde agarran las manos (agarre semisupino). v260: un solo tubo curvo
      const pts = [[0.655, 0], [0.31, 0], [0.255, 0.032], [0.175, -0.004], [0.12, 0.03]];
      for (const m of [...pts.map(([x, z]) => [-x, z]), ...pts.slice().reverse()].reduce((l, q, i, a) => (i ? [...l, [a[i - 1], q]] : l), [])) pz.push([uvMoleta(cilindro(V3(m[0][0], 0, m[0][1]), V3(m[1][0], 0, m[1][1]), 0.0145, 0.0145, 18), 0.0145, Math.hypot(m[0][0] - m[1][0], m[0][1] - m[1][1])), mats.moleta]);
      for (const [x, z] of pts.slice(1)) for (const s of [1, -1]) pz.push([new THREE.SphereGeometry(0.0145, 14, 10).translate(s * x, 0, z), mats.moleta]);
    } else if (!o.cuernos) {
      // eje: grafilado en las zonas de agarre y en el centro, tramos lisos entre medias y anillos de marca (como una barra olímpica)
      const tramo = (a, b, mat) => pz.push([uvMoleta(cilindro(V3(a, 0, 0), V3(b, 0, 0), 0.0145, 0.0145, 20), 0.0145, b - a), mat]);
      tramo(-0.06, 0.06, mats.moleta);
      for (const s of [1, -1]) { tramo(...[s * 0.06, s * 0.16].sort((a, b) => a - b), mats.acero); tramo(...[s * 0.16, s * 0.6].sort((a, b) => a - b), mats.moleta); tramo(...[s * 0.6, s * 0.655].sort((a, b) => a - b), mats.acero); pz.push([torno([[0.0142, -0.005], [0.0147, -0.004], [0.0147, 0.004], [0.0142, 0.005]], 20).translate(s * 0.405, 0, 0), mats.acero]); }
    }
    for (const s of [1, -1]) {
      // manga: tope escalonado, buje, tubo con ranuras y tapa en la punta
      const L = [[0, 0.417], [0.017, 0.417], [0.0235, 0.413], [0.025, 0.408], [0.025, 0.396], [0.0235, 0.395], [0.0235, 0.391], [0.025, 0.39], [0.025, 0.004], [0.0385, 0.003], [0.039, 0.0], [0.039, -0.014], [0.036, -0.02], [0.024, -0.022], [0.022, -0.034], [0.0145, -0.036]].map(([r, x]) => [r, s * (x0 + x)]).sort((a, b) => a[1] - b[1]);
      pz.push([torno(L, 28), mats.acero]);
      pz.push([torno([[0, 0.4178], [0.0155, 0.4178], [0.0165, 0.4168]].map(([r, x]) => [r, s * (x0 + x)]).sort((a, b) => a[1] - b[1]), 24), mats.goma]);
      pz.push([torno([[0.0392, -0.0095], [0.0396, -0.0085], [0.0396, -0.0055], [0.0392, -0.0045]].map(([r, x]) => [r, s * (x0 + x)]).sort((a, b) => a[1] - b[1]), 28), mats.acento]);
    }
    if (o.smith) for (const s of [1, -1]) { // carro del Smith: rodamiento lineal en la guía y gancho de seguridad
      const q = [[geoCaja(0.07, 0.13, 0.07, 0.012, 2), mats.marco], ...[1, -1].map((k) => [torno([[0.02, -0.008], [0.031, -0.008], [0.031, 0.006], [0.028, 0.009], [0.02, 0.009]], 22, true).translate(0, k * 0.068, 0), mats.acero]), [geoCaja(0.022, 0.075, 0.016, 0.004, 1).translate(0.045, 0.02, -0.042), mats.acento], [geoCaja(0.022, 0.016, 0.045, 0.004, 1).translate(0.045, 0.05, -0.06), mats.acento]];
      for (const [ge, m] of q) pz.push([ge.rotateX(o.smith.incl).translate(s * 0.62, 0, 0), m]);
    }
    this.grupo.add(fundir(pz));
    this.carga = new Cargador(mats, 28, x0 + 0.002, x0 + 0.415);
    this.grupo.add(this.carga.grupo);
    this.collar = [1, -1].map((s) => { const m = add(g.collarin, mats.goma, 0.032, 0.036, 0.036); m.userData.adorno = true; m.userData.s = s; return m; });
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
      } else { // vuelve y se asienta suave (v289: sin rebote)
        const w = clamp01((ahora - this.collarHasta) / 0.42);
        if (w < 1) { this.cx = fuera + (this.cxObj - fuera) * suaveIO(w); esc = easeOut(Math.min(1, w * 1.6)); }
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
    // mango cromado con vientre: grafilado al centro y ensanchado junto a las cabezas
    const mango = fundir([
      [uvMoleta(torno([[0.0137, -0.05], [0.0142, -0.034], [0.0146, -0.014], [0.0146, 0.014], [0.0142, 0.034], [0.0137, 0.05]], 20), 0.0145, 0.1), mats.moleta],
      ...[1, -1].map((s) => [torno([[0.0137, 0.05], [0.0138, 0.058], [0.0165, 0.066], [0.0215, 0.072], [0.027, 0.0745], [0.0275, 0.084], [0, 0.0845]].map(([r, x]) => [r, s * x]).sort((a, b) => a[1] - b[1]), 24), mats.acero])
    ], false); this.grupo.add(mango);
    this.tuerca = [1, -1].map((s) => { const m = new THREE.Mesh(torno([[0, -0.006], [0.0275, -0.006], [0.031, -0.003], [0.031, 0.002], [0.028, 0.005], [0, 0.005]].map(([r, x]) => [r, s * x]).sort((a, b) => a[1] - b[1]), 28), mats.goma); this.grupo.add(m); m.userData.s = s; return m; });
    // el peso escrito en las dos puntas
    this.num = tapaNumero();
    this.tapas = this.tuerca.map((m) => { const c = new THREE.Mesh(new THREE.CircleGeometry(0.0265, 24).rotateY(m.userData.s * Math.PI / 2).translate(m.userData.s * 0.0056, 0, 0), this.num.mat); c.renderOrder = 2; c.userData.adorno = true; m.add(c); return c; });
    this.eje = [];
    this.carga = new Cargador(mats, 16, 0.086, 0.24, true);
    this.carga.morph = true; // estudio: las cabezas cambian de tamaño suavemente en vez de cambiarse
    this.grupo.add(this.carga.grupo);
    this.tx = 0.1; this.txObj = 0.1;
  }
  // el número, derecho para quien mira: q = giro de la mancuerna al empezar la repetición. Devuelve false si el mango está casi vertical
  nivelar(q) {
    const u = new THREE.Vector3(0, 1, 0).applyQuaternion(q.clone().invert()); if (Math.hypot(u.y, u.z) < 0.35) return false;
    this.tapas.forEach((c) => { c.rotation.x = Math.atan2(u.z, u.y); }); return true;
  }
  poner(kg, animar, texto, extra = 0) { // extra: kilos que se salen de una mancuerna de fábrica; van en un disco a medida en cada punta
    const w = Math.max(0, kg - extra);
    const discos = [];
    if (w > 0) { // una cabeza por lado; el diámetro y el largo crecen con el peso
      const r = 0.05 + 0.055 * Math.sqrt(Math.min(w, 50) / 50);
      discos.push({ d: 2 * r, g: Math.min(0.12, Math.max(0.028, 0.018 + w * 0.0026)), color: 0x1a1a1c });
      if (extra > 0) discos.push({ d: Math.max(0.082, 1.3 * r), g: 0.011, color: 0xa7adb5, esp: true });
    }
    const t = texto != null ? texto : String(Math.round(kg * 100) / 100).replace('.', ',');
    if (t !== this.txt) { this.txt = t; this.num.poner(t); }
    this.carga.poner(discos, animar);
    this.txObj = this.carga.borde + 0.005;
    if (!animar) this.tx = this.txObj;
  }
  actualizar(dt) {
    const mov = this.carga.actualizar(dt);
    this.tx += (this.txObj - this.tx) * suave(dt, ESTUDIO.on ? 9 : 16);
    this.tuerca.forEach((m) => { m.position.x = m.userData.s * this.tx; });
    return mov;
  }
  ancla(out) { return out.set(0, 0.11, 0).applyMatrix4(this.grupo.matrixWorld); }
  dispose() { this.carga.dispose(); this.num.dispose(); }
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
    const d = 0.165 * Math.cbrt(w / 8), R = d / 2, hw = Math.max(0.12, 0.59 * d), hh = 0.05 + 0.25 * d, ra = 0.0165 + 0.004 * Math.cbrt(w / 8);
    this.radio = ra; // los dedos del avatar se cierran con este radio
    const m = this.mats.hierro || this.mats.marco, cy = hh + R * 0.85;
    // asa de una pieza: recta donde agarran las manos y con los hombros redondos que bajan a la bola
    const asa = new THREE.Mesh(tuboCurvo([V3(-hw / 2 - 0.004, cy - R * 0.62, 0), V3(-hw / 2 - 0.006, hh * 0.62, 0), V3(-hw / 2 + ra * 0.9, ra * 0.35, 0), V3(-hw / 2 + ra * 3, 0, 0), V3(0, 0, 0), V3(hw / 2 - ra * 3, 0, 0), V3(hw / 2 - ra * 0.9, ra * 0.35, 0), V3(hw / 2 + 0.006, hh * 0.62, 0), V3(hw / 2 + 0.004, cy - R * 0.62, 0)], ra, 40, 14, false, 0.35), m); this.grupo.add(asa);
    // bola fundida con base plana
    const P = []; for (let i = 0; i <= 22; i++) { const a = -Math.PI / 2 + Math.PI * i / 22; P.push([Math.cos(a) * R, Math.sin(a) * R * 0.96]); }
    const base = P.map(([r, y]) => [r, Math.min(y, R * 0.86)]); base[22][0] = 0;
    const bola = new THREE.Mesh(torno(base, 36, true).translate(0, cy, 0), m); this.grupo.add(bola);
    const pie = new THREE.Mesh(torno([[0, 0], [R * 0.5, 0], [R * 0.52, 0.004], [R * 0.52, 0.01], [0, 0.01]], 28, true).translate(0, cy + R * 0.85, 0), this.mats.goma); pie.userData.adorno = true; this.grupo.add(pie);
    // banda de color de competición según el peso
    const col = w >= 32 ? 0xc62834 : w >= 28 ? 0xe07b1c : w >= 24 ? 0x1d8f4e : w >= 20 ? 0x7a3fb0 : w >= 16 ? 0xe0b21c : w >= 12 ? 0x2b5fe0 : 0xd45fa0;
    if (!this.banda) this.banda = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.1 }); this.banda.color.setHex(col);
    for (const s of [1, -1]) { const b = new THREE.Mesh(torno([[ra + 0.0002, -0.007], [ra + 0.0014, -0.005], [ra + 0.0014, 0.005], [ra + 0.0002, 0.007]], 18, true), this.banda); b.position.set(s * (hw / 2 + 0.005), hh * 0.66, 0); b.userData.adorno = true; this.grupo.add(b); }
    this.alto = hh + R * 1.85;
  }
  actualizar() { return false; }
  ancla(out) { return out.set(0, this.alto, 0).applyMatrix4(this.grupo.matrixWorld); }
  dispose() { for (const c of this.grupo.children) c.geometry.dispose(); if (this.banda) this.banda.dispose(); }
}

/* ---------- disco suelto sostenido con las manos (crunch con peso, russian twist): tamaño real según el peso ---------- */
export class DiscoSuelto {
  constructor(mats) {
    const g = geos();
    this.grupo = new THREE.Group();
    this.cuerpo = new THREE.Mesh(g.disco, mats.hierro);
    this.canto = new THREE.Mesh(g.canto, mats.acero);
    this.buje = new THREE.Mesh(g.buje, mats.acero);
    atlasDiscos(); this.gc = g.caras.clone(); this.celda = new THREE.InstancedBufferAttribute(new Float32Array(2), 2); this.gc.setAttribute('aCelda', this.celda);
    this.cara = new THREE.InstancedMesh(this.gc, matCaras, 1); this.cara.setMatrixAt(0, new THREE.Matrix4()); this.cara.frustumCulled = false; this.cara.renderOrder = 2; this.cara.userData.adorno = true;
    this.grupo.add(this.cuerpo, this.canto, this.buje, this.cara);
    this.carga = { lista: [] };
    this.poner(10);
  }
  poner(kg, peso = kg, u = 'kg') { // el disco es del peso exacto, en su unidad
    const [d, gr] = medidasDisco(peso, u);
    this.r = d / 2; this.g = gr;
    for (const m of [this.cuerpo, this.canto, this.buje, this.cara]) m.scale.set(gr, d / 2, d / 2);
    this.celda.setXY(0, peso > 0 ? atlasDiscos().celda(peso, u, false) : 0, peso > 0 ? 1 : 0); this.celda.needsUpdate = true;
    this.carga.lista = [{ lado: 0, x: 0, d, g: gr }];
  }
  actualizar() { return false; }
  ancla(out) { return out.set(0, this.r + 0.04, 0).applyMatrix4(this.grupo.matrixWorld); }
  dispose() { this.cara.dispose(); this.gc.dispose(); }
}

/* ---------- pila de placas con pin; las placas elegidas suben con el cable ---------- */
const PLACA_ON = new THREE.Color(3.4, 6.2, 13), PLACA_OFF = new THREE.Color(1, 1, 1), EXTRA_ON = new THREE.Color(14, 19, 25), EXTRA_OFF = new THREE.Color(11, 12, 14);
export class Pila {
  constructor(mats, pos, nPlacas = 20) {
    const g = geos();
    this.grupo = new THREE.Group();
    this.grupo.position.copy(pos);
    this.n = nPlacas; this.alto = 0.03; this.base = 0.1;
    this.geoPlaca = geoCaja(0.32, 0.027, 0.15, 0.005, 1);
    this.placas = new THREE.InstancedMesh(this.geoPlaca, mats.placa, nPlacas + 1); // la última es la placa a medida
    this.iE = -1; this.hE = this.hObj = 0; this.hRef = this.alto; this.tenir();
    this.placas.frustumCulled = false;
    this.placas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.grupo.add(this.placas);
    // guías cromadas con topes de goma, y bajo la pila su zócalo
    const pz = [];
    for (const s of [1, -1]) { pz.push([cilindro(V3(s * 0.1, 0.05, 0), V3(s * 0.1, 1.83, 0), 0.0095, 0.0095, 14), mats.acero]); pz.push([torno([[0.0095, 0.05], [0.024, 0.052], [0.026, 0.06], [0.026, 0.086], [0.022, 0.094], [0.0095, 0.096]], 18, true).translate(s * 0.1, 0, 0), mats.goma]); }
    pz.push([geoCaja(0.36, 0.03, 0.19, 0.006, 1).translate(0, 0.055, 0), mats.marco]);
    this.grupo.add(fundir(pz));
    this.vastago = new THREE.Mesh(g.cilY, mats.acero); this.vastago.scale.set(0.008, 0.5, 0.008); this.grupo.add(this.vastago);
    this.tapa = new THREE.Mesh(geoCaja(0.33, 0.04, 0.16, 0.008, 1), mats.marco); this.grupo.add(this.tapa);
    this.tapa.add(fundir([[torno([[0, 0.02], [0.02, 0.02], [0.02, 0.034], [0.012, 0.04], [0.0085, 0.052], [0, 0.052]], 16, true), mats.acero], ...[1, -1].map((s) => [torno([[0.0095, 0.02], [0.018, 0.02], [0.018, 0.03], [0.0095, 0.032]], 16, true).translate(s * 0.1, 0, 0), mats.acento])]));
    this.pin = new THREE.Mesh(g.cil, mats.pin); this.pin.scale.set(0.09, 0.006, 0.006); this.grupo.add(this.pin); // el pomo va dentro del cilindro unitario: se escala con él
    { const po = new THREE.Mesh(torno([[0, 0.5], [2.1, 0.5], [2.5, 0.54], [2.5, 0.7], [1.8, 0.78], [0, 0.78]], 18), mats.pin); po.userData.adorno = true; this.pin.add(po); }
    this.sel = 0; this.subida = 0;
    this.poner(0);
  }
  topY() { return this.base + this.n * this.alto + this.hE; }
  /* v262 · cualquier peso: extra = lo que falta para llegar al peso exacto. Va en una placa más, hecha a medida, justo debajo de las
     enteras (53 lb con placas de 10 = cinco de 10 y una de 3); su grosor depende de cuánto pesa. paso = peso de cada placa entera */
  poner(sel, extra = 0, paso = 0) {
    this.sel = Math.max(0, Math.min(this.n, sel)); this.paso = paso; this.extra = extra > 0 ? extra : 0;
    this.hObj = this.extra ? this.alto * (0.55 + 0.4 * Math.min(1, extra / (paso || extra))) : 0; if (this.hObj) this.hRef = this.hObj;
    if (this.extra && this.iE !== this.sel) { this.iE = this.sel; this.hE = 0; }
    if (!ESTUDIO.on) this.hE = this.hObj;
    if (!ESTUDIO.on || this.yP == null) this.yP = this.yPin();
  }
  yPlaca(i) { return this.base + (this.n - 1 - i) * this.alto + this.alto / 2 + (i < this.iE ? this.hE : 0); } // i = 0 es la placa de arriba
  yExtra() { return this.base + (this.n - this.iE) * this.alto + this.hE / 2; }
  yPin() { return this.extra ? this.yExtra() : this.sel ? this.yPlaca(this.sel - 1) : this.topY() + this.alto / 2; }
  // color de cada placa: on = cuántas van encendidas al cambiar el peso; null = como siempre. La placa a medida es de acero
  tenir(on = null) {
    for (let i = 0; i < this.n; i++) this.placas.setColorAt(i, on != null && i < on ? PLACA_ON : PLACA_OFF);
    this.placas.setColorAt(this.n, on != null ? EXTRA_ON : EXTRA_OFF); this.placas.instanceColor.needsUpdate = true;
  }
  actualizar(subida) {
    this.subida = subida;
    // estudio: el pin sale, viaja a la placa nueva y vuelve a entrar; la placa a medida entra deslizándose por un lado
    const ahora = performance.now() / 1000, dt = Math.min(0.1, this.tPrev ? ahora - this.tPrev : 0); this.tPrev = ahora;
    if (ESTUDIO.on) this.hE += (this.hObj - this.hE) * suave(dt, 9); if (!ESTUDIO.on || Math.abs(this.hObj - this.hE) < 2e-4) this.hE = this.hObj;
    const yO = this.yPin(), lejos = Math.abs(yO - this.yP) / this.alto;
    if (ESTUDIO.on) this.yP += (yO - this.yP) * suave(dt, 7); if (!ESTUDIO.on || lejos < 0.02) this.yP = yO;
    const top0 = this.topY(), corte = this.yP - this.alto * 0.45, alguna = this.yP < top0, saca = ESTUDIO.on ? Math.min(1, lejos * 1.5) : 0, poner = (i, x, y, e) => { _o.position.set(x, y + (y > corte ? subida : 0), 0); _o.scale.set(1, e, 1); _o.updateMatrix(); this.placas.setMatrixAt(i, _o.matrix); };
    for (let i = 0; i < this.n; i++) poner(i, 0, this.yPlaca(i), 1);
    const hay = this.hE > 1e-4; this.placas.count = this.n + (hay ? 1 : 0); if (hay) poner(this.n, 0.26 * (1 - Math.min(1, this.hE / this.hRef)), this.yExtra(), this.hE / this.alto);
    this.placas.instanceMatrix.needsUpdate = true;
    const top = top0 + (alguna ? subida : 0);
    this.tapa.position.set(0, top + 0.02, 0);
    this.vastago.position.set(0, top - 0.25, 0);
    this.pin.visible = this.yP < top0 + this.alto * 0.45;
    if (this.pin.visible) this.pin.position.set(0.12 + saca * 0.09, this.yP + (alguna ? subida : 0), 0.0);
  }
  arriba(out) { return out.set(0, this.topY() + (this.sel > 0 || this.extra ? this.subida : 0) + 0.04, 0).add(this.grupo.position); }
  ancla(out) { return out.set(0.2, this.topY() + 0.06, 0).add(this.grupo.position); }
  dispose() { this.placas.dispose(); this.geoPlaca.dispose(); this.tapa.geometry.dispose(); }
}

/* ---------- cable: segmentos rectos que se recalculan cada frame ---------- */
export class Cable {
  constructor(mats, nSeg) {
    const g = geos();
    this.grupo = new THREE.Group();
    this.seg = Array.from({ length: nSeg }, () => { const m = new THREE.Mesh(g.cilY, mats.cable); this.grupo.add(m); return m; });
    // v260: remate del cable: mosquetón, casquillo y bola de tope (crece hacia la polea)
    this.fin = fundir([
      [tuboCurvo([V3(0, -0.006, 0), V3(0.0115, 0.002, 0), V3(0.0125, 0.022, 0), V3(0.009, 0.041, 0), V3(0, 0.048, 0), V3(-0.009, 0.041, 0), V3(-0.0125, 0.022, 0), V3(-0.0115, 0.002, 0)], 0.0034, 28, 7, true), mats.acero],
      [torno([[0, 0.046], [0.0085, 0.046], [0.0085, 0.068], [0.006, 0.072], [0, 0.072]], 14, true), mats.acero],
      [new THREE.SphereGeometry(0.0185, 16, 12).translate(0, 0.086, 0), mats.goma]]);
    this.grupo.add(this.fin);
  }
  poner(puntos) {
    const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
    if (puntos[0] && puntos[1]) { d.subVectors(puntos[1], puntos[0]); this.fin.visible = d.length() > 0.14; this.fin.position.copy(puntos[0]); this.fin.quaternion.setFromUnitVectors(up, d.normalize()); }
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

/* ---------- utilería (v260: diseño de sala comercial) ---------- */
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function banco(mats, largo = 1.2, alto = 0.44, ancho = 0.29) {
  const g = new THREE.Group();
  g.add(caja(mats, 'tapiz', ancho, 0.07, largo, 0, alto - 0.035, 0, 0.028)); // el primero es siempre el acolchado
  g.add(caja(mats, 'marco', 0.075, 0.05, largo * 0.86, 0, alto - 0.105, 0, 0.01));
  const pz = [[geoCaja(ancho * 0.8, 0.012, largo * 0.95, 0.004, 1).translate(0, alto - 0.075, 0), mats.marco]];
  const zz = largo * 0.36;
  for (const z of [-zz, zz]) {
    g.add(caja(mats, 'marco', 0.07, alto - 0.13, 0.07, 0, (alto - 0.13) / 2, z, 0.01));
    g.add(caja(mats, 'marco', 0.42, 0.045, 0.07, 0, 0.0245, z, 0.01));
    for (const s of [1, -1]) { // escuadras del poste a la viga
      const e = new THREE.Shape(); e.moveTo(0, 0); e.lineTo(0.085, 0); e.lineTo(0, -0.085); e.closePath();
      pz.push([new THREE.ExtrudeGeometry(e, { depth: 0.006, bevelEnabled: false }).rotateY(z > 0 ? Math.PI / 2 : -Math.PI / 2).translate(s * 0.03 - (z > 0 ? 0.003 : -0.003), alto - 0.13, z + (z > 0 ? -0.035 : 0.035)), mats.marco]);
    }
  }
  // ruedas en un extremo y asa para moverlo en el otro
  for (const s of [1, -1]) { pz.push([torno([[0.006, -0.012], [0.028, -0.012], [0.032, -0.008], [0.032, 0.008], [0.028, 0.012], [0.006, 0.012]], 20).translate(s * 0.13, 0.034, -zz - 0.062), mats.goma]); pz.push([torno([[0, -0.0135], [0.012, -0.0135], [0.012, 0.0135], [0, 0.0135]], 14).translate(s * 0.13, 0.034, -zz - 0.062), mats.acero]); pz.push([geoCaja(0.008, 0.03, 0.06, 0.003, 1).translate(s * 0.112, 0.034, -zz - 0.04), mats.marco]); }
  pz.push([tuboCurvo([V3(-0.055, alto - 0.1, largo * 0.43), V3(-0.055, alto - 0.1, largo * 0.43 + 0.05), V3(-0.035, alto - 0.1, largo * 0.43 + 0.075), V3(0.035, alto - 0.1, largo * 0.43 + 0.075), V3(0.055, alto - 0.1, largo * 0.43 + 0.05), V3(0.055, alto - 0.1, largo * 0.43)], 0.0095, 24, 8), mats.acero]);
  g.add(fundir(pz));
  return g;
}
// yB: altura del centro de la barra apoyada en los ganchos
export function rack(mats, z, alto = 1.25, yB = 1.0945) {
  const g = new THREE.Group(), pz = [], dy = yB - 1.0945; g.userData.ganchos = { y: yB, z: z + 0.078 };
  for (const s of [1, -1]) {
    g.add(caja(mats, 'marco', 0.065, alto, 0.065, s * 0.56, alto / 2, z, 0.008));
    g.add(caja(mats, 'marco', 0.05, 0.05, 0.11, s * 0.56, 1.045 + dy, z + 0.07, 0.008)); // gancho
    pz.push([geoCaja(0.046, 0.012, 0.075, 0.004, 1).translate(s * 0.56, 1.074 + dy, z + 0.078), mats.acento], [geoCaja(0.05, 0.085, 0.014, 0.004, 1).translate(s * 0.56, 1.085 + dy, z + 0.127), mats.marco], [geoCaja(0.078, 0.11, 0.078, 0.005, 1).translate(s * 0.56, 1.05 + dy, z), mats.marco]);
    g.add(caja(mats, 'marco', 0.075, 0.045, 0.5, s * 0.56, 0.0245, z, 0.01));
  }
  g.add(caja(mats, 'marco', 1.05, 0.06, 0.06, 0, 0.36, z - 0.005, 0.01));
  g.add(fundir(pz));
  return g;
}
// polea: rueda de nylon acanalada con rodamiento, entre dos placas
export function polea(mats, r = 0.05) {
  const g = new THREE.Group(), pz = [];
  pz.push([torno([[r * 0.3, -0.0125], [r * 0.92, -0.0125], [r, -0.011], [r, -0.0085], [r * 0.84, -0.002], [r * 0.84, 0.002], [r, 0.0085], [r, 0.011], [r * 0.92, 0.0125], [r * 0.3, 0.0125]], 32), mats.goma]);
  pz.push([torno([[0, -0.0145], [r * 0.34, -0.0145], [r * 0.36, -0.012], [r * 0.36, 0.012], [r * 0.34, 0.0145], [0, 0.0145]], 22), mats.acero]);
  for (const s of [1, -1]) { const e = new THREE.Shape(); e.absarc(0, 0, r * 0.5, Math.PI, 0, false); e.lineTo(r * 0.42, r * 1.35); e.lineTo(-r * 0.42, r * 1.35); e.closePath(); pz.push([new THREE.ExtrudeGeometry(e, { depth: 0.005, bevelEnabled: false, curveSegments: 14 }).rotateY(Math.PI / 2).translate(s * 0.0185 - 0.0025, 0, 0), mats.marco]); pz.push([new THREE.CylinderGeometry(0.0085, 0.0085, 0.008, 6).rotateZ(Math.PI / 2).translate(s * 0.024, 0, 0), mats.acero]); }
  g.add(fundir(pz));
  return g;
}
export function caja(mats, mat, w, h, d, x, y, z, r = 0.01) {
  const m = new THREE.Mesh(geoCaja(w, h, d, r), mats[mat] || mat);
  m.position.set(x, y, z);
  return typeof mat === 'string' ? rematar(m, mats, mat, w, h, d, y) : m;
}
export function liberar(obj) {
  obj.traverse((o) => { if (o.geometry && !Object.values(G || {}).includes(o.geometry)) o.geometry.dispose(); });
}
