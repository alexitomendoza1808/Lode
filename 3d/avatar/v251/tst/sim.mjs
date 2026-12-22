import { andar } from './marcha.bundle.mjs';
const M = { muslo: 0.44, tibia: 0.43, cadera: { x: 0.09, y: -0.05, z: 0 }, mujer: false }; const C = { M, yPie: 0.95, postura: (o) => o, brazoLibre: () => 0, pieSuelo: (o) => ({ tobillo: { x: o.x, y: 0.085 + o.h, z: o.z } }) };
const rec = (a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n + Math.sin(Math.PI * i / n) * 0.5, a[1] + (b[1] - a[1]) * i / n]);
const pies = (x, z, y) => ({ L: { x: x + 0.1 * Math.cos(y), z: z - 0.1 * Math.sin(y), yaw: y }, R: { x: x - 0.1 * Math.cos(y), z: z + 0.1 * Math.sin(y), yaw: y } });
for (const [n, a, b, y0, y1] of [['recto', [0, -3], [0, 0.5], 0, 0], ['vuelta al salir', [0, 3], [0, -0.5], 0, Math.PI], ['vuelta al salir y al llegar', [0, 3], [0, -0.5], 0, 0], ['corto', [0, 0], [0.3, 1], 0, 0], ['largo', [0, 0], [0, 6], 1, 0]]) {
  const W = andar(C, rec(a, b), { yaw0: y0, yaw1: y1, f0: pies(a[0], a[1], y0), f1: pies(b[0], b[1], y1), suelo: () => 0 });
  console.log(n, 'largo', W.largo.toFixed(2), 'Tw', W.Tw.toFixed(2), 'pasos', W.pasos.length, 'Tp', (W.pasos[1].t - W.pasos[0].t).toFixed(2)); console.log('  v ', Array.from({ length: 24 }, (_, i) => W.vel(W.Tw * i / 23).toFixed(2)).join(' ')); console.log('  yaw', Array.from({ length: 24 }, (_, i) => (W.rumbo(W.Tw * i / 23) * 57.3).toFixed(0)).join(' ')); console.log('  zanc', W.pasos.map((p) => p.d.toFixed(2)).join(' '));
}
