// LODE · hojas de contacto para el repaso a ojo: AVATAR=… URL=… node tools/hojas.cjs <carpeta> [clip1,clip2…]
// por ejercicio: lado (inicio y final) y frente (inicio y final), con la cámara de la app. Una imagen por clip: <carpeta>/<clip>_<n>.png
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs');
const fs = require('fs'); const [out, solo] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const [PI, PN] = (process.env.PARTE || '0/1').split('/').map(Number), W = +(process.env.W || 190), H = +(process.env.H || 240);
const TOMAS = JSON.parse(process.env.TOMAS || '[[0,0],[0,1],[1,0],[1,1]]');
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const pag = await nav.newPage({ viewport: { width: 800, height: 800 } });
  pag.on('pageerror', (x) => console.log('ERROR', x.message));
  await pag.goto(process.env.URL + '/3d/preview/index.html'); await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d()); const v = new Set(); let L = reg.lista.filter((e) => !v.has(e.clip) && v.add(e.clip)); fs.writeFileSync(out + '/lista.json', JSON.stringify(L));
  if (solo) L = L.filter((e) => solo.split(',').includes(e.clip)); L = L.filter((_, i) => i % PN === PI);
  await pag.evaluate((op) => window.preparar(op), { cfg: { clip: L[0].clip, focos: L[0].focos }, carga: cargaDemo(L[0]), avatar: process.env.AVATAR, vistas: [0], ancho: W, alto: H });
  await pag.addStyleTag({ content: '.e3d-etiqueta, .e3d-tira { display: none !important; }' });
  for (const e of L) { await pag.evaluate(([c, k]) => { const m = window.motor; m.ejercicio(c); m.carga(k); for (let i = 0; i < 25; i++) m._dbg.act && 0; }, [{ clip: e.clip, focos: e.focos }, cargaDemo(e)]);
    let va = -1; for (const [n, [vi, p]] of TOMAS.entries()) { await pag.evaluate(([vi, p, nueva]) => { const m = window.motor; if (nueva) { m.vista(vi); for (let i = 0; i < 14; i++) m.avanzar(0.12); } m.fase(p); m.avanzar(0.0001); }, [vi, p, vi !== va]); va = vi; await pag.locator('canvas').first().screenshot({ path: `${out}/${e.clip}_${n}.png` }); }
    console.log(e.clip); }
  await nav.close(); })().catch((x) => { console.error(x); process.exit(1); });
