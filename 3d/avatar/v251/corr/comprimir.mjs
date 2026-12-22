import fs from 'fs'; import { MeshoptEncoder } from '../gt/node_modules/meshoptimizer/index.js';
const [j, raw, out] = process.argv.slice(2); await MeshoptEncoder.ready; const r = JSON.parse(fs.readFileSync(j)), d = new Uint8Array(fs.readFileSync(raw)); let o = 0; const p = [];
r.flujos = r.flujos.map(([n, s]) => { const b = MeshoptEncoder.encodeVertexBuffer(d.subarray(o, o + n * s), n, s); o += n * s; p.push(b); return [n, s, b.length]; });
const J = Buffer.from(JSON.stringify(r)), pad = Buffer.alloc((4 - (J.length % 4)) % 4, 32), c = Buffer.alloc(8); c.write('LODC', 0); c.writeUInt32LE(J.length + pad.length, 4); fs.writeFileSync(out, Buffer.concat([c, J, pad, ...p])); console.log(out, Math.round(fs.statSync(out).size / 1024), 'KB');
