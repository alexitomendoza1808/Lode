// Curva de la barra y del antebrazo a lo largo de un clip: node salto.cjs <clip> [n]  (AVATAR=)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs');
const [clip, nA = '360'] = process.argv.slice(2);
(async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pag = await nav.newPage({ viewport: { width: 200, height: 200 } });
  pag.on('pageerror', (x) => console.log('ERROR', x.message));
  await pag.goto((process.env.URL || 'http://localhost:8766') + '/3d/preview/index.html');
  await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d());
  const e = reg.lista.find((x) => x.clip === clip);
  await pag.evaluate((op) => window.preparar(op), { cfg: { clip: e.clip, focos: e.focos }, carga: cargaDemo(e), avatar: process.env.AVATAR, vistas: [0], ancho: 200, alto: 200 });
  const r = await pag.evaluate(([N, L]) => {
    const mo = window.motor, a = mo._dbg.act, T = a.T, tot = T.con + T.arriba + T.exc + T.abajo, H = mo._dbg.cuerpo.H || mo._dbg.cuerpo.rig.H, out = [];
    const P = (n) => { const m = H[n].matrixWorld.elements; return [m[12], m[13], m[14]]; };
    for (let i = 0; i <= N; i++) { a.accion.time = i / N * tot * .9999; mo.avanzar(0); mo.avanzar(0.0001); out.push([i / N, ...P(L+'ForeArm'), ...P(L+'Hand'), ...P(L+'Arm')]); }
    const emp = a.emp ? [...a.emp.entries()].sort((x, y) => x[0] - y[0]).map(([k, v]) => [k, v && [v.x, v.y, v.z]]) : [];
    const L2 = L === 'Left' ? 'L' : 'R'; if (a.empM && a.empM[L2]) emp.push(...[...a.empM[L2].entries()].sort((x, y) => x[0] - y[0]).map(([k, v]) => [k, v && [v.x, v.y, v.z]]));
    return { out, emp };
  }, [+nA, process.env.LADO || 'Left']);
  let prev; const f = (x) => (x * 1000).toFixed(1);
  for (const q of r.out) { if (prev) { const d = Math.hypot(q[1] - prev[1], q[2] - prev[2], q[3] - prev[3]), h = Math.hypot(q[4] - prev[4], q[5] - prev[5], q[6] - prev[6]); if (q[0] >= +(process.env.D||0) && q[0] < +(process.env.F||.36)) console.log(q[0].toFixed(4), 'codo', f(d), 'mano', f(h), 'pos', q.slice(4,7).map(f).join(' '), 'dist', f(Math.hypot(q[4]-q[7],q[5]-q[8],q[6]-q[9])), 'largo', f(Math.hypot(q[1]-q[7],q[2]-q[8],q[3]-q[9])+Math.hypot(q[1]-q[4],q[2]-q[5],q[3]-q[6]))); } prev = q; }
  let pe; for (const [k, v] of r.emp) { if (v) { console.log('emp', k, v.map(f).join(' '), pe ? f(Math.hypot(v[0] - pe[0], v[1] - pe[1], v[2] - pe[2])) : ''); } pe = v; }
  await nav.close();
})().catch((x) => { console.error(x); process.exit(1); });
