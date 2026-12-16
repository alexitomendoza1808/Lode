// Primeros planos: node cerca.cjs <clip> <salida.png> <fase0..1> 'az,el,dist,ox,oy,oz;...'  (AVATAR=...)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const { cargaDemo } = require('/home/user/lode/3d/preview/carga.cjs');
const [clip, out, faseA = '0.4', camsA = '0,10,1.2,0,1.3,0'] = process.argv.slice(2);
(async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pag = await nav.newPage({ viewport: { width: 640, height: 640 }, deviceScaleFactor: 1 });
  pag.on('pageerror', (x) => console.log('ERROR', x.message));
  pag.on('console', (x) => { if (x.type() === 'error' || x.type() === 'warning') console.log('consola', x.text().slice(0, 300)); });
  await pag.goto('http://localhost:8765/3d/preview/index.html');
  await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d());
  const e = reg.lista.find((x) => x.clip === clip);
  await pag.evaluate((op) => window.preparar(op), { cfg: { clip: e.clip, focos: e.focos }, carga: cargaDemo(e), avatar: process.env.AVATAR, vistas: [0], ancho: 640, alto: 640 });
  await pag.evaluate((h) => { window.__hueso = h; }, process.env.HUESO || 'Spine2');
  const cams = camsA.split(';').map((s) => s.split(',').map(Number));
  const shots = [];
  for (let i = 0; i < cams.length; i++) {
    await pag.evaluate(([f, c]) => {
      const mo = window.motor, a = mo._dbg.act, T = a.T, tot = T.con + T.arriba + T.exc + T.abajo;
      a.accion.time = f * tot; mo.avanzar(0); for (let k = 0; k < 30; k++) mo.avanzar(0.0001);
      let [az, el, d, ox, oy, oz] = c; const H = window.__hueso; let hb = null; mo._dbg.escena.traverse((o) => { if (!hb && o.isBone && o.name.endsWith(H)) hb = o; }); if (hb) { const v = hb.getWorldPosition(hb.position.clone()); ox += v.x; oy += v.y; oz += v.z; } const cam = mo._dbg.camara, A = az * Math.PI / 180, E = el * Math.PI / 180;
      cam.clearViewOffset(); cam.position.set(ox + d * Math.cos(E) * Math.sin(A), oy + d * Math.sin(E), oz + d * Math.cos(E) * Math.cos(A)); cam.lookAt(ox, oy, oz); cam.updateProjectionMatrix();
      mo._dbg.composer.render();
    }, [+faseA, cams[i]]);
    const p = out.replace('.png', '_' + i + '.png'); await pag.locator('canvas').first().screenshot({ path: p }); shots.push(p);
  }
  console.log(shots.join(' '));
  await nav.close();
})().catch((x) => { console.error(x); process.exit(1); });
