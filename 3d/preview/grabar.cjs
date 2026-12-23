// LODE · graba las vistas previas del 3D: cada ejercicio en un video 2×2 con sus 4 ángulos a la vez (lado, frente,
// atrás, arriba), una repetición completa con su tempo real y el peso de ejemplo del registro (para revisar sin instalar nada).
// Uso (desde la raíz del repo, con un servidor estático en $URL, por defecto http://localhost:8765):
//   node 3d/preview/grabar.cjs <carpeta de salida> [fps] [repeticiones]
//   SOLO=clip1,clip2 · GRUPO=piernas · DESDE=n (número en la galería)
// Necesita playwright (Chromium) y ffmpeg. Salida por ejercicio: <id>.mp4, <id>.jpg (póster) y lista.json.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { cargaDemo } = require('./carga.cjs');
const [out = 'previas', fpsArg = '12', repArg = '1'] = process.argv.slice(2);
const URL = process.env.URL || 'http://localhost:8765';
const FPS = +fpsArg;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pag0 = await nav.newPage();
  await pag0.goto(URL + '/3d/preview/index.html');
  await pag0.waitForFunction(() => window.preparar);
  const reg = await pag0.evaluate(() => window.__m.registro3d());
  await pag0.close();
  let lista = reg.lista;
  if (process.env.SOLO) { const s = process.env.SOLO.split(','); lista = lista.filter((e) => s.includes(e.clip) || s.includes(String(e.num))); }
  if (process.env.GRUPO) lista = lista.filter((e) => e.grupo === process.env.GRUPO);
  // un video por clip (los nombres que comparten movimiento usan el mismo video)
  const vistos = new Set();
  lista = lista.filter((e) => (vistos.has(e.clip) ? false : vistos.add(e.clip)));
  if (process.env.SALTAR) lista = lista.filter((e) => !fs.existsSync(path.join(out, e.clip + '.mp4'))); // reanudar sin repetir
  for (const e of lista) {
    const t0 = Date.now();
    const pag = await nav.newPage({ viewport: { width: 720, height: 720 }, deviceScaleFactor: 1 });
    pag.on('pageerror', (x) => console.log('ERROR', e.clip, x.message));
    pag.on('console', (x) => { if (x.type() === 'error') console.log('consola', e.clip, x.text()); });
    await pag.goto(URL + '/3d/preview/index.html');
    await pag.waitForFunction(() => window.preparar);
    const carga = cargaDemo(e);
    await pag.evaluate((op) => window.preparar(op), { cfg: { clip: e.clip, focos: e.focos }, carga, avatar: process.env.AVATAR || '../../assets/3d/avatar_prueba.glb', vistas: [0, 1, 2, 3] });
    const dir = path.join(out, e.clip + '_cuadros'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    const dur = await pag.evaluate(() => window.motor._dbg.act.T).then((T) => (T.con + T.arriba + T.exc + T.abajo) * (T.ciclo || 1)); // ciclo: varias repeticiones encadenadas (zancadas caminando)
    const n = Math.round(dur * FPS * +repArg);
    // arranca abajo (estirado), justo antes de la concéntrica
    await pag.evaluate(() => { for (const mo of window.motores) { const a = mo._dbg.act; a.accion.time = a.T.ciclo ? 0 : a.T.con + a.T.arriba + a.T.exc + a.T.abajo * 0.6; mo.avanzar(0); } });
    for (let i = 0; i < n; i++) {
      await pag.evaluate((dt) => window.avanzarTodos(dt), 1 / FPS);
      await pag.locator('#rejilla').screenshot({ path: path.join(dir, String(i).padStart(4, '0') + '.png') });
    }
    await pag.close();
    const mp4 = path.join(out, e.clip + '.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-vf', 'scale=720:720', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-preset', 'slow', '-movflags', '+faststart', mp4]);
    // póster: el momento de máxima contracción
    const pico = Math.min(n - 1, Math.round(n * 0.38));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, String(pico).padStart(4, '0') + '.png'), '-vf', 'scale=360:360', '-q:v', '5', path.join(out, e.clip + '.jpg')]);
    if (!process.env.GUARDAR_CUADROS) fs.rmSync(dir, { recursive: true, force: true });
    console.log(e.num, e.clip, carga.etiqueta, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  }
  fs.writeFileSync(path.join(out, 'lista.json'), JSON.stringify(reg.lista, null, 1));
  await nav.close();
})().catch((x) => { console.error(x); process.exit(1); });
