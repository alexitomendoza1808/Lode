// fotos.cjs <hombre|mujer> : imágenes del mapa en reposo, sacadas del propio visor con el cuerpo de assets/3d/mapa_<cuerpo>.bin
//   mapa-<cuerpo>.webp (se ve mientras llega el 3D) · assets/3d/mapa_<cuerpo>_luz.webp y _zonas.png (mapa en 2D, sin WebGL)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', '..'), quien = process.argv[2] || 'hombre';
(async () => {
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x').pathname;
    if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><body style="margin:0"><script src="/mapa3d.js"></script>'); }
    const a = path.join(R, u); if (!a.startsWith(R) || !fs.existsSync(a)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', a.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); fs.createReadStream(a).pipe(r);
  }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 880, height: 933 }, deviceScaleFactor: 1 });
  pg.on('pageerror', (e) => console.log('ERR', e.message));
  await pg.goto('http://localhost:' + s.address().port + '/');
  const o = await pg.evaluate(async (quien) => {
    const M = await LodeMapa3D.cargar('/assets/3d/mapa_' + quien + '.bin');
    const foto = (p, tipo, cal, ids) => {
      const c = document.createElement('canvas'); c.style.cssText = 'width:880px;height:933px;display:block'; document.body.append(c);
      const V = LodeMapa3D.crear(c, M, { pesos: new Float32Array(32).fill(p), color: [255, 255, 255], quieto: true, captura: true, sinHalo: true, escala: ids ? 2 : 1 });
      V._.foto(0); V._.foto(0);
      let d;
      if (ids) {
        const i = V._.ids(), k = document.createElement('canvas'); k.width = i.w; k.height = i.h; const x = k.getContext('2d'), im = x.createImageData(i.w, i.h);
        for (let y = 0; y < i.h; y++) for (let q = 0; q < i.w; q++) { const a = (y * i.w + q) * 4, z = ((i.h - 1 - y) * i.w + q) * 4; im.data[a] = im.data[a + 1] = im.data[a + 2] = i.px[z]; im.data[a + 3] = 255; }
        x.putImageData(im, 0, 0); d = k.toDataURL('image/png');
      } else d = c.toDataURL(tipo, cal);
      V.parar(); c.remove(); return d.split(',')[1];
    };
    return { base: foto(0, 'image/webp', .82), luz: foto(1, 'image/webp', .8), zonas: foto(0, '', 0, true) };
  }, quien);
  for (const [k, f] of [['base', `mapa-${quien}.webp`], ['luz', `assets/3d/mapa_${quien}_luz.webp`], ['zonas', `assets/3d/mapa_${quien}_zonas.png`]]) { const d = Buffer.from(o[k], 'base64'); fs.writeFileSync(path.join(R, f), d); console.log(f, d.length); }
  await b.close(); s.close();
})();
