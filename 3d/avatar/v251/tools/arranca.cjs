// arranca.cjs <url> : ms en crear la escena entera (motor, avatar y gimnasio), 3 veces
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs');
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const r = [];
  for (let i = 0; i < 3; i++) { const pag = await nav.newPage({ viewport: { width: 500, height: 800 } }); await pag.goto(process.argv[2] + '/3d/preview/index.html'); await pag.waitForFunction(() => window.preparar); const reg = await pag.evaluate(() => window.__m.registro3d()), a = reg.lista.find((x) => x.clip === 'curlBarra');
    r.push(await pag.evaluate(async (op) => { const t = performance.now(); await window.preparar(op); return Math.round(performance.now() - t); }, { cfg: { clip: a.clip, focos: a.focos }, carga: cargaDemo(a), avatar: '../../glb/avatar_prueba.glb', vistas: [0], ancho: 390, alto: 700 })); await pag.close(); }
  console.log(process.argv[2], r.join(' ')); await nav.close(); })();
