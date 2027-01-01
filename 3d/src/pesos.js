// v254 · Cambiar el peso tocando el equipo en la animación: qué equipo se ha tocado, la cámara que se acerca a él y la pila
// de placas numerada. Todo lo de esta función vive aquí; main.js solo la llama desde el bucle, la cámara y la API.
import * as THREE from 'three';
import { fase } from './ejercicios.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GR = 180 / Math.PI;

// k: { escena, camara, mats, act(), cuerpo(), cam, lienzo, tam() → [W, H], libre() → { fh, asp } }
export function crearPesos(k) {
  let zoom = null, vel = 1, marcas = null;
  const barraDe = (o) => ({ x0: o.carga.x0, fin: o.carga.fin, r: Math.max(0.05, ...o.carga.lista.filter((v) => !v.sale).map((v) => v.d / 2)) });
  const local = (g, x, y, z) => V(x, y, z).applyMatrix4(g.matrixWorld);
  const eje = (g) => V(1, 0, 0).transformDirection(g.matrixWorld);

  /* --- medidas en pantalla (px dentro del lienzo) --- */
  function aPx(p) { const [W, H] = k.tam(), q = p.clone().project(k.camara); return { x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H, z: q.z }; }
  function pxPorM(p) { const [, H] = k.tam(); return H / (2 * Math.tan(k.camara.fov / GR / 2) * Math.max(0.1, p.distanceTo(k.camara.position))); }
  function aSegmento(x, y, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L)) : 0;
    return Math.hypot(x - a.x - dx * t, y - a.y - dy * t);
  }
  // piezas tocables: tramos [desde, hasta, radio en metros]
  function piezas() {
    const act = k.act(); if (!act) return [];
    const eq = act.eq, o = eq.obj;
    if (!o) return [];
    if (eq.tipo === 'barra') {
      const b = barraDe(o), g = o.grupo, l = [1, -1].map((s) => [local(g, s * b.x0, 0, 0), local(g, s * b.fin, 0, 0), b.r]);
      if (!(act.def.eq && act.def.eq.cuernos)) l.push([local(g, -b.x0, 0, 0), local(g, b.x0, 0, 0), 0.03]);
      return l;
    }
    if (eq.tipo === 'pila') { const p = o.grupo.position; return [[V(p.x, o.base, p.z), V(p.x, o.topY() + 0.05 + o.subida, p.z), 0.17]]; }
    if (eq.tipo === 'disco') { const c = local(o.grupo, 0, 0, 0); return [[c, c, o.r || 0.2]]; }
    if (eq.tipo === 'mancuerna') return (eq.manc ? eq.manc.map((m) => m.o) : [o]).map((m) => [local(m.grupo, -0.16, m.alto ? m.alto * 0.6 : 0, 0), local(m.grupo, 0.16, m.alto ? m.alto * 0.6 : 0, 0), 0.09]);
    return [];
  }
  // ¿el punto (px del lienzo) toca el equipo? El dedo tiene al menos 26 px de margen
  function tocar(x, y) {
    return piezas().some(([a, b, r]) => { const A = aPx(a), B = aPx(b); return A.z < 1 && B.z < 1 && aSegmento(x, y, A, B) <= Math.max(26, r * pxPorM(a) + 8); });
  }
  // el punto del equipo más a la vista, para la pista «Toca la barra»
  const cerca = () => { const l = piezas(); let m = null, d = 1e9; for (const q of l.slice(0, 2)) { const e = q[0].distanceTo(k.camara.position); if (e < d) { d = e; m = q; } } return m; };
  function ancla() {
    const m = cerca(); if (!m) return null;
    const c = aPx(m[0].clone().lerp(m[1], 0.5)); return { x: c.x, y: c.y, r: m[2] * pxPorM(m[0]) };
  }

  /* --- cámara --- */
  const dirDe = (d) => { d.normalize(); return { az: Math.atan2(d.x, d.z) * GR, el: Math.asin(Math.max(-1, Math.min(1, d.y))) * GR }; };
  // de varias direcciones, la que deja ver el equipo sin el cuerpo ni la máquina por delante
  const HUESOS = ['Head', 'Spine2', 'Hips', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'];
  function despejada(centro, dirs, dist, blancos, estorban) {
    const act = k.act(), H = k.cuerpo().H, cuerpo = HUESOS.map((h) => H[h]).filter(Boolean).map((b) => b.getWorldPosition(V(0, 0, 0))).concat(estorban || []);
    const obst = [act.props, ...(act.eq.partes || []).map((p) => p.obj)].filter(Boolean), ray = new THREE.Raycaster(); ray.layers.enableAll();
    let mejor = dirs[0], nota = -1e9;
    dirs.forEach((d, i) => {
      const u = d.clone().normalize(), cam = centro.clone().addScaledVector(u, dist);
      let n = -i * 0.05;
      for (const b of blancos) {
        const v = cam.clone().sub(b), L = v.length(); v.normalize();
        const seg = new THREE.Line3(b, cam);
        for (const h of cuerpo) { const q = seg.closestPointToPoint(h, true, V(0, 0, 0)), e = q.distanceTo(h); if (e < 0.24) n -= (0.24 - e) * 4 / blancos.length; }
        ray.set(b.clone().addScaledVector(v, 0.12), v); ray.far = L - 0.12;
        if (ray.intersectObjects(obst, true).length) n -= 1.5 / blancos.length;
      }
      if (cam.y < 0.15) n -= 3;
      if (n > nota) { nota = n; mejor = d; }
    });
    return mejor;
  }
  // distancia para que quepan medio ancho y medio alto (m) en el hueco libre de la pantalla
  function dist(mw, mh, fondo) { const l = k.libre(), tv = Math.tan(k.camara.fov / GR / 2) * l.fh * 0.97; return Math.max(mh / tv, mw / (tv * l.asp)) * (zoom.aire || 1) + (fondo || 0); }
  function encuadrar() {
    const act = k.act(), eq = act.eq, o = eq.obj, z = zoom;
    if (eq.tipo === 'pila') {
      const alto = o.topY() - o.base, c = V(o.grupo.position.x, o.base + alto / 2 + 0.02, o.grupo.position.z), mh = alto / 2 + 0.035, d = dist(0.24, mh, 0.08);
      if (!z.dir) z.dir = despejada(c, [V(0.14, 0.07, 1), V(-0.14, 0.07, 1), V(0.14, 0.07, -1), V(-0.14, 0.07, -1), V(0.8, 0.12, 1), V(-0.8, 0.12, 1), V(0.8, 0.12, -1), V(-0.8, 0.12, -1)], 1.5, [[0, 0], [0, 0.2], [0, -0.2], [0.1, 0.1], [-0.1, 0.1], [0.1, -0.1], [-0.1, -0.1], [0.1, -0.25], [-0.1, -0.25]].map(([a, b]) => c.clone().add(V(a, b, 0))));
      return { ...dirDe(z.dir.clone()), obj: c, dist: d };
    }
    if (eq.tipo === 'barra') {
      const g = o.grupo, b = barraDe(o), e = eje(g), c0 = local(g, 0, 0, 0);
      if (!z.lado) z.lado = V(0, 0, 0).subVectors(k.camara.position, c0).dot(e) >= 0 ? 1 : -1;
      const c = local(g, z.lado * (b.x0 + 0.1), 0, 0), R = Math.max(0.2, b.r), d = dist(R * 0.75 + 0.14, R + 0.05, 0.15);
      if (!z.dir) {
        const h = V(0, 0, 0).crossVectors(e, V(0, 1, 0)); if (h.lengthSq() < 0.05) h.set(0, 0, 1); h.normalize();
        const fuera = e.clone().multiplyScalar(z.lado), mk = (a, n) => fuera.clone().multiplyScalar(a).addScaledVector(h, n).add(V(0, 0.28, 0));
        const s = V(0, 0, 0).subVectors(k.camara.position, c0).dot(h) >= 0 ? 1 : -1;
        z.dir = despejada(c, [mk(0.8, s * 0.7), mk(0.8, -s * 0.7), mk(1, s * 0.35), mk(1, -s * 0.35), mk(1, 0), mk(0.45, s), mk(0.45, -s)], 1.4, [c, ...[1, -1].flatMap((q) => [c.clone().addScaledVector(h, q * R * 0.7), c.clone().addScaledVector(e, q * 0.12), c.clone().add(V(0, q * R * 0.7, 0))])]);
      }
      return { ...dirDe(z.dir.clone()), obj: c, dist: d };
    }
    // mancuerna, pesa rusa o disco: la que está más cerca de la cámara, casi desde donde ya se miraba
    if (!z.o) z.o = eq.manc ? eq.manc.map((m) => m.o).sort((a, b) => a.grupo.position.distanceTo(k.camara.position) - b.grupo.position.distanceTo(k.camara.position))[0] : o;
    const g = z.o.grupo, c = local(g, 0, z.o.alto ? z.o.alto * 0.5 : 0, 0), R = z.o.alto ? 0.22 : eq.tipo === 'disco' ? (o.r || 0.2) + 0.04 : 0.2;
    if (!z.dir) {
      // en tres cuartos: se ven la cara del disco y el largo del mango, por fuera del cuerpo y sin la otra mancuerna delante
      const e = eje(g), v = V(0, 0, 0).subVectors(k.camara.position, c).normalize(), otras = (eq.manc || []).filter((m) => m.o !== z.o).map((m) => local(m.o.grupo, 0, 0, 0));
      const h = V(0, 0, 0).crossVectors(e, V(0, 1, 0)); if (h.lengthSq() < 0.05) h.set(v.x, 0, v.z); h.normalize();
      const cad = k.cuerpo().H.Hips.getWorldPosition(V(0, 0, 0)), s = V(0, 0, 0).subVectors(c, cad).dot(e) >= 0 ? 1 : -1, t = v.dot(h) >= 0 ? 1 : -1;
      const mk = (a, b) => h.clone().multiplyScalar(a * t).addScaledVector(e, s * b).add(V(0, 0.2, 0));
      z.dir = despejada(c, [mk(0.85, 0.6), mk(-0.85, 0.6), mk(0.95, -0.35), mk(-0.95, -0.35), mk(0.4, 1), mk(-0.4, 1), v.clone()], 1, [c], otras);
    }
    return { ...dirDe(z.dir.clone()), obj: c, dist: dist(R, R, 0.1) };
  }

  /* --- la pila de cerca: número en cada placa, placas elegidas en azul y el pasador en la cara que se ve --- */
  function crearMarcas(o) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = (o.n + 1) * 48; // una fila más: el hueco de la placa a medida
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const cara = new THREE.Mesh(new THREE.PlaneGeometry(0.32, (o.n + 1) * o.alto), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false }));
    const pin = new THREE.Group(), vara = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.034, 14).rotateX(Math.PI / 2), k.mats.acero), pomo = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.022, 24).rotateX(Math.PI / 2), k.mats.pin);
    vara.position.z = 0.012; pomo.position.z = 0.034; pin.add(vara, pomo);
    const fondo = new THREE.Mesh(new THREE.BoxGeometry(0.306, 1, 0.12), k.mats.cable); // tapa las rendijas entre placas
    cara.renderOrder = 20; // v290: los números van encima de todo (asiento, cuerpo o marco delante no los tapan)
    const g = new THREE.Group(); g.add(cara, pin, fondo); g.position.copy(o.grupo.position); k.escena.add(g);
    return { o, g, cv, tex, cara, pin, clave: '', fondo };
  }
  function pintarMarcas(m, sel) {
    const x = m.cv.getContext('2d'), h = 48, f = new Intl.NumberFormat('es', { maximumFractionDigits: 2 });
    x.clearRect(0, 0, m.cv.width, m.cv.height);
    const o = m.o, paso = o.paso || zoom.paso, fila = (y) => (o.base + (o.n + 1) * o.alto - y) / o.alto * h;
    for (let i = 0; i < o.n; i++) {
      const on = i < sel, y = fila(o.yPlaca(i)), ult = i === sel - 1 && !o.extra;
      const t = f.format(paso * (i + 1));
      x.font = (ult ? '800 40px' : '700 36px') + ' -apple-system, "SF Pro Display", "Segoe UI", system-ui, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'left';
      // v290: cada número sobre una pastilla oscura, para que se lea igual con luz fuerte, placas azules o visto de lado
      const w = x.measureText(t).width; x.fillStyle = on ? 'rgba(8,30,70,.7)' : 'rgba(6,8,12,.66)'; x.beginPath(); x.roundRect ? x.roundRect(22, y - 21, w + 24, 42, 12) : x.rect(22, y - 21, w + 24, 42); x.fill();
      x.fillStyle = on ? '#ffffff' : 'rgba(232,237,246,.94)';
      x.fillText(t, 34, y + 1);
      x.fillStyle = on ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.8)'; x.beginPath(); x.arc(256, y, 9, 0, 7); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 2; x.stroke();
    }
    if (o.extra && o.hE > 0.3 * o.hObj) { // la placa a medida: el total a la izquierda y lo que pesa ella a la derecha
      const y = fila(o.yExtra()), a = Math.min(34, o.hE / o.alto * h * 0.92); x.font = '800 ' + a + 'px -apple-system, "SF Pro Display", "Segoe UI", system-ui, sans-serif';
      const pon = (t, px, der) => { const w = x.measureText(t).width; x.textAlign = der ? 'right' : 'left'; x.fillStyle = '#b9cbe2'; x.fillRect(der ? px - w - 8 : px - 8, y - a * 0.46, w + 16, a * 0.92); x.fillStyle = '#0b1420'; x.fillText(t, px, y + 1); };
      pon(f.format(Math.round((paso * sel + o.extra) * 1000) / 1000), 34); pon('+' + f.format(o.extra), 478, true);
    }
    m.tex.needsUpdate = true;
    o.tenir(sel);
  }
  function quitarMarcas() {
    if (!marcas) return;
    const m = marcas; marcas = null;
    m.g.removeFromParent(); m.tex.dispose(); m.g.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); m.cara.material.dispose();
    m.o.tenir();
    m.o.pin.scale.set(0.09, 0.006, 0.006);
  }

  return {
    tocar, ancla,
    get activo() { return !!zoom; },
    get vel() { return vel; },
    enfocar(op) { if (!k.act() || !piezas().length) return false; zoom = Object.assign({ paso: 5 }, op); return true; },
    paso(v) { if (zoom) zoom.paso = v; },
    soltar() { const h = !!zoom; zoom = null; quitarMarcas(); return h; },
    toma() { return zoom && k.act() ? encuadrar() : null; },
    // la repetición se detiene mientras eliges el peso; en la polea, primero baja la pila para que todas las placas estén juntas
    ritmo(dt) {
      let obj = 1;
      if (zoom) { const a = k.act(); obj = a.eq.tipo === 'pila' && fase(a.accion.time, a.T).p > 0.004 ? 2.6 : 0; if (a.eq.tipo === 'pila' && !obj) vel = 0; }
      vel += (obj - vel) * (1 - Math.exp(-dt * 7)); if (Math.abs(obj - vel) < 0.01) vel = obj;
      return vel;
    },
    actualizar(dt) {
      const act = k.act();
      if (!zoom || !act || act.eq.tipo !== 'pila') return;
      const o = act.eq.obj;
      if (!marcas || marcas.o !== o) { quitarMarcas(); marcas = crearMarcas(o); }
      const m = marcas, junta = o.subida < 0.004, s = k.camara.position.z >= o.grupo.position.z ? 1 : -1;
      const clave = [o.sel, o.extra, o.paso || zoom.paso, Math.round(o.hE / o.alto * 24)].join(); if (m.clave !== clave) { m.clave = clave; pintarMarcas(m, o.sel); }
      m.g.rotation.y = s > 0 ? 0 : Math.PI;
      const gp = o.grupo.position, yaw = Math.atan2(k.camara.position.x - gp.x, k.camara.position.z - gp.z) - m.g.rotation.y, rel = Math.atan2(Math.sin(yaw), Math.cos(yaw)), gi = Math.max(-1.2, Math.min(1.2, rel));
      m.fondo.visible = junta; m.fondo.scale.y = o.topY() - o.base - 0.006; m.fondo.position.y = o.base + m.fondo.scale.y / 2;
      m.cara.rotation.y = gi; m.cara.position.set(Math.sin(gi) * 0.0765, o.base + (o.n + 1) * o.alto / 2, Math.cos(gi) * 0.0765);
      m.cara.material.opacity += ((junta ? 1 : 0) - m.cara.material.opacity) * (1 - Math.exp(-dt * 9));
      const y = o.pin.visible ? o.pin.position.y : o.yP, saca = Math.min(1, Math.abs(o.yPin() - o.yP) / o.alto * 1.5);
      m.pin.visible = o.sel > 0 || o.extra > 0; m.pin.position.set(0, y, 0.075 + saca * 0.05);
      o.pin.scale.setScalar(0.0001); // el pasador pequeño de lejos se cambia por el de la cara
    },
    // placa bajo el dedo: 1…n (cuántas se levantan); 0 por encima de la primera; 'igual' sobre la placa a medida; null fuera de la pila
    placa(x, y, arrastrando) {
      const act = k.act(); if (!zoom || !act || act.eq.tipo !== 'pila') return null;
      const o = act.eq.obj, p = o.grupo.position, s = k.camara.position.z >= p.z ? 1 : -1;
      const en = (y0) => aPx(V(p.x, y0, p.z + s * 0.075)), f = (i) => en(o.yPlaca(i));
      const a = f(0), b = f(o.n - 1), esc = pxPorM(p), i = (y - a.y) / ((b.y - a.y) / (o.n - 1));
      if (!arrastrando && (Math.abs(x - (a.x + b.x) / 2) > 0.16 * esc + 34 || i < -2.6 || i > o.n + 0.8)) return null;
      if (i < -0.5) return 0;
      let m = 0, d = 1e9; for (let j = 0; j < o.n; j++) { const e = Math.abs(f(j).y - y); if (e < d) { d = e; m = j + 1; } }
      return o.extra && !arrastrando && Math.abs(en(o.yExtra()).y - y) < d ? 'igual' : m;
    }
  };
}
