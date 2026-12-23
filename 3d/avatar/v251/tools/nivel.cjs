// nivel.cjs : calidad automática con un reloj de mentira (cada teléfono tarda «ms» por cuadro según el nivel)
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const url = 'http://localhost:8771/rapido';
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const pag = await nav.newPage({ viewport: { width: 500, height: 900 } }); pag.on('pageerror', (x) => console.log('ERROR', x.message));
  await pag.goto(url + '/3d/preview/index.html'); await pag.waitForFunction(() => window.__m);
  for (const [nom, costo, ini, seg, tirones] of [['rápido (60)', [12, 11, 10, 9, 8, 7, 6], null, 60, 1], ['medio', [30, 26, 20, 15, 12, 10, 8], null, 240, 1], ['medio, 2ª vez', [30, 26, 20, 15, 12, 10, 8], 3, 120, 1], ['lento', [80, 72, 60, 52, 44, 36, 28], null, 120, 1], ['muy lento', [160, 150, 130, 120, 110, 90, 70], null, 120, 0], ['ahorro de batería (30)', [33, 33, 33, 33, 33, 33, 33], null, 120, 1]]) {
    const r = await pag.evaluate(([costo, ini, seg, tirones]) => new Promise((ok) => {
      const c = document.createElement('div'); c.style.cssText = 'width:200px;height:300px;position:relative'; document.body.append(c); const log = [], guarda = []; let T = 1e6, cb = null; const raf0 = window.requestAnimationFrame, pn = performance.now; performance.now = () => T; window.requestAnimationFrame = (f) => { cb = f; return 1; };
      const m = window.__m.crearMotor(c, { avatar: null, nivel: ini == null ? undefined : ini, alNivel: (n) => guarda.push(n) }); m._dbg.composer.render = () => {}; m.ejercicio({ clip: Object.keys(m._dbg.defs)[0], focos: [] }); const f0 = T; let nv = m.info().nivel; log.push('0s:n' + nv); let k = 0;
      while (T - f0 < seg * 1000 && cb) { const f = cb; cb = null; const n = m.info().nivel; let ms = Math.max(16.7, Math.ceil(costo[n] / 16.7 - 0.02) * 16.7); if (tirones && ++k % 600 === 0) ms += 450; T += ms; f(T); if (m.info().nivel !== nv) { nv = m.info().nivel; log.push(((T - f0) / 1000).toFixed(0) + 's:n' + nv); } }
      performance.now = pn; window.requestAnimationFrame = raf0; m.destruir(); c.remove(); ok(log.join(' ') + '  | guarda: ' + guarda.join()); }), [costo, ini, seg, tirones]);
    console.log(nom, '→', r); }
  await nav.close(); })();
