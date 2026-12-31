// Pruebas del worker de LODE con node:sqlite como D1 (sin red, sin Cloudflare).
//   node --experimental-sqlite servidor/pruebas/worker.pruebas.mjs
// Cubren el threat modeling de la auditoría: escalada, validación/SQLi, Content-Length,
// invisibles, fuga de metadatos, bloqueo optimista, rotación de código y ronda resiliente.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const esquema = readFileSync(join(aqui, '..', 'migraciones', '0001_esquema.sql'), 'utf8') + readFileSync(join(aqui, '..', 'migraciones', '0002_premium.sql'), 'utf8');
const mod = await import('../worker.js'); const worker = mod.default;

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
function reset() { DB = nuevaDB(); env = { DB, CLAVE_CREADOR: CLAVE, VAPID_PUBLICA: 'x', VAPID_SUB: 'mailto:t@t', VAPID_PRIVADA: '{}', STRIPE_SECRETA: 'sk_test_x', STRIPE_FIRMA: 'whsec_prueba', STRIPE_PRECIO_MES: 'price_mes', STRIPE_PRECIO_ANUAL: 'price_anual' }; STRIPE.subs = {}; STRIPE.pedidos = []; }

// Stripe simulado: guarda lo que se le pide y contesta con suscripciones de mentira
const STRIPE = { subs: {}, pedidos: [] };
globalThis.fetch = async (url, o = {}) => {
  url = String(url);
  if (!url.startsWith('https://api.stripe.com/v1/')) return { status: 201 };
  const ruta = url.slice(26); STRIPE.pedidos.push({ ruta, metodo: o.method, cuerpo: o.body ? Object.fromEntries(new URLSearchParams(o.body)) : null });
  const j = (st, d) => ({ ok: st < 300, status: st, json: async () => d });
  if (ruta.startsWith('subscriptions/') && o.method === 'DELETE') return j(200, { id: ruta.slice(14), status: 'canceled' });
  if (ruta.startsWith('subscriptions/')) { const s = STRIPE.subs[decodeURIComponent(ruta.slice(14))]; return s ? j(200, s) : j(404, { error: { message: 'no existe' } }); }
  if (ruta === 'checkout/sessions') return j(200, { url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
  if (ruta === 'billing_portal/sessions') return j(200, { url: 'https://billing.stripe.com/p/session/test_1' });
  return j(404, {});
};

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


const enc = new TextEncoder();
async function firmar(cuerpo, t = Math.floor(Date.now() / 1000), secreto = 'whsec_prueba') {
  const k = await webcrypto.subtle.importKey('raw', enc.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const f = [...new Uint8Array(await webcrypto.subtle.sign('HMAC', k, enc.encode(t + '.' + cuerpo)))].map((x) => x.toString(16).padStart(2, '0')).join('');
  return 't=' + t + ',v1=' + f;
}
async function aviso(ev, firma) {
  const cuerpo = JSON.stringify(ev);
  return pedir('POST', '/premium/webhook', { cuerpo, headers: { 'Stripe-Signature': firma === undefined ? await firmar(cuerpo) : firma } });
}
const fin = () => Math.floor(Date.now() / 1000) + 30 * 86400;
const ahoraS = () => Math.floor(Date.now() / 1000);
const subDe = (id, uid, status = 'active', extra = {}) => Object.assign({ id, status, customer: 'cus_1', livemode: false, metadata: { lode: uid }, items: { data: [{ current_period_start: ahoraS() - 86400, current_period_end: fin() }] } }, extra);
const estado = async (c) => (await pedir('GET', '/premium/estado', { codigo: c })).json;
const uidDe = (u) => (DB._db.prepare('SELECT uid FROM premium_cuentas WHERE usuario = ?').get(u) || {}).uid;
async function cuentaCon(usuario) { // perfil con su uid de pagos (como si hubiera abierto el pago)
  const c = await crear(usuario); const uid = 'a'.repeat(31) + String(Math.floor(Math.random() * 10));
  DB._db.prepare('INSERT INTO premium_cuentas (usuario, uid, creado) VALUES (?, ?, ?)').run(usuario, uid, Date.now()); return { c, uid };
}
const evSub = (id, sub, type = 'customer.subscription.updated') => ({ id, type, livemode: false, data: { object: { id: sub } } });
let ok = 0, fallos = 0;
const casos = [];
const prueba = (n, f) => casos.push([n, f]);
function asert(cond, msg) { if (!cond) throw new Error(msg || 'falló'); }

prueba('sin pagar no eres premium', async () => { reset(); const c = await crear('ana.fit'); const e = await estado(c); asert(e.ok && e.premium === false && e.estado === 'ninguno', JSON.stringify(e)); });
prueba('sin código no se puede ver el estado', async () => { reset(); asert((await pedir('GET', '/premium/estado')).status === 401); });
prueba('aviso con firma falsa se rechaza y no da premium', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid);
  asert((await aviso(evSub('evt_1', 'sub_1'), 't=1,v1=00')).status === 400); asert((await estado(c)).premium === false);
});
prueba('aviso firmado con otra clave se rechaza', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid); const ev = evSub('evt_1', 'sub_1');
  asert((await aviso(ev, await firmar(JSON.stringify(ev), undefined, 'whsec_otra'))).status === 400); asert((await estado(c)).premium === false);
});
prueba('aviso viejo (más de 5 minutos) se rechaza', async () => {
  reset(); const ev = evSub('evt_1', 'sub_1'); asert((await aviso(ev, await firmar(JSON.stringify(ev), ahoraS() - 600))).status === 400);
});
prueba('pago completado da premium; el estado viene de Stripe, no del aviso', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid);
  const r = await aviso({ id: 'evt_1', type: 'checkout.session.completed', livemode: false, data: { object: { mode: 'subscription', subscription: 'sub_1' } } });
  asert(r.status === 200, JSON.stringify(r.json)); const e = await estado(c); asert(e.premium === true && e.estado === 'active', JSON.stringify(e));
});
prueba('un aviso que dice active no sirve si Stripe dice otra cosa', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid, 'incomplete');
  await aviso({ id: 'evt_1', type: 'customer.subscription.updated', livemode: false, data: { object: { id: 'sub_1', status: 'active', metadata: { lode: uid } } } });
  asert((await estado(c)).premium === false);
});
prueba('el mismo aviso dos veces se procesa una sola vez', async () => {
  reset(); const { uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid);
  await aviso(evSub('evt_1', 'sub_1')); const r = await aviso(evSub('evt_1', 'sub_1')); asert(r.json.repetido === true, JSON.stringify(r.json));
});
prueba('cancelar quita premium', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid);
  await aviso(evSub('evt_1', 'sub_1', 'customer.subscription.created'));
  STRIPE.subs.sub_1 = subDe('sub_1', uid, 'canceled'); await aviso(evSub('evt_2', 'sub_1', 'customer.subscription.deleted'));
  asert((await estado(c)).premium === false);
});
prueba('un aviso tardío de una suscripción vieja cancelada no quita la nueva', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_2 = subDe('sub_2', uid); STRIPE.subs.sub_1 = subDe('sub_1', uid, 'canceled');
  await aviso(evSub('evt_1', 'sub_2', 'customer.subscription.created')); await aviso(evSub('evt_2', 'sub_1', 'customer.subscription.deleted'));
  asert((await estado(c)).premium === true);
});
prueba('periodo vencido (más de 3 días) ya no es premium', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); const s = subDe('sub_1', uid); s.items.data[0].current_period_end = ahoraS() - 4 * 86400; STRIPE.subs.sub_1 = s;
  await aviso(evSub('evt_1', 'sub_1')); asert((await estado(c)).premium === false);
});
prueba('con el cobro fallido solo hay 3 días de gracia, aunque el periodo nuevo ya empezó', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); const s = subDe('sub_1', uid, 'past_due'); s.items.data[0].current_period_start = ahoraS() - 4 * 86400; STRIPE.subs.sub_1 = s;
  await aviso(evSub('evt_1', 'sub_1')); asert((await estado(c)).premium === false);
});
prueba('aviso de dinero real se ignora mientras estamos en prueba', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid);
  await aviso(Object.assign(evSub('evt_1', 'sub_1'), { livemode: true })); asert((await estado(c)).premium === false);
});
prueba('suscripción con un id que no es de nadie no crea nada', async () => {
  reset(); STRIPE.subs.sub_1 = subDe('sub_1', 'b'.repeat(32)); await aviso(evSub('evt_1', 'sub_1'));
  asert(DB._db.prepare('SELECT COUNT(*) n FROM premium_subs').get().n === 0);
});
prueba('cambiar de @usuario conserva premium y quien toma el nombre viejo no lo hereda', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid);
  await aviso(evSub('evt_1', 'sub_1', 'customer.subscription.created'));
  asert((await pedir('POST', '/perfil/renombrar', { codigo: c, cuerpo: { usuario: 'ana.nueva' } })).status === 200);
  const c2 = await crear('ana.fit'); await aviso(evSub('evt_2', 'sub_1'));
  asert((await estado(c)).premium === true, 'la dueña sigue premium'); asert((await estado(c2)).premium === false, 'el nombre viejo no hereda');
});
prueba('en modo de prueba solo el creador puede pagar', async () => {
  reset(); const c = await crear('ana.fit'); const r = await pedir('POST', '/premium/pagar', { codigo: c, cuerpo: {} });
  asert(r.status === 403, String(r.status)); asert(!STRIPE.pedidos.length, 'no debe llamar a Stripe');
});
prueba('el creador paga: sesión de Stripe con el uid y el precio, sin datos de tarjeta', async () => {
  reset(); await ponerCreador(); const r = await pedir('POST', '/premium/pagar', { codigo: env._codCreador, cuerpo: { plan: 'anual' } });
  asert(r.status === 200 && r.json.url.startsWith('https://checkout.stripe.com/'), JSON.stringify(r.json));
  const p = STRIPE.pedidos.find((x) => x.ruta === 'checkout/sessions').cuerpo, uid = uidDe('alejandro_mendoza');
  asert(/^[a-f0-9]{32}$/.test(uid) && p.client_reference_id === uid && p['subscription_data[metadata][lode]'] === uid, 'uid, no @usuario');
  asert(p['line_items[0][price]'] === 'price_anual' && p.mode === 'subscription' && p.success_url === 'https://lode-fit.github.io/?premium=listo', JSON.stringify(p));
});
prueba('con una clave de dinero real en modo de prueba no se cobra', async () => {
  reset(); env.STRIPE_SECRETA = 'sk_live_x'; await ponerCreador();
  asert((await pedir('POST', '/premium/pagar', { codigo: env._codCreador, cuerpo: {} })).status === 503); asert(!STRIPE.pedidos.length);
});
prueba('no se puede borrar el perfil con premium que seguirá cobrando', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid);
  await aviso(evSub('evt_1', 'sub_1')); asert((await pedir('POST', '/perfil/borrar', { codigo: c, cuerpo: {} })).status === 409);
});
prueba('si ya canceló a fin de periodo, puede borrar el perfil y la suscripción se corta', async () => {
  reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid, 'active', { cancel_at_period_end: true });
  await aviso(evSub('evt_1', 'sub_1')); const r = await pedir('POST', '/perfil/borrar', { codigo: c, cuerpo: {} });
  asert(r.status === 200, JSON.stringify(r.json)); asert(STRIPE.pedidos.some((x) => x.metodo === 'DELETE' && x.ruta === 'subscriptions/sub_1'), 'debe cortar');
  asert(DB._db.prepare('SELECT COUNT(*) n FROM premium_cuentas').get().n === 0, 'uid borrado');
});
prueba('si Stripe dice que la suscripción no existe, se contesta 200 (sin reintentos eternos)', async () => {
  reset(); const r = await aviso(evSub('evt_1', 'sub_x')); asert(r.status === 200 && r.json.ignorado, JSON.stringify(r.json));
});

for (const [n, f] of casos) {
  try { await f(); ok++; console.log('  ✓ ' + n); }
  catch (e) { fallos++; console.log('  ✗ ' + n + ' → ' + e.message); }
}
console.log('\n' + ok + '/' + casos.length + ' pruebas pasaron' + (fallos ? ' · ' + fallos + ' FALLARON' : ' · todo verde'));
if (fallos) process.exit(1);
