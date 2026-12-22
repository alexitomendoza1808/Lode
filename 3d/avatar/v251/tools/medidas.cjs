// LODE · medidas del rig (M) de un avatar: URL=… AVATAR=… node tools/medidas.cjs
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs');
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const pag = await nav.newPage();
  await pag.goto(process.env.URL + '/3d/preview/index.html'); await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d()); const e = reg.lista[0];
  await pag.evaluate((op) => window.preparar(op), { cfg: { clip: e.clip, focos: [] }, carga: cargaDemo(e), avatar: process.env.AVATAR, vistas: [0], ancho: 100, alto: 100 });
  console.log(JSON.stringify(await pag.evaluate(() => { const M = window.motor._dbg.act.def.M, o = {}; for (const k in M) if (typeof M[k] === 'number') o[k] = +M[k].toFixed(4); return o; }))); await nav.close(); })();
