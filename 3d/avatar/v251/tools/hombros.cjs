// LODE · agarre que pide la spec, por fase: AVATAR=… URL=… node tools/agarre.cjs <clip> <p0> <p1> <n>
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs');
const [clip, p0, p1, n] = process.argv.slice(2);
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const pag = await nav.newPage();
  await pag.goto(process.env.URL + '/3d/preview/index.html'); await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d()); const e = reg.lista.find((x) => x.clip === clip);
  await pag.evaluate((op) => window.preparar(op), { cfg: { clip, focos: [] }, carga: cargaDemo(e), avatar: process.env.AVATAR, vistas: [0], ancho: 200, alto: 200 });
  const r = await pag.evaluate(([a, b, n]) => { const d = window.motor._dbg.act.def, o = []; for (let i = 0; i <= n; i++) { const p = a + (b - a) * i / n, A = d.A(p), g = d.agarres(p), f = (v) => [v.x, v.y, v.z].map((x) => +x.toFixed(3)); o.push(JSON.stringify({ p, L: f(A.hombro.L), R: f(A.hombro.R), gL: f(g.L.grip), gR: f(g.R.grip), dL: +A.hombro.L.distanceTo(g.L.grip).toFixed(3), dR: +A.hombro.R.distanceTo(g.R.grip).toFixed(3), alc: d.M.alc(160) })); } return o; }, [+p0, +p1, +n]);
  for (const x of r) console.log(x); await nav.close(); })();
