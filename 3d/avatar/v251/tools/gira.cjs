// gira.cjs: como sala.cjs pero solo mueve la cámara entre cuadros (la postura avanza sin pintar)
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs'); const S = '__S__';
const [tag, puerto, lista, cols] = process.argv.slice(2); const W = +(process.env.W || 300), H = +(process.env.H || 420), fs = require('fs'); fs.mkdirSync(`${S}/tmp/s_${tag}`, { recursive: true });
(async () => { const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const pag = await nav.newPage({ viewport: { width: 800, height: 800 } });
  pag.on('pageerror', (x) => console.log('ERROR', x.message)); pag.on('console', (x) => { if (x.type() === 'error') console.log('consola', x.text().slice(0, 300)); });
  await pag.goto(`http://localhost:${puerto}/3d/preview/index.html`); await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d()); let ult = null, i = 0; const n = lista.trim().split(/\s+/).length;
  for (const s of lista.trim().split(/\s+/)) { const [cl, sz, c] = s.split(':'), e = reg.lista.find((x) => x.clip === cl); if (!e) { console.log('no existe', cl); continue; }
    if (!ult) { await pag.evaluate((op) => window.preparar(op), { cfg: { clip: e.clip, focos: e.focos }, carga: cargaDemo(e), avatar: '../../glb/avatar_prueba.glb', vistas: [0], ancho: W, alto: H }); await pag.addStyleTag({ content: '.e3d-etiqueta, .e3d-tira { display: none !important; }' }); await pag.waitForFunction(() => window.motor._dbg.gim, null, { timeout: 20000 }); }
    else if (ult !== cl) await pag.evaluate(([c, k]) => { const m = window.motor; m.ejercicio(c); m.carga(k); }, [{ clip: e.clip, focos: e.focos }, cargaDemo(e)]);
    ult = cl;
    await pag.evaluate(([sz, c, fuera]) => { const mo = window.motor, d = mo._dbg; const R = d.composer.render; d.composer.render = () => {}; if (!window.yaG) { window.yaG = 1; for (let i = 0; i < 40; i++) mo.avanzar(0.12); } mo.fase(0.5 - 0.5 * Math.cos(c[0] * Math.PI / 60)); mo.avanzar(0.0001); d.composer.render = R; d.gim.ver(1); d.gim.grupo.position.z = sz;
      const cam = d.camara, V = cam.position.constructor, [az, el, di, y = 1] = c, A = az * Math.PI / 180, E = el * Math.PI / 180, o = new V(0, y, 0);
      if (fuera) { d.cuerpo.raiz.visible = false; if (d.act.props) d.act.props.visible = false; d.escena.traverse((x) => { if (x.isMesh && !x.userData.sala) { let p = x, s = false; while (p) { if (p === d.gim.grupo) s = true; p = p.parent; } if (!s) x.visible = false; } }); }
      const f = d.escena.fog; f.near = Math.max(5.5, di + 2.2) + 1.5; f.far = Math.max(12, di + 8.7) + 13; d.gim.ambiente(f, di, fuera === 2 ? 1.6 : 1);
      cam.clearViewOffset(); cam.position.set(di * Math.cos(E) * Math.sin(A), y + di * Math.sin(E), di * Math.cos(E) * Math.cos(A)); cam.lookAt(o); cam.updateProjectionMatrix(); d.composer.render(); }, [+sz, c.split(',').map(Number), +(process.env.FUERA || 0)]);
    await pag.locator('canvas').first().screenshot({ path: `${S}/tmp/s_${tag}/c_${i++}.png` }); }
  await nav.close();
  require('child_process').execFileSync(`${S}/bpyenv/bin/python`, ['-c', `
import sys; from PIL import Image
t,c,n=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); F=[Image.open(f'${S}/tmp/s_{t}/c_{i}.png').convert('RGB') for i in range(n)]; w,h=F[0].size; o=Image.new('RGB',(w*c,h*((n+c-1)//c))); [o.paste(f,((i%c)*w,(i//c)*h)) for i,f in enumerate(F)]; o.save(f'${S}/tmp/{t}.jpg',quality=92)`, tag, cols, String(i)]); })().catch((x) => { console.error(x.message); process.exit(1); });
