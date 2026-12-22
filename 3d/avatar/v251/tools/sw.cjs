// actualización de la publicada a la nueva con service worker, y después sin conexión
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { execSync } = require('child_process'); const S = '__S__';
(async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route('https://lode-avisos.alexitomendoza1808.workers.dev/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await ctx.addInitScript(() => { if (localStorage.getItem('pr')) return; localStorage.setItem('pr', '1'); const g = (k, v) => localStorage.setItem(k, JSON.stringify(v)); g('lode.perfil-publico.v1', { usuario: 'alejandro_mendoza', codigo: 'PRUEBA' });
    g('lode.activa.v1', { sesion: 'p', nombre: 'Prueba', rutinaId: null, inicio: Date.now(), ejercicios: [{ nombre: 'Press de banca', equipo: 'barra', series: 3, reps: 10, unir: false }, { nombre: 'Curl con barra', equipo: 'barra', series: 3, reps: 10, unir: false }], idx: 0, descansoFin: null }); });
  const er = []; let pag;
  const abrir = async (n) => { if (pag) await pag.close(); pag = await ctx.newPage(); pag.on('pageerror', (x) => er.push(n + ': ' + x.message)); await pag.goto('http://localhost:8770/index.html'); await pag.waitForTimeout(4000);
    const v = await pag.evaluate(async () => ({ version: typeof VERSION_APP !== 'undefined' ? VERSION_APP : (document.documentElement.innerHTML.match(/VERSION_APP = '(v\d+)'/) || [])[1], sw: !!navigator.serviceWorker.controller, caches: await caches.keys() })); console.log(n, JSON.stringify(v)); };
  const entreno = async (n) => { await pag.evaluate(() => { document.getElementById('tabEntrenar').click(); document.getElementById('btnReanudar').click(); }); const t0 = Date.now(); let r; while (Date.now() - t0 < 60000) { r = await pag.evaluate(() => { const m = window.__escena3d; return m && m._dbg && m._dbg.act ? { clip: m._dbg.act.cfg.clip, real: m._dbg.cuerpo.real } : null; }); if (r && r.real) break; await pag.waitForTimeout(500); }
    console.log(n, 'motor', JSON.stringify(r), await pag.evaluate(() => performance.getEntriesByType('resource').map((x) => x.name).filter((x) => /ejercicio3d|\.glb/.test(x)).map((x) => x.split('/').pop()).join(' ')), JSON.stringify(await pag.evaluate(async () => { const o = []; for (const k of await caches.keys()) for (const q of await (await caches.open(k)).keys()) if (/ejercicio3d|glb/.test(q.url)) o.push(k + ':' + q.url.split('/').pop()); return o; }))); };
  await abrir('publicada, 1'); await abrir('publicada, 2'); await entreno('publicada');
  execSync(`ln -sfn __LODE__ ${S}/sitio`);
  await abrir('tras publicar, 1'); await pag.waitForTimeout(3000); await abrir('tras publicar, 2'); await entreno('nueva');
  await ctx.setOffline(true); await abrir('sin conexión'); await entreno('sin conexión');
  await pag.evaluate(() => document.getElementById('btnVivoSiguiente').click()); await pag.waitForTimeout(1500); console.log('camina sin conexión', await pag.evaluate(() => window.__escena3d.caminando));
  console.log('pageerror', er.length, er.slice(0, 5)); await nav.close();
})();
