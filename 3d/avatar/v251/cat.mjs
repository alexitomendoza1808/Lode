import * as THREE from 'three';
import { MAQUINAS, taller, materialSala } from '__LODE__/3d/src/gimnasio.js';
window.pinta = (nombres, W, H, az, el, cols) => {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); const fil = Math.ceil(nombres.length / cols); r.setSize(W * cols, H * fil); document.body.append(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.5; r.setScissorTest(true); const tri = {};
  const { u, mat } = materialSala(); u.uFondo.value.setRGB(0.05, 0.055, 0.07); u.uNie.value.set(50, 90); u.uLuz.value = 2.2; u.uDis.value = 0;
  nombres.forEach((n, i) => { const e = new THREE.Scene(); e.background = new THREE.Color(0x15171d); const t = taller(); t.en(0, 0, 0); MAQUINAS[n](t); const g = t.fin(); tri[n] = g.attributes.position.count / 3; g.computeBoundingBox(); const b = g.boundingBox; tri[n] += ' x' + b.min.x.toFixed(2) + '..' + b.max.x.toFixed(2) + ' z' + b.min.z.toFixed(2) + '..' + b.max.z.toFixed(2) + ' y' + b.min.y.toFixed(2) + '..' + b.max.y.toFixed(2);
    e.add(new THREE.Mesh(g, mat)); const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x20232c })); p.position.y = -0.001; e.add(p);
    const c = new THREE.PerspectiveCamera(30, W / H, 0.1, 100), A = az * Math.PI / 180, E = el * Math.PI / 180, R = 5.2; c.position.set(R * Math.cos(E) * Math.sin(A), 1 + R * Math.sin(E), R * Math.cos(E) * Math.cos(A)); c.lookAt(0, 0.95, 0); const x = (i % cols) * W, y = (fil - 1 - Math.floor(i / cols)) * H; r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.render(e, c); });
  return tri; };
window.nombres = Object.keys(MAQUINAS);
