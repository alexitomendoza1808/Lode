// multi.cjs <carpeta> "clip:fase:hueso:az,el,dist …" : muchas casillas con una sola página (PARTE=i/n). hueso «-» = origen del suelo
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs');
const fs = require('fs'); const [out, lista] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const [PI, PN] = (process.env.PARTE || '0/1').split('/').map(Number), W = +(process.env.W || 380), H = +(process.env.H || 440);
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const pag = await nav.newPage({ viewport: { width: 800, height: 800 } });
  pag.on('pageerror', (x) => console.log('ERROR', x.message)); pag.on('console', (x) => { if (x.type() === 'error') console.log('consola', x.text().slice(0, 200)); });
  await pag.goto(process.env.URL + '/3d/preview/index.html'); await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d()); let prim = true;
  const C = lista.trim().split(/\s+/).map((s, i) => { const [cl, f, h, c, ids] = s.split(':'); return { i, ids: ids ? ids.split(',').map(Number) : null, cl, f: +f, h, c: c.split(',').map(Number) }; }).filter((x) => x.i % PN === PI);
  for (const q of C) { const e = reg.lista.find((x) => x.clip === q.cl); if (!e) { console.log('no existe', q.cl); continue; }
    if (prim) { await pag.evaluate((op) => window.preparar(op), { cfg: { clip: e.clip, focos: process.env.NEUTRO ? [] : e.focos }, carga: cargaDemo(e), avatar: process.env.AVATAR, vistas: [0], ancho: W, alto: H }); prim = false; await pag.addStyleTag({ content: '.e3d-etiqueta, .e3d-tira { display: none !important; }' }); }
    else await pag.evaluate(([c, k]) => { const m = window.motor; m.ejercicio(c); m.carga(k); }, [{ clip: e.clip, focos: process.env.NEUTRO ? [] : e.focos }, cargaDemo(e)]);
    await pag.evaluate(([f, h, c, todo, ids]) => { const mo = window.motor, d = mo._dbg; for (let i = 0; i < 12; i++) mo.avanzar(0.12); mo.fase(f); mo.avanzar(0.0001); let hb = null; if (h !== '-') d.escena.traverse((o) => { if (!hb && o.isBone && o.name.endsWith(h)) hb = o; });
      const cam = d.camara, V = cam.position.constructor, o = hb ? hb.getWorldPosition(new V()) : new V(0, 0, 0), [az, el, di, ox = 0, oy = 0, oz = 0] = c, A = az * Math.PI / 180, E = el * Math.PI / 180; o.x += ox; o.y += oy; o.z += oz;
      cam.clearViewOffset(); cam.position.set(o.x + di * Math.cos(E) * Math.sin(A), o.y + di * Math.sin(E), o.z + di * Math.cos(E) * Math.cos(A)); cam.lookAt(o); cam.updateProjectionMatrix(); if (todo) d.piel.uInt.value.fill(1, 1); if (ids) { d.piel.uInt.value.fill(0); ids.forEach((k) => { d.piel.uInt.value[k] = 1; }); } d.composer.render(); }, [q.f, q.h, q.c, !!process.env.TODO, q.ids]);
    await pag.locator('canvas').first().screenshot({ path: `${out}/c_${q.i}.png` }); }
  await nav.close(); })().catch((x) => { console.error(x); process.exit(1); });
