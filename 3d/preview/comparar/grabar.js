const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dir = '/home/user/Lode/3d/preview/comparar', hash = process.argv[2], out = process.argv[3], angs = (process.argv[4] || '0,90,180').split(',').map(Number), R = +(process.argv[5] || 6.2), Y = +(process.argv[6] || 0.95);
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } }).listen(8767);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 720 }, deviceScaleFactor: hash.includes('|hd') ? 2 : 1 });
  p.on('pageerror', (e) => console.log('[err]', e.message));
  await p.goto('http://localhost:8767/#' + encodeURIComponent(hash)); await p.waitForFunction('window.__listo', null, { timeout: 300000 });
  console.log(JSON.stringify(await p.evaluate('window.__info')));
  for (const a of angs) { await p.evaluate(([a, r, y]) => window.__vista(a, r, y), [a, R, Y]); await p.screenshot({ path: `${out}_${a}.png` }); }
  await b.close(); srv.close();
})();
