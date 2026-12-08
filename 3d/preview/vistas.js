const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dir = process.argv[2], out = process.argv[3], angs = (process.argv[4] || '0,90,180').split(',').map(Number), foco = +(process.argv[5] ?? -1);
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } }).listen(8766);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 720 }, deviceScaleFactor: (process.env.HASH||'').includes('hd') ? 2 : 1 });
  p.on('pageerror', (e) => console.log('[err]', e.message));
  await p.goto('http://localhost:8766/' + (process.env.HASH || '')); await p.waitForFunction('window.__listo', null, { timeout: 120000 });
  fs.mkdirSync(out, { recursive: true });
  for (const a of angs) { await p.evaluate(([a, f, r, y]) => window.__vista(a, 1.2, f, r, y), [a, foco, +(process.env.R || 4.3), +(process.env.Y || 0.98)]); await p.screenshot({ path: `${out}/v${a}.png` }); }
  await b.close(); srv.close();
})();
