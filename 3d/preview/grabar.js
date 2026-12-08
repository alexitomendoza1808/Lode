const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dir = process.argv[2], out = process.argv[3], N = +process.argv[4] || 1, fps = +process.argv[5] || 12, t0 = +(process.argv[6] || 0);
const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } }).listen(8765);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 720 } });
  p.on('console', (m) => console.log('[c]', m.text())); p.on('pageerror', (e) => console.log('[err]', e.message));
  await p.goto('http://localhost:8765/'); await p.waitForFunction('window.__listo', null, { timeout: 120000 });
  console.log(JSON.stringify(await p.evaluate('window.__info')));
  fs.mkdirSync(out, { recursive: true });
  for (let i = 0; i < N; i++) { await p.evaluate((t) => window.__cuadro(t), t0 + i / fps); await p.screenshot({ path: `${out}/f${String(i).padStart(4, '0')}.png` }); }
  await b.close(); srv.close();
})();
