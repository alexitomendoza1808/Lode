// Pruebas del worker de LODE con node:sqlite como D1 (sin red, sin Cloudflare).
//   node --experimental-sqlite servidor/pruebas/worker.pruebas.mjs
// Cubren el threat modeling de la auditoría: escalada, validación/SQLi, Content-Length,
// invisibles, fuga de metadatos, bloqueo optimista, rotación de código y ronda resiliente.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const esquema = readFileSync(join(aqui, '..', 'migraciones', '0001_esquema.sql'), 'utf8');
const worker = (await import('../worker.js')).default;

// ---- D1 simulado sobre node:sqlite ----
function nuevaDB() {
  const db = new DatabaseSync(':memory:');
  db.exec(esquema);
  const ejecutar = (sql, params) => {
    if (/^\s*(SELECT|WITH)\b/i.test(sql) || /\bRETURNING\b/i.test(sql)) return { results: db.prepare(sql).all(...params), meta: { changes: 0 } };
    const r = db.prepare(sql).run(...params);
    return { results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  };
  const stmt = (sql, params = []) => ({
    sql, params,
    bind: (...a) => stmt(sql, a),
    first() { const row = db.prepare(sql).get(...params); return row === undefined ? null : row; },
    all() { return { results: db.prepare(sql).all(...params), meta: {} }; },
    run() { return ejecutar(sql, params); }
  });
  return {
    _db: db,
    prepare: (sql) => stmt(sql),
    batch(sts) {
      db.exec('BEGIN');
      try { const out = sts.map((s) => ejecutar(s.sql, s.params)); db.exec('COMMIT'); return out; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    }
  };
}

const CLAVE = 'clave-del-creador-123456';
let DB, env;
function reset() { DB = nuevaDB(); env = { DB, CLAVE_CREADOR: CLAVE, VAPID_PUBLICA: 'x', VAPID_SUB: 'mailto:t@t', VAPID_PRIVADA: '{}' }; }

// la app nunca llama a los servidores de push en estas pruebas; por si acaso, red neutralizada
globalThis.fetch = async () => ({ status: 201 });

const URLB = 'https://lode-avisos.test';
async function pedir(metodo, ruta, { cuerpo, codigo, clave, origin = 'https://lode-fit.github.io', headers = {} } = {}) {
  const h = new Headers({ Origin: origin, ...headers });
  if (codigo) h.set('Authorization', 'Bearer ' + codigo);
  if (clave) h.set('X-Clave-Creador', clave);
  let body;
  if (cuerpo !== undefined) { body = typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo); if (!h.has('Content-Type')) h.set('Content-Type', 'application/json'); }
  const req = new Request(URLB + ruta, { method: metodo, headers: h, body });
  const res = await worker.fetch(req, env);
  let json = null; try { json = JSON.parse(await res.clone().text()); } catch (e) {}
  return { status: res.status, json };
}
async function crear(usuario) { const r = await pedir('POST', '/perfil/crear', { cuerpo: { usuario } }); return r.json && r.json.codigo; }
import { webcrypto } from 'node:crypto';
// SHA-256 hex igual que el worker (su sha() interno no se exporta)
async function sha(t) { const b = await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
async function ponerCreador() { // el @usuario del creador está reservado en /crear; se inserta a mano para las pruebas
  const codigo = 'ABCDJKLMNPQRSTUV2345';
  env._codCreador = codigo;
  DB._db.prepare('INSERT INTO perfiles (usuario, token, nombre, publico, creado, actualizado) VALUES (?, ?, ?, 1, ?, ?)')
    .run('alejandro_mendoza', await sha(codigo), 'Alejandro', Date.now(), Date.now());
}

// ---- runner ----
let ok = 0, fallos = 0;
const casos = [];
const prueba = (n, f) => casos.push([n, f]);
function asert(cond, msg) { if (!cond) throw new Error(msg || 'falló'); }

prueba('v289: ejercicio nuevo avisa al creador una sola vez y suma las demás', async () => {
  reset(); await ponerCreador();
  const sub = await webcrypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), b64 = (u) => Buffer.from(u).toString('base64url');
  DB._db.prepare('INSERT INTO perfil_push (endpoint, usuario, p256dh, auth, ts) VALUES (?, ?, ?, ?, ?)').run('https://web.push.apple.com/x', 'alejandro_mendoza', b64(new Uint8Array(await webcrypto.subtle.exportKey('raw', sub.publicKey))), b64(webcrypto.getRandomValues(new Uint8Array(16))), Date.now());
  const par = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); env.VAPID_PRIVADA = JSON.stringify(await webcrypto.subtle.exportKey('jwk', par.privateKey));
  let envios = 0; const f0 = globalThis.fetch; globalThis.fetch = async () => { envios++; return { status: 201 }; };
  try {
    const r1 = await pedir('POST', '/ejercicio/nuevo', { cuerpo: { n: 'Remo en máquina Hammer', e: 'maquina', p: 'dorsal' } });
    asert(r1.status === 200 && r1.json.ok, 'acepta');
    const r2 = await pedir('POST', '/ejercicio/nuevo', { cuerpo: { n: 'remo en maquina hammer', e: 'maquina', p: 'dorsal' } });
    asert(r2.status === 200, 'segunda vez');
    const fila = DB._db.prepare('SELECT * FROM ejercicios_nuevos').all();
    asert(fila.length === 1 && fila[0].veces === 2, 'una fila con 2 veces: ' + JSON.stringify(fila));
    asert(envios === 1, 'un solo aviso, fueron ' + envios);
    const r3 = await pedir('POST', '/ejercicio/nuevo', { cuerpo: { n: 'x' } });
    asert(r3.status === 400, 'nombre corto rechazado');
    const r4 = await pedir('POST', '/ejercicio/nuevo', { cuerpo: { n: 'Curl raro', e: "'; DROP TABLE perfiles; --", p: 'biceps' } });
    asert(r4.status === 200 && DB._db.prepare("SELECT equipo FROM ejercicios_nuevos WHERE clave = 'curl raro'").get().equipo === 'otro', 'equipo validado');
    const r5 = await pedir('POST', '/ejercicio/nuevo', { cuerpo: { n: '🔥🔥🔥' } });
    asert(r5.status === 400, 'nombre sin letras rechazado');
  } finally { globalThis.fetch = f0; env.VAPID_PRIVADA = '{}'; }
});
prueba('crear perfil válido devuelve código', async () => {
  reset(); const c = await crear('juan.perez'); asert(c && c.replace(/-/g, '').length === 20, 'código de 20');
});
prueba('SQLi en @usuario se rechaza (parametrizado + validación)', async () => {
  reset();
  const r = await pedir('POST', '/perfil/crear', { cuerpo: { usuario: "a' OR '1'='1" } });
  asert(r.status === 400, 'debe 400');
  // la tabla sigue vacía: no se creó nada
  asert(DB._db.prepare('SELECT COUNT(*) n FROM perfiles').get().n === 0, 'no debe crear');
});
prueba('usuarios reservados y del creador se rechazan', async () => {
  reset();
  asert((await pedir('POST', '/perfil/crear', { cuerpo: { usuario: 'admin' } })).status === 400, 'admin');
  asert((await pedir('POST', '/perfil/crear', { cuerpo: { usuario: 'alejandro_mendoza' } })).status === 400, 'creador');
});
prueba('sin código válido no hay acceso a datos (401)', async () => {
  reset();
  asert((await pedir('GET', '/perfil/yo')).status === 401, 'sin auth');
  asert((await pedir('GET', '/perfil/yo', { codigo: 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ' })).status === 401, 'código basura');
});
prueba('un usuario normal no puede tocar /config (403)', async () => {
  reset(); const c = await crear('normalito');
  const r = await pedir('POST', '/config', { codigo: c, cuerpo: { publico3d: true } });
  asert(r.status === 403 && /creador/.test(JSON.stringify(r.json)), 'debe 403 solo el creador');
});
prueba('el creador sin la clave del panel no puede /config (403), con clave sí', async () => {
  reset(); await ponerCreador(); const c = env._codCreador;
  asert((await pedir('POST', '/config', { codigo: c, cuerpo: { publico3d: true } })).status === 403, 'sin clave');
  asert((await pedir('POST', '/config', { codigo: c, clave: 'mala', cuerpo: { publico3d: true } })).status === 403, 'clave mala');
  asert((await pedir('POST', '/config', { codigo: c, clave: CLAVE, cuerpo: { publico3d: true } })).status === 200, 'con clave');
});
prueba('/uso/resumen cerrado salvo creador con clave', async () => {
  reset(); await ponerCreador(); const c = env._codCreador; const n = await crear('otro');
  asert((await pedir('GET', '/uso/resumen', { codigo: n })).status === 403, 'usuario normal');
  asert((await pedir('GET', '/uso/resumen', { codigo: c })).status === 403, 'creador sin clave');
  asert((await pedir('GET', '/uso/resumen', { codigo: c, clave: CLAVE })).status === 200, 'creador con clave');
});
prueba('/gym/admin/crear cerrado salvo creador con clave', async () => {
  reset(); await ponerCreador(); const c = env._codCreador; const n = await crear('duenogym');
  asert((await pedir('POST', '/gym/admin/crear', { codigo: n, cuerpo: { nombre: 'Hack', usuario: 'duenogym' } })).status === 403, 'normal');
  const r = await pedir('POST', '/gym/admin/crear', { codigo: c, clave: CLAVE, cuerpo: { nombre: 'Gimnasio', usuario: 'duenogym' } });
  asert(r.status === 200 && r.json.codigo, 'creador con clave crea');
});
prueba('Content-Length mentido: se mide el cuerpo real (413)', async () => {
  reset();
  const grande = JSON.stringify({ id: 'a'.repeat(20), relleno: 'x'.repeat(20000) });
  const r = await pedir('POST', '/uso', { cuerpo: grande, headers: { 'Content-Length': '5' } });
  asert(r.status === 413, 'debe 413 aunque Content-Length diga 5');
});
prueba('caracteres invisibles/bidi se limpian del nombre', async () => {
  reset(); const c = await crear('coninvis');
  const sucio = 'Juan\u202eoediv\u200b\ufeff';
  await pedir('POST', '/perfil/guardar', { codigo: c, cuerpo: { nombre: sucio, foto: '', mini: '', publico: true, datos: {} } });
  const r = await pedir('GET', '/perfil/u/coninvis');
  const nombre = r.json.perfil.nombre;
  asert(!/[\u202a-\u202e\u200b\ufeff]/.test(nombre), 'sin invisibles: ' + JSON.stringify(nombre));
});
prueba('«privados» solo lo ve el dueño (parche de la auditoría)', async () => {
  reset();
  const o = await crear('duena'); await pedir('POST', '/perfil/guardar', { codigo: o, cuerpo: { nombre: 'Due', foto: '', mini: '', publico: true, datos: {} } });
  const pub = await crear('segpub'); await pedir('POST', '/perfil/guardar', { codigo: pub, cuerpo: { nombre: 'P', foto: '', mini: '', publico: true, datos: {} } });
  const priv = await crear('segpriv'); await pedir('POST', '/perfil/guardar', { codigo: priv, cuerpo: { nombre: 'X', foto: '', mini: '', publico: false, datos: {} } });
  await pedir('POST', '/perfil/seguir', { codigo: pub, cuerpo: { usuario: 'duena' } });
  // el privado se mete a mano (no puede seguir siendo privado por la API, pero sí existir como seguidor histórico)
  DB._db.prepare('INSERT INTO seguidores (seguidor, seguido, ts) VALUES (?, ?, ?)').run('segpriv', 'duena', Date.now());
  const ajeno = await pedir('GET', '/perfil/seguidores/duena');
  asert(ajeno.json.privados === undefined, 'un extraño NO ve el conteo de privados: ' + ajeno.json.privados);
  asert(!ajeno.json.perfiles.some((p) => p.usuario === 'segpriv'), 'el extraño no ve al seguidor privado en la lista');
  const propio = await pedir('GET', '/perfil/seguidores/duena', { codigo: o });
  asert(propio.json.perfiles.some((p) => p.usuario === 'segpriv' && p.privado === true), 'el dueño sí ve a su seguidor privado, marcado');
});
prueba('bloqueo optimista en /perfil/datos (409 en choque)', async () => {
  reset(); const c = await crear('multidisp');
  const d64 = Buffer.from('bloque').toString('base64');
  asert((await pedir('POST', '/perfil/datos', { codigo: c, cuerpo: { datos: d64, base: 0 } })).status === 200, 'primer guardado');
  asert((await pedir('POST', '/perfil/datos', { codigo: c, cuerpo: { datos: d64, base: 0 } })).status === 409, 'segundo con base vieja choca');
  asert((await pedir('POST', '/perfil/datos', { codigo: c, cuerpo: { datos: d64, base: 1 } })).status === 200, 'base al día ok');
});
prueba('rotar el código deja inútil el anterior al instante', async () => {
  reset(); const c = await crear('rotador');
  const nuevo = 'ABCDJKLMNPQR2345WXYZ';
  const r = await pedir('POST', '/perfil/codigo', { codigo: c, cuerpo: { nuevo } });
  asert(r.status === 200, 'rotación ok: ' + JSON.stringify(r.json));
  asert((await pedir('GET', '/perfil/yo', { codigo: c })).status === 401, 'el viejo ya no sirve');
  asert((await pedir('GET', '/perfil/yo', { codigo: nuevo })).status === 200, 'el nuevo sí');
});
prueba('existe el índice ix_limites_ventana (hallazgo 2)', async () => {
  reset(); await pedir('GET', '/perfil/buscar?q=hola'); // dispara indicesPerfil
  const ix = DB._db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='ix_limites_ventana'").get();
  asert(ix, 'debe existir el índice de limites.ventana');
});
prueba('ronda: una suscripción con datos corruptos se aísla, no se reprograma (parche)', async () => {
  reset();
  const ahora = Date.now();
  DB._db.prepare('INSERT INTO subs (endpoint, p256dh, auth, hora, tz, msgs, prox, creado) VALUES (?,?,?,?,?,?,?,?)')
    .run('https://fcm.googleapis.com/rota', 'k', 'a', 0, 'UTC', '{roto', ahora - 1000, ahora);
  DB._db.prepare('INSERT INTO subs (endpoint, p256dh, auth, hora, tz, msgs, prox, creado) VALUES (?,?,?,?,?,?,?,?)')
    .run('https://fcm.googleapis.com/futura', 'k', 'a', 0, 'UTC', '[null,null,null,null,null,null,null]', ahora + 9e7, ahora);
  await worker.scheduled({}, env, { waitUntil: (p) => p });
  asert(!DB._db.prepare('SELECT 1 FROM subs WHERE endpoint = ?').get('https://fcm.googleapis.com/rota'), 'la corrupta se borra');
  asert(DB._db.prepare('SELECT 1 FROM subs WHERE endpoint = ?').get('https://fcm.googleapis.com/futura'), 'la futura intacta');
});

// correr
for (const [n, f] of casos) {
  try { await f(); console.log('  ✓ ' + n); ok++; }
  catch (e) { console.log('  ✗ ' + n + '\n      ' + e.message); fallos++; }
}
console.log(`\n${ok}/${ok + fallos} pruebas pasaron` + (fallos ? ` · ${fallos} fallaron` : ' · todo verde'));
process.exit(fallos ? 1 : 0);
