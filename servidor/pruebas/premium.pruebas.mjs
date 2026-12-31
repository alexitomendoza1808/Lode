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
function reset() { DB = nuevaDB(); env = { DB, CLAVE_CREADOR: CLAVE, VAPID_PUBLICA: 'x', VAPID_SUB: 'mailto:t@t', VAPID_PRIVADA: '{}', STRIPE_SECRETA: 'sk_test_x', STRIPE_FIRMA: 'whsec_prueba', STRIPE_PRECIO_MES: 'price_mes', STRIPE_PRECIO_ANUAL: 'price_anual' }; STRIPE.subs = {}; STRIPE.pedidos = []; STRIPE.falla = 0; STRIPE.abiertas = []; }

// Stripe simulado: guarda lo que se le pide y contesta con suscripciones de mentira
const IA = { pedidos: [], responde: null };
const iaTexto = (t, extra) => ({ st: 200, d: Object.assign({ content: [{ type: 'text', text: t }], stop_reason: 'end_turn' }, extra) });
const STRIPE = { subs: {}, pedidos: [] };
globalThis.fetch = async (url, o = {}) => {
  url = String(url);
  if (url === 'https://api.anthropic.com/v1/messages') { IA.pedidos.push({ clave: o.headers['x-api-key'], d: JSON.parse(o.body) }); const x = IA.responde; if (x === 'red') throw new Error('red'); return { ok: x.st < 300, status: x.st, json: async () => x.d }; }
  if (!url.startsWith('https://api.stripe.com/v1/')) return { status: 201 };
  const ruta = url.slice(26); STRIPE.pedidos.push({ ruta, metodo: o.method, cuerpo: o.body ? Object.fromEntries(new URLSearchParams(o.body)) : null });
  const j = (st, d) => ({ ok: st < 300, status: st, json: async () => d });
  if (STRIPE.falla) return j(STRIPE.falla, { error: { message: 'pasajero' } });
  if (ruta === 'customers') return j(200, { id: 'cus_' + o.body.length });
  if (ruta.startsWith('subscriptions?')) return j(200, { data: Object.values(STRIPE.subs) });
  if (ruta.startsWith('checkout/sessions?')) return j(200, { data: STRIPE.abiertas || [] });
  if (ruta.endsWith('/expire')) { STRIPE.abiertas = []; return j(200, {}); }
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

prueba('un fallo pasajero de Stripe (429, 401, 409, 500) no pierde el pago: el reintento lo da', async () => {
  for (const st of [429, 401, 409, 500]) { reset(); const { c, uid } = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', uid); STRIPE.falla = st;
    asert((await aviso(evSub('evt_1', 'sub_1'))).status === 500, 'pide reintento con ' + st); STRIPE.falla = 0; await aviso(evSub('evt_1', 'sub_1')); asert((await estado(c)).premium === true, 'premium tras ' + st); }
});
prueba('no se puede pagar dos veces: un cliente, una página abierta y se pregunta a Stripe antes', async () => {
  reset(); await ponerCreador(); const pagar = () => pedir('POST', '/premium/pagar', { codigo: env._codCreador, cuerpo: { plan: 'mes' } });
  const dos = await Promise.all([pagar(), pagar()]); asert(dos.map((r) => r.status).sort().join() === '200,429', JSON.stringify(dos));
  const u = uidDe('alejandro_mendoza'), libre = () => DB._db.prepare('UPDATE premium_cuentas SET pagando = 1').run(), cli = DB._db.prepare('SELECT * FROM premium_cuentas').get(); asert(cli.cliente_prueba && !cli.cliente, 'cliente de prueba aparte');
  libre(); STRIPE.abiertas = [{ id: 'cs_vieja' }]; asert((await pagar()).status === 200); asert(STRIPE.pedidos.some((x) => x.ruta === 'checkout/sessions/cs_vieja/expire'), 'cierra la anterior'); asert(STRIPE.pedidos.filter((x) => x.ruta === 'customers').length === 1, 'un solo cliente');
  asert(STRIPE.pedidos.filter((x) => x.ruta === 'checkout/sessions').every((x) => x.cuerpo.customer === cli.cliente_prueba));
  libre(); STRIPE.subs.sub_1 = subDe('sub_1', u); const r = await pagar(); asert(r.status === 409, 'pagó y el aviso no llegó: ' + r.status); asert((await estado(env._codCreador)).premium === true);
});
prueba('si el aviso no llega, al volver de pagar se le pregunta a Stripe', async () => {
  reset(); await ponerCreador(); await pedir('POST', '/premium/pagar', { codigo: env._codCreador, cuerpo: {} }); STRIPE.subs.sub_1 = subDe('sub_1', uidDe('alejandro_mendoza')); asert((await estado(env._codCreador)).premium === true);
});

/* --- Coach con IA y foto de comida --- */
const FOTO = '/9j/' + 'A'.repeat(400);
const ia = (codigo, cuerpo) => pedir('POST', '/premium/ia', { codigo, cuerpo: Object.assign({ tipo: 'coach', pregunta: '¿Subo de peso?', datos: 'Sentadilla 80 kg x 10', mayor: true }, cuerpo) });
async function conPremium() { const x = await cuentaCon('ana.fit'); STRIPE.subs.sub_1 = subDe('sub_1', x.uid); await aviso(evSub('evt_1', 'sub_1')); env.CLAVE_IA = 'clave-ia'; IA.pedidos = []; IA.responde = iaTexto('Sube 2,5 kg.'); return x; }
prueba('IA: sin premium no se usa y no se llama a Anthropic', async () => {
  reset(); env.CLAVE_IA = 'clave-ia'; IA.pedidos = []; const c = await crear('ana.fit'); const r = await ia(c);
  asert(r.status === 403 && !IA.pedidos.length, JSON.stringify(r)); asert((await ia(null)).status === 401);
});
prueba('IA: con premium responde; la clave solo va en la cabecera y nunca vuelve', async () => {
  reset(); const { c } = await conPremium(); const r = await ia(c, { charla: [{ p: 'hola', r: 'qué tal' }] });
  asert(r.status === 200 && r.json.texto === 'Sube 2,5 kg.', JSON.stringify(r.json)); const q = IA.pedidos[0];
  asert(q.clave === 'clave-ia' && q.d.model === 'claude-haiku-5-5' && q.d.messages.length === 3 && q.d.system.includes('Sentadilla 80 kg'), JSON.stringify(q.d).slice(0, 300)); asert(!JSON.stringify(r.json).includes('clave-ia'));
});
prueba('IA: el creador la prueba sin pagar mientras los pagos están en prueba; con pagos reales, no', async () => {
  reset(); env.CLAVE_IA = 'k'; IA.responde = iaTexto('ok'); await ponerCreador(); asert((await ia(env._codCreador)).status === 200);
  env.PAGOS_EN_VIVO = '1'; asert((await ia(env._codCreador)).status === 403);
});
prueba('IA: menores de 18, preguntas vacías y tipos raros no pasan ni gastan', async () => {
  reset(); const { c } = await conPremium();
  asert((await ia(c, { mayor: false })).status === 403); asert((await ia(c, { mayor: 'true' })).status === 403); asert((await ia(c, { pregunta: ' ' })).status === 400); asert((await ia(c, { tipo: 'x' })).status === 400); asert(!IA.pedidos.length);
  asert(!DB._db.prepare("SELECT COUNT(*) n FROM limites WHERE clave LIKE 'iac|%' OR clave LIKE 'ia|total%'").get().n);
});
prueba('IA: tope por persona al día, y no se pierde con la limpieza de contadores', async () => {
  reset(); const { c } = await conPremium(); env.IA_COACH_DIA = '3';
  for (let i = 0; i < 3; i++) asert((await ia(c)).status === 200);
  const azar = Math.random; Math.random = () => 0; await pedir('GET', '/premium/estado', { codigo: c }); Math.random = azar;
  const r = await ia(c); asert(r.status === 429 && /tope de hoy \(3/.test(r.json.error), JSON.stringify(r)); asert(IA.pedidos.length === 3);
});
prueba('IA: freno total del día y fallos que no se le cuentan a la persona', async () => {
  reset(); const { c } = await conPremium(); env.IA_COACH_DIA = '1'; IA.responde = 'red'; asert((await ia(c)).status === 502);
  IA.responde = { st: 529, d: { error: { type: 'overloaded_error', message: 'secreto interno' } } }; const r = await ia(c); asert(r.status === 502 && !/secreto/.test(r.json.error));
  IA.responde = iaTexto('ok'); asert((await ia(c)).status === 200); env.IA_COACH_DIA = '5'; env.IA_TOTAL_DIA = '2'; const usados = () => DB._db.prepare("SELECT n FROM limites WHERE clave LIKE 'iac|%'").get().n, n = usados(); asert((await ia(c)).status === 503); asert(usados() === n, 'el freno total no le gasta');
});
prueba('IA: la foto vuelve con números limpios; una respuesta rota no se cuela', async () => {
  reset(); const { c } = await conPremium(); IA.responde = iaTexto(JSON.stringify({ nota: 'Supuse <b>una taza</b>', alimentos: [{ nombre: 'Arroz<script>', gramos: 160, kcal: 208, proteina: 4.3, carbos: 45, grasa: -3 }, { nombre: '', kcal: 5 }, { nombre: 'x', kcal: 1e9 }] }));
  const r = await ia(c, { tipo: 'foto', imagen: FOTO, nota: 'sin aceite' }); asert(r.status === 200 && r.json.alimentos.length === 2, JSON.stringify(r.json));
  asert(r.json.alimentos[0].g === 0 && r.json.alimentos[1].kcal === 4000 && !/[<>]/.test(JSON.stringify(r.json))); asert(IA.pedidos[0].d.messages[0].content[0].source.media_type === 'image/jpeg');
  IA.responde = iaTexto('no es json'); asert((await ia(c, { tipo: 'foto', imagen: FOTO })).status === 502);
  asert((await ia(c, { tipo: 'foto', imagen: 'https://malo.example/x.jpg' })).status === 400); asert((await ia(c, { tipo: 'foto', imagen: '/9j/' + 'A'.repeat(930000) })).status === 413);
});
prueba('IA: mandar fotos rotas una y otra vez no agota el tope de todos', async () => {
  reset(); const { c } = await conPremium(); env.IA_FOTO_DIA = '3'; env.IA_TOTAL_DIA = '30'; IA.responde = { st: 400, d: { error: { type: 'invalid_request_error' } } }; const st = [];
  for (let i = 0; i < 8; i++) st.push((await ia(c, { tipo: 'foto', imagen: FOTO })).status); asert(st.filter((x) => x === 502).length === 3 && st[7] === 429, st.join()); asert(IA.pedidos.length === 3);
});
prueba('insignia: solo sale con premium vigente; en prueba, solo el creador en su propio perfil', async () => {
  reset(); const { c } = await conPremium(); const poner = (cod, u) => pedir('POST', '/perfil/guardar', { codigo: cod, cuerpo: { nombre: 'Ana', publico: true, datos: { deco: { f: 'brasas', s: 1 } } } });
  asert((await poner(c)).status === 200); const ver = async (u, cod) => (await pedir('GET', '/perfil/u/' + u, { codigo: cod })).json.perfil.datos.deco;
  asert(await ver('ana.fit') === undefined, 'en prueba no se ve'); await ponerCreador(); await poner(env._codCreador);
  asert(await ver('alejandro_mendoza') === undefined, 'los demás no ven la del creador en prueba'); asert((await ver('alejandro_mendoza', env._codCreador)).f === 'brasas');
  env.PAGOS_EN_VIVO = '1'; asert(await ver('ana.fit') === undefined, 'una suscripción de prueba no vale con dinero real');
  DB._db.prepare('UPDATE premium_subs SET vivo = 1').run(); asert((await ver('ana.fit')).s === 1); DB._db.prepare("UPDATE premium_subs SET estado = 'canceled'").run(); asert(await ver('ana.fit') === undefined, 'al terminar se quita');
});

for (const [n, f] of casos) {
  try { await f(); ok++; console.log('  ✓ ' + n); }
  catch (e) { fallos++; console.log('  ✗ ' + n + ' → ' + e.message); }
}
console.log('\n' + ok + '/' + casos.length + ' pruebas pasaron' + (fallos ? ' · ' + fallos + ' FALLARON' : ' · todo verde'));
if (fallos) process.exit(1);
