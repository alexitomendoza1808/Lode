// interrupciones: cambia de ejercicio en mitad de la caminata en muchos momentos y mide saltos
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs'); const fs = require('fs');
const S = '__S__'; const sem = +(process.argv[2] || 1), N = +(process.argv[3] || 30), AV = process.argv[4] || 'avatar_prueba';
let r = sem * 7919; const al = () => (r = (r * 1103515245 + 12345) % 2147483648) / 2147483648;
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const pag = await nav.newPage();
  pag.on('pageerror', (x) => console.log('ERROR', x.message, (x.stack || '').split('\n').slice(1, 4).join(' ')));
  await pag.goto((process.env.URL || 'http://localhost:8767') + '/3d/preview/index.html'); await pag.waitForFunction(() => window.preparar); const reg = await pag.evaluate(() => window.__m.registro3d());
  const cl = [...new Set(reg.lista.map((x) => x.clip))], de = (c) => reg.lista.find((x) => x.clip === c), a = de(cl[0]);
  await pag.evaluate((op) => window.preparar(op), { cfg: { clip: a.clip, focos: a.focos }, carga: cargaDemo(a), avatar: '../../glb/' + AV + '.glb', vistas: [0], ancho: 120, alto: 200, viaje: true });
  for (let i = 0; i < N; i++) { const c = [0, 1, 2, 3].map(() => de(cl[Math.floor(al() * cl.length)])), t = [al() * 5.4, al() * 5.4], peso = al() < 0.4;
    const x = await pag.evaluate(([c, k, t, peso]) => { const m = window.motor, d = m._dbg; d.composer.render = () => {}; const H = d.cuerpo.H, V = d.camara.position.constructor, HU = ['Hips', 'Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot', 'LeftLeg', 'RightLeg'], cam0 = { p: null };
      m.ejercicio(c[0]); m.carga(k[0]); if (m.caminando) d.terminarViaje(); for (let j = 0; j < 20; j++) m.avanzar(0.05);
      let info = '', antV = '', ant = null, R = [0, '', 0], C = [0, 0], T = 0, ev = []; const paso = () => { m.avanzar(1 / 60); T += 1 / 60; const z = {}, dz = d.cuerpo.raiz.position.z; for (const h of HU) z[h] = H[h].getWorldPosition(new V()); const cp = d.camara.position.clone(); if (ant) { // al cambiar, el mundo se corre: se mide respecto de la cámara
          for (const h of HU) { const v = z[h].clone().sub(cp).sub(ant.z[h].clone().sub(ant.cp)).length() * 60; if (v > R[0]) { R = [v, h, T]; const q = d.viaje; if (v > 60) info = [d.cuerpo.raiz.position.z, d.cuerpo.raiz.matrixWorld.elements[14], ant.z.Hips.z, z.Hips.z, ant.cp.z, cp.z, antV].join(' | '); } } } ant = { z, cp }; const q = d.viaje; antV = q ? [q.t, q.T, q.tf, q.D, q.x0, !!q.suelto, !!q.mez, q.plan && q.plan.te0, d.cuerpo.raiz.position.z, d.cuerpo.raiz.matrixWorld.elements[14]].map((x) => typeof x === 'number' ? +x.toFixed(2) : x).join(' ') : 'sin viaje'; };
      for (let s = 1; s < 4; s++) { m.ejercicio(c[s]); m.carga(k[s]); ev.push(T.toFixed(2)); const n = s < 3 ? Math.round(t[s - 1] * 60) : 60 * 14; for (let j = 0; j < n; j++) { paso(); if (peso && j === 40) m.carga(k[s]); if (s === 3 && !m.caminando) { for (let q = 0; q < 30; q++) paso(); break; } } }
      return { info, R, ev, fin: m.caminando, T }; }, [c.map((b) => ({ clip: b.clip, focos: b.focos })), c.map(cargaDemo), t, peso]);
    console.log(`${c.map((b) => b.clip).join('>')} t ${t.map((q) => q.toFixed(2)).join(',')} ${peso ? 'peso' : ''} | v ${x.R[0].toFixed(1)} ${x.R[1]} ${x.R[2].toFixed(2)} (cambios ${x.ev.join(' ')}) total ${x.T.toFixed(1)} ${x.info}${x.fin ? ' NO TERMINA' : ''}`); }
  await nav.close(); })();
