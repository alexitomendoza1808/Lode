// ritmo2.cjs <motor viejo|nuevo> <avatar.glb> : cálculo y pintado por cuadro, por nivel de calidad y con CPU ×4 más lenta
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs'); const [cual, av] = process.argv.slice(2), url = 'http://localhost:8771/' + cual;
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] }); const pag = await nav.newPage({ viewport: { width: 500, height: 900 } }); pag.on('pageerror', (x) => console.log('ERROR', x.message));
  const cdp = await pag.context().newCDPSession(pag);
  await pag.goto(url + '/3d/preview/index.html'); await pag.waitForFunction(() => window.preparar); const reg = await pag.evaluate(() => window.__m.registro3d()), de = (c) => reg.lista.find((x) => x.clip === c), a = de('sentadilla'), b = de('pressBanca');
  const t0 = Date.now(); await pag.evaluate((op) => window.preparar(op), { cfg: { clip: a.clip, focos: a.focos }, carga: cargaDemo(a), avatar: av, vistas: [0], ancho: 390, alto: 700, viaje: true }); const prep = Date.now() - t0;
  const mide = (niv, pinta, n) => pag.evaluate(([niv, pinta, n]) => { const m = window.motor, d = m._dbg, gl = d.renderer.getContext(), px = new Uint8Array(4); if (niv != null) m.nivel(niv); const r0 = window.__r0 = window.__r0 || d.composer.render; d.composer.render = pinta ? r0 : () => {}; const q = []; for (let i = 0; i < n; i++) { const t = performance.now(); m.avanzar(1 / 60); if (pinta) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); q.push(performance.now() - t); } q.sort((x, y) => x - y); const f = m.info(); return { p50: +q[n >> 1].toFixed(2), p95: +q[Math.floor(n * .95)].toFixed(2), tri: f.triangulos, llam: f.llamadas, geo: f.geometrias, tex: f.texturas }; }, [niv, pinta, n]);
  const o = { prep };
  o.calc = await mide(0, false, 150);
  for (const nv of [0, 2, 3, 5]) o['pinta' + nv] = await mide(nv, true, 10);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); o.calcX4 = await mide(0, false, 60);
  o.cambio = await pag.evaluate(([b, k]) => { const m = window.motor; const t = performance.now(); m.ejercicio(b); m.carga(k); m.avanzar(1 / 60); const u = performance.now() - t; for (let i = 0; i < 40; i++) m.avanzar(1 / 60); return +u.toFixed(0); }, [b, cargaDemo(b)]);
  o.caminaX4 = await mide(0, false, 60); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); o.caminaPinta0 = await mide(0, true, 10); o.caminaPinta3 = await mide(3, true, 10);
  o.js = await pag.evaluate(() => performance.memory && +(performance.memory.usedJSHeapSize / 1048576).toFixed(0));
  console.log(cual, av.split('/').pop()); for (const k in o) console.log('  ' + k, JSON.stringify(o[k]));
  await nav.close(); })();
