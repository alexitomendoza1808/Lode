// LODE · agarre que pide la spec, por fase: AVATAR=… URL=… node tools/agarre.cjs <clip> <p0> <p1> <n>
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs');
const [clip, p0, p1, n] = process.argv.slice(2);
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const pag = await nav.newPage();
  await pag.goto(process.env.URL + '/3d/preview/index.html'); await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d()); const e = reg.lista.find((x) => x.clip === clip);
  await pag.evaluate((op) => window.preparar(op), { cfg: { clip, focos: [] }, carga: cargaDemo(e), avatar: process.env.AVATAR, vistas: [0], ancho: 200, alto: 200 });
  const r = await pag.evaluate(([a, b, n]) => { const d = window.motor._dbg.act.def, o = []; for (let i = 0; i <= n; i++) { const p = a + (b - a) * i / n, g = d.agarres(p).L; o.push([p, g.grip.x, g.grip.y, g.grip.z, g.polo.x, g.polo.y, g.polo.z]); } return o; }, [+p0, +p1, +n]);
  let q = null; for (const x of r) { console.log(x[0].toFixed(4), x.slice(1, 4).map((v) => (v * 1000).toFixed(1)).join(' '), 'polo', x.slice(4).map((v) => v.toFixed(3)).join(' '), q ? 'paso ' + (Math.hypot(x[1] - q[1], x[2] - q[2], x[3] - q[3]) * 1000).toFixed(2) : ''); q = x; } await nav.close(); })();
