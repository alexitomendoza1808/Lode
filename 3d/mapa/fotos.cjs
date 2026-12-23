// fotos.cjs <hombre|mujer> : imágenes del mapa en reposo, sacadas del propio visor con el cuerpo de assets/3d/mapa_<cuerpo>.bin
//   mapa-<cuerpo>.webp (se ve mientras llega el 3D) · assets/3d/mapa_<cuerpo>_luz3.webp y _zonas.png (mapa en 2D, sin WebGL)
//   _luz3.webp lleva tres imágenes, una encima de otra: cuánta luz de color recibe cada punto, el cuerpo en grafito que la rodea
//   y cuánto de ese cuerpo se sigue viendo debajo de la luz (blanco = todo)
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
    const foto = (p, ids) => { // lienzo con todos los músculos a esa intensidad, en rojo puro: el rojo trae la luz y el verde solo el cuerpo
      const c = document.createElement('canvas'); c.style.cssText = 'width:880px;height:933px;display:block'; document.body.append(c);
      const V = LodeMapa3D.crear(c, M, { pesos: new Float32Array(32).fill(p), color: [255, 0, 0], quieto: true, captura: true, sinHalo: true, escala: ids ? 2 : 1 });
      V._.foto(0); V._.foto(0);
      const k = document.createElement('canvas'), x = k.getContext('2d');
      if (ids) {
        const i = V._.ids(); k.width = i.w; k.height = i.h; const im = x.createImageData(i.w, i.h);
        for (let y = 0; y < i.h; y++) for (let q = 0; q < i.w; q++) { const a = (y * i.w + q) * 4, z = ((i.h - 1 - y) * i.w + q) * 4; im.data[a] = im.data[a + 1] = im.data[a + 2] = i.px[z]; im.data[a + 3] = 255; }
        x.putImageData(im, 0, 0);
      } else { k.width = c.width; k.height = c.height; x.drawImage(c, 0, 0); }
      V.parar(); c.remove(); return k;
    };
    const url = (k, tipo, cal) => k.toDataURL(tipo, cal).split(',')[1], datos = (k) => k.getContext('2d').getImageData(0, 0, k.width, k.height);
    const L = datos(foto(1)), G = datos(foto(.0005)), k = document.createElement('canvas'), w = k.width = L.width, h = L.height; k.height = h * 3;
    const x = k.getContext('2d'), im = x.createImageData(w, h * 3);
    for (let i = 0; i < w * h; i++) {
      const p = i * 4, q = (i + w * h) * 4, luz = Math.sqrt(Math.max(0, (L.data[p] / 255) ** 2 - (L.data[p + 1] / 255) ** 2)) * 255;
      im.data[p] = im.data[p + 1] = im.data[p + 2] = luz; im.data[p + 3] = 255;
      for (let j = 0; j < 4; j++) im.data[q + j] = G.data[p + j];
      const t = q + w * h * 4; im.data[t] = im.data[t + 1] = im.data[t + 2] = Math.min(1, (L.data[p + 1] + 2) / (G.data[p + 1] + 2)) * 255; im.data[t + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return { base: url(foto(0), 'image/webp', .82), luz: url(k, 'image/webp', .8), zonas: url(foto(0, true), 'image/png') };
  }, quien);
  for (const [k, f] of [['base', `mapa-${quien}.webp`], ['luz', `assets/3d/mapa_${quien}_luz3.webp`], ['zonas', `assets/3d/mapa_${quien}_zonas.png`]]) { const d = Buffer.from(o[k], 'base64'); fs.writeFileSync(path.join(R, f), d); console.log(f, d.length); }
  await b.close(); s.close();
})();
