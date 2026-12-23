// app.cjs: la app de verdad (repo en 8768) a tamaño iPhone, como creador; MODO de prueba por argumentos
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const S = '__S__';
const creador = process.env.CREADOR !== '0', dsf = +(process.env.DSF || 1), W = +(process.env.W || 390), H = +(process.env.H || 844), sexo = process.env.SEXO || 'h', tag = process.argv[2] || 'a', guion = (process.argv[3] || '').split(' ').filter(Boolean);
const EJ = (process.env.EJ || 'Press de banca|barra,Jalón al pecho|polea,Sentadilla|barra,Curl con mancuernas|mancuernas,Prensa de piernas|maquina').split(',').map((x) => { const [nombre, equipo] = x.split('|'); return { nombre, equipo, series: 3, reps: 10, unir: false }; });
(async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await nav.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dsf, isMobile: W < 700, hasTouch: W < 700, serviceWorkers: process.env.SW ? 'allow' : 'block', reducedMotion: process.env.REDUCIDO ? 'reduce' : 'no-preference' });
  const pag = await ctx.newPage(); const er = [], pedidos = [];
  pag.on('pageerror', (x) => er.push(x.message)); pag.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) er.push('consola: ' + m.text().slice(0, 200)); });
  pag.on('request', (r) => { if (/ejercicio3d|\.glb/.test(r.url())) pedidos.push(r.url().replace(/^.*8768\//, '')); });
  await ctx.route('https://lode-avisos.alexitomendoza1808.workers.dev/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await ctx.addInitScript(([creador, EJ, sexo]) => {
    if (localStorage.getItem('prueba.lista')) return; localStorage.setItem('prueba.lista', '1');
    const g = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    g('lode.perfil.v1', { sexo, edad: 30, peso: 80, altura: 178, actividad: 'mod' });
    g('lode.activa.v1', { sesion: 'prueba1', nombre: 'Prueba', rutinaId: null, inicio: Date.now() - 60000, ejercicios: EJ, idx: 0, descansoFin: null });
    if (creador) g('lode.perfil-publico.v1', { usuario: 'alejandro_mendoza', codigo: 'PRUEBA' });
    try { sessionStorage.setItem('bv', '1'); } catch (e) {}
  }, [creador, EJ, sexo]);
  await pag.goto(process.env.URL || 'http://localhost:8768/index.html'); await pag.waitForTimeout(2300);
  await pag.mouse.move(W / 2, H - 78); await pag.mouse.down(); for (let i = 1; i <= 8; i++) { await pag.mouse.move(W / 2, H - 78 - i * 70); await pag.waitForTimeout(16); } await pag.mouse.up(); await pag.waitForTimeout(1800);
  const listo = async () => { const t0 = Date.now(); while (Date.now() - t0 < 90000) { if (await pag.evaluate(() => { const m = window.__escena3d; return !!(m && m._dbg && m._dbg.cuerpo && m._dbg.cuerpo.real && m._dbg.act); })) break; await pag.waitForTimeout(500); } await pag.waitForTimeout(3000); };
  const foto = async (n) => { await pag.screenshot({ path: `${S}/app/${tag}_${n}.png` }); };
  const est = () => pag.evaluate(() => { const m = window.__escena3d, d = m && m._dbg; return { clip: d && d.act && d.act.cfg.clip, viaje: d && d.viaje ? +d.viaje.t.toFixed(2) + '/' + (d.viaje.T || 0).toFixed(2) : null, carga: m && m.estado && m.estado() ? m.estado().etiqueta : null, panel: !document.getElementById('e3dPanel').hidden || undefined }; });
  for (const g of guion) {
    const [op, ...ar] = g.split(':'), a = op === 'js' ? ar.join(':') : ar.join(':').replace(/_/g, ' '); // en js el espacio se escribe /**/
    try {
      if (op === 'toca' || op === 'clic' || op === 'js') { /* «~» = espacio */ }
      if (op === 'reanudar') { await pag.evaluate(() => { document.getElementById('tabEntrenar').click(); const b = document.getElementById('btnReanudar'); if (!b.disabled) b.click(); }); await listo(); }
      else if (op === 'sig') await pag.evaluate(() => document.getElementById('btnVivoSiguiente').click());
      else if (op === 'ant') await pag.evaluate(() => document.getElementById('btnVivoAnterior').click());
      else if (op === 'clic') await pag.evaluate((q) => { const x = document.querySelector(q); if (!x) throw new Error('no está ' + q); x.click(); }, a);
      else if (op === 'tecla') for (const k of a.split(' ')) { await pag.keyboard.press(k); await pag.waitForTimeout(150); }
      else if (op === 'toca') await pag.locator(a).first().click({ timeout: 5000 });
      else if (op === 'dedo') { const p = await pag.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, a); if (W < 700) await pag.touchscreen.tap(...p); else await pag.mouse.click(...p); } // toque real en su posición de ese momento (aunque se mueva)
      else if (op === 'recarga') { await pag.reload(); await pag.waitForTimeout(3000); }
      else if (op === 'espera') await new Promise((r) => setTimeout(r, +a * 1000));
      else if (op === 'fin') { const t0 = Date.now(); while (Date.now() - t0 < 120000 && await pag.evaluate(() => !!window.__escena3d._dbg.viaje)) await pag.waitForTimeout(300); }
      else if (op === 'listo') await listo();
      else if (op === 'foto') await foto(a);
      else if (op === 'video') { // video:segundos → cuadros a 24 por segundo con reloj simulado (sin depender de la velocidad del equipo)
        const dir = `${S}/app/v_${tag}`; require('fs').mkdirSync(dir, { recursive: true });
        if (global.nv === undefined) { global.nv = 0; await pag.clock.install({ time: new Date() }); await pag.clock.pauseAt(new Date(Date.now() + 1500)); await pag.evaluate(() => { const m = window.__escena3d; m.pausar(true); m.pausar(false); }); }
        for (let i = 0; i < a * 24; i++) { await pag.clock.fastForward(1000 / 24); await pag.screenshot({ path: `${dir}/${String(global.nv++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 90 }); } }
      else if (op === 'tab') await pag.evaluate((t) => { document.getElementById(t).click(); }, a);
      else if (op === 'js') console.log('js', JSON.stringify(await pag.evaluate(a)));
      else console.log('?', op);
    } catch (e) { console.log('FALLO', g, e.message.split('\n')[0]); }
    if (op !== 'espera') console.log(g, JSON.stringify(await est().catch((e) => e.message)), er.length ? 'ERRORES ' + er.length : '');
  }
  console.log('pageerror', er.length, [...new Set(er)].slice(0, 6)); console.log('pedidos', [...new Set(pedidos)].join(' '));
  await nav.close();
})();
