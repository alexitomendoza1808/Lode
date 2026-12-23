// cambio.cjs <avatar.glb> <pares a>b,…> : qué parte del cambio de ejercicio tarda (con CPU ×4) y perfil de las funciones más caras
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs'); const [av, pares, perfil] = process.argv.slice(2), url = 'http://localhost:8771/' + (process.env.M || 'nuevo');
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const pag = await nav.newPage({ viewport: { width: 500, height: 900 } }); pag.on('pageerror', (x) => console.log('ERROR', x.message));
  const cdp = await pag.context().newCDPSession(pag); await pag.goto(url + '/3d/preview/index.html'); await pag.waitForFunction(() => window.preparar); const reg = await pag.evaluate(() => window.__m.registro3d()), de = (c) => reg.lista.find((x) => x.clip === c);
  const L = pares.split(','), a = de(L[0]);
  await pag.evaluate((op) => window.preparar(op), { cfg: { clip: a.clip, focos: a.focos }, carga: cargaDemo(a), avatar: av, vistas: [0], ancho: 390, alto: 700, viaje: true });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: +(process.env.X || 4) });
  if (perfil) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); }
  for (const c of L.slice(1)) { const b = de(c); if (perfil) await cdp.send('Profiler.start');
    const r = await pag.evaluate(([b, k]) => { const m = window.motor, d = m._dbg; d.composer.render = () => {}; const q = []; const T = (f) => { const t = performance.now(); f(); return +(performance.now() - t).toFixed(0); }; const o = { ejercicio: T(() => m.ejercicio(b)), carga: T(() => m.carga(k)) }; for (let i = 0; i < 420; i++) q.push(T(() => m.avanzar(1 / 60))); o.max = Math.max(...q); o.enCuadro = q.indexOf(o.max); o.lentos = q.filter((x) => x > 30).length; return o; }, [b, cargaDemo(b)]);
    console.log(c, JSON.stringify(r));
    if (perfil) { const { profile: p } = await cdp.send('Profiler.stop'); const dt = p.timeDeltas, self = new Map(); p.samples.forEach((s, i) => self.set(s, (self.get(s) || 0) + dt[i])); const nod = new Map(p.nodes.map((n) => [n.id, n])); const tot = new Map(); const padre = new Map(); p.nodes.forEach((n) => (n.children || []).forEach((h) => padre.set(h, n.id)));
      for (const [id, t] of self) { const vis = new Set(); for (let k = id; k != null; k = padre.get(k)) { const n = nod.get(k), nm = n.callFrame.functionName + ':' + n.callFrame.lineNumber + ':' + n.callFrame.columnNumber; if (vis.has(nm)) continue; vis.add(nm); const e = tot.get(nm) || [0, 0]; e[0] += t; if (k === id) e[1] += t; tot.set(nm, e); } }
      [...tot].sort((x, y) => y[1][0] - x[1][0]).slice(0, 28).forEach(([n, [t, s]]) => console.log('   ', n, (t / 1000).toFixed(0) + ' ms', 'propio', (s / 1000).toFixed(0))); } }
  await nav.close(); })();
