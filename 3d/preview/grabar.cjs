// LODE · graba las vistas previas del 3D: cada ejercicio desde sus 4 ángulos, en MP4 y GIF (para revisar sin instalar nada).
// Uso (desde la raíz del repo, con un servidor estático en $URL, por defecto http://localhost:8765):
//   node 3d/preview/grabar.cjs <carpeta de salida> [maniqui|real] [segundos por vista] [fps]
// Necesita playwright (Chromium) y ffmpeg.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const [out = 'previas', modo = 'real', segArg = '3.6', fpsArg = '20'] = process.argv.slice(2);
const URL = process.env.URL || 'http://localhost:8765';
const SEG = +segArg, FPS = +fpsArg;
const EJ = [
  { id: 'press-banca', cfg: { clip: 'pressBanca', focos: [{ m: ['pecho_sup', 'pecho_med', 'pecho_inf'], t: 'Pecho', c: '#ff4d6d' }] },
    carga: { tipo: 'barra', unidad: 'kg', discos: [20, 5], etiqueta: '25 kg × lado · 70 kg total' } },
  { id: 'remo-mancuerna', cfg: { clip: 'remoMancuerna', focos: [{ m: ['dorsal'], t: 'Dorsales', c: '#39ff7a' }] },
    carga: { tipo: 'mancuerna', kg: 22.5, etiqueta: '22.5 kg por mano · 45 kg total' } },
  { id: 'jalon-pecho', cfg: { clip: 'jalonPecho', focos: [{ m: ['dorsal'], t: 'Dorsales', c: '#39ff7a' }] },
    carga: { tipo: 'pila', sel: 9, etiqueta: 'Pin en la placa 9 · 45 kg' } }
].filter((e) => !process.env.SOLO || process.env.SOLO.split(',').includes(e.id));
const VISTAS = ['lado', 'frente', 'atras', 'arriba'];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const e of EJ) {
    const pag = await nav.newPage({ viewport: { width: 480, height: 480 }, deviceScaleFactor: 1 });
    pag.on('pageerror', (x) => console.log('ERROR', x.message));
    pag.on('console', (x) => { if (x.type() === 'warning' || x.type() === 'error') console.log('consola', x.text()); });
    await pag.goto(URL + '/3d/preview/index.html');
    await pag.waitForFunction(() => window.preparar);
    const real = await pag.evaluate((op) => window.preparar(op), { cfg: e.cfg, carga: e.carga, avatar: modo === 'real' ? '../../assets/3d/avatar.glb' : null });
    if (modo === 'real' && !real) throw new Error('no cargó el avatar');
    const dir = path.join(out, e.id + '_cuadros'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    let k = 0;
    for (let v = 0; v < VISTAS.length; v++) {
      await pag.evaluate((v) => { window.motor.vista(v); for (let i = 0; i < 40; i++) window.motor.avanzar(0.05); }, v); // la cámara llega a su sitio
      for (let i = 0; i < SEG * FPS; i++) {
        await pag.evaluate((dt) => window.motor.avanzar(dt), 1 / FPS);
        await pag.locator('#esc').screenshot({ path: path.join(dir, String(k++).padStart(4, '0') + '.png') });
      }
    }
    const info = await pag.evaluate(() => ({ estado: window.motor.estado(), info: window.motor.info() }));
    console.log(e.id, JSON.stringify(info.estado), (info.info.triangulos / 1000).toFixed(0) + 'k tri', info.info.llamadas + ' llamadas');
    await pag.close();
    const mp4 = path.join(out, e.id + '.mp4'), gif = path.join(out, e.id + '.gif');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', mp4]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-vf', 'fps=15,scale=360:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', gif]);
    // hoja de contacto: 4 vistas × 3 momentos
    const n = SEG * FPS, sel = [];
    for (let v = 0; v < 4; v++) for (const f of [0.08, 0.4, 0.7]) sel.push(path.join(dir, String(Math.floor(v * n + f * n)).padStart(4, '0') + '.png'));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...sel.flatMap((s) => ['-i', s]), '-filter_complex', sel.map((_, i) => `[${i}]scale=240:240[s${i}]`).join(';') + ';' + sel.map((_, i) => `[s${i}]`).join('') + 'xstack=inputs=12:layout=' + Array.from({ length: 12 }, (_, i) => `${(i % 3) * 240}_${Math.floor(i / 3) * 240}`).join('|'), '-frames:v', '1', path.join(out, e.id + '_hoja.png')]);
    if (!process.env.GUARDAR_CUADROS) fs.rmSync(dir, { recursive: true, force: true });
  }
  await nav.close();
})().catch((x) => { console.error(x); process.exit(1); });
