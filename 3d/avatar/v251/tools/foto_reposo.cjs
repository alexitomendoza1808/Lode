// Primeros planos: node cerca.cjs <clip> <salida.png> <fase0..1> 'az,el,dist,ox,oy,oz;...'  (AVATAR=...)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs');
const [clip, out, faseA = '0.4', camsA = '0,10,1.2,0,1.3,0'] = process.argv.slice(2);
(async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pag = await nav.newPage({ viewport: { width: +(process.env.W||640), height: +(process.env.H||640) }, deviceScaleFactor: 1 });
  pag.on('pageerror', (x) => console.log('ERROR', x.message));
  pag.on('console', (x) => { if (x.type() === 'error' || x.type() === 'warning') console.log('consola', x.text().slice(0, 300)); });
  await pag.goto((process.env.URL || 'http://localhost:8765') + '/3d/preview/index.html');
  await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d());
  const e = reg.lista.find((x) => x.clip === clip);
  await pag.evaluate((op) => window.preparar(op), { cfg: { clip: e.clip, focos: e.focos }, carga: cargaDemo(e), avatar: process.env.AVATAR, vistas: [0], ancho: +(process.env.W||640), alto: +(process.env.H||640) });
  await pag.evaluate(([h, mr, pu]) => { window.__hueso = h; window.__marco = mr; window.__pulso = pu; }, [process.env.HUESO || 'Spine2', !!process.env.MARCO, process.env.PULSO != null ? +process.env.PULSO : null]);
  if (process.env.DQS != null) await pag.evaluate((k) => { const a = window.motor._dbg.avatar; if (a) a.mat.userData.dqs.uDQS.value = k; }, +process.env.DQS);
  const cams = camsA.split(';').map((s) => s.split(',').map(Number));
  const shots = [];
  for (let i = 0; i < cams.length; i++) {
    await pag.evaluate(([f, c]) => {
      const mo = window.motor, a = mo._dbg.act, T = a.T, tot = T.con + T.arriba + T.exc + T.abajo;
      a.accion.time = f * tot; mo.avanzar(0); for (let k = 0; k < 30; k++) mo.avanzar(0.0001);
      let [az, el, d, ox, oy, oz] = c; const cams_o = [ox, oy, oz]; let H = window.__hueso; let hb = null; if (H.startsWith('agarre')) { const v = mo._dbg.cuerpo.rig.puntoAgarre(H.slice(6)); ox += v.x; oy += v.y; oz += v.z; H = '@@'; } mo._dbg.escena.traverse((o) => { if (!hb && o.isBone && o.name.endsWith(H)) hb = o; }); if (hb) { const v = hb.getWorldPosition(hb.position.clone()); ox += v.x; oy += v.y; oz += v.z; } const cam = mo._dbg.camara, A = az * Math.PI / 180, E = el * Math.PI / 180;
      cam.clearViewOffset(); let off = new cam.position.constructor(d * Math.cos(E) * Math.sin(A), d * Math.sin(E), d * Math.cos(E) * Math.cos(A)); cam.up.set(0, 1, 0);
      if (window.__marco) { const lado = window.__hueso.slice(6) || 'Left', B = {}; mo._dbg.escena.traverse((o) => { if (o.isBone) B[o.name.replace(/^mixamorig:?/, '')] = o; }); const P = (n) => B[lado + n].getWorldPosition(new cam.position.constructor());
        const ex = P('HandIndex1').sub(P('HandPinky1')).normalize(), ey = P('HandMiddle1').sub(P('Hand')).normalize(); ey.addScaledVector(ex, -ey.dot(ex)).normalize(); const ez = ex.clone().cross(ey); const s = lado === 'Left' ? -1 : 1; ez.multiplyScalar(s);
        // marco de la mano: az=0 → desde la palma; az=180 → dorso; az=90 → a lo largo del mango; el=90 → desde la punta de los dedos
        off = ez.clone().multiplyScalar(d * Math.cos(E) * Math.cos(A)).addScaledVector(ex, d * Math.cos(E) * Math.sin(A)).addScaledVector(ey, d * Math.sin(E)); cam.up.copy(Math.abs(Math.sin(E)) > 0.9 ? ez : ey); }
      cam.position.set(ox + off.x, oy + off.y, oz + off.z); cam.lookAt(ox, oy, oz); cam.updateProjectionMatrix();
      { const sk = mo._dbg.avatar.mallas[0].skeleton; sk.pose(); mo._dbg.escena.updateMatrixWorld(true); let hb2 = null; sk.bones.forEach((b) => { if (b.name.endsWith(window.__hueso)) hb2 = b; }); const v = hb2.getWorldPosition(hb2.position.clone()); cam.position.set(v.x + cams_o[0] + off.x, v.y + cams_o[1] + off.y, v.z + cams_o[2] + off.z); cam.lookAt(v.x + cams_o[0], v.y + cams_o[1], v.z + cams_o[2]); cam.updateProjectionMatrix(); } if (window.__pulso != null) mo._dbg.piel.uPulso.value = window.__pulso; mo._dbg.composer.render();
    }, [+faseA, cams[i]]);
    const p = out.replace('.png', '_' + i + '.png'); await pag.locator('canvas').first().screenshot({ path: p }); shots.push(p);
  }
  console.log(shots.join(' '));
  await nav.close();
})().catch((x) => { console.error(x); process.exit(1); });
