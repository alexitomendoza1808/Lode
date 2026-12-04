// LODE: servidor de avisos diarios (Cloudflare Worker + D1).
// Guarda solo la suscripción push, la zona horaria y las frases de cada día de la semana.
// Manda hasta 3 avisos al día (mañana, tarde y noche) a una hora al azar dentro de cada franja.
// Secretos (no están en este archivo): VAPID_PRIVADA (JWK). Variables: VAPID_PUBLICA, VAPID_SUB.

const ORIGENES = ['https://alexitomendoza1808.github.io'];
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
const POR_RONDA = 40;

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const desB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const unir = (...ps) => { const out = new Uint8Array(ps.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of ps) { out.set(p, i); i += p.length; } return out; };

/* ---------- Hora local por zona horaria ---------- */
const DIAS_EN = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
function partes(ms, tz) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' });
  const o = {};
  for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, dow: DIAS_EN[o.weekday] };
}
function desfase(ms, tz) { // minutos que la zona va por delante de UTC
  const p = partes(ms, tz);
  return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - Math.floor(ms / 60000) * 60000) / 60000);
}
function siguiente(hora, tz, desde) { // próximo instante (UTC ms) en que en tz son las `hora` (minutos del día), después de `desde`
  const p = partes(desde, tz);
  for (let k = 0; k < 4; k++) {
    const local = Date.UTC(p.y, p.m - 1, p.d + k, Math.floor(hora / 60), hora % 60);
    let t = local - desfase(local, tz) * 60000;
    t = local - desfase(t, tz) * 60000;
    if (t > desde) return t;
  }
  return desde + 86400000;
}
/* Franjas del día (minutos locales): mañana 8:00–10:59, tarde 13:00–15:59, noche 18:30–20:59 */
const FRANJAS = [[480, 660], [780, 960], [1110, 1260]];
function franjaDe(ms, tz) { const p = partes(ms, tz), m = p.h * 60 + p.mi; return FRANJAS.findIndex(([a, b]) => m >= a && m < b); }
function siguienteAzar(tz, desde) { // próximo aviso: minuto al azar de la siguiente franja que empiece después de `desde`
  let mejor = null;
  for (const [a, b] of FRANJAS) { const ini = siguiente(a, tz, desde); if (!mejor || ini < mejor[0]) mejor = [ini, b - a]; }
  return mejor[0] + Math.floor(Math.random() * mejor[1]) * 60000;
}
function zonaValida(tz) { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch (e) { return false; } }

/* ---------- Web Push: VAPID (RFC 8292) y cifrado aes128gcm (RFC 8291) ---------- */
async function firmaVapid(env, endpoint) {
  const aud = new URL(endpoint).origin;
  const cab = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const cuerpo = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUB })));
  const clave = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVADA), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, clave, enc.encode(cab + '.' + cuerpo));
  return 'vapid t=' + cab + '.' + cuerpo + '.' + b64u(firma) + ', k=' + env.VAPID_PUBLICA;
}
async function hkdf(sal, ikm, info, n) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, k, n * 8));
}
async function cifrar(p256dh, auth, texto) {
  const uaPub = desB64u(p256dh);
  const secreto = desB64u(auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(secreto, compartido, unir(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(sal, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, unir(enc.encode(texto), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return unir(sal, rs, new Uint8Array([asPub.length]), asPub, cifrado);
}
async function enviar(env, s, msg) {
  const cuerpo = await cifrar(s.p256dh, s.auth, JSON.stringify(msg));
  const r = await fetch(s.endpoint, {
    method: 'POST',
    headers: { Authorization: await firmaVapid(env, s.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '14400', Urgency: 'normal' },
    body: cuerpo
  });
  return r.status;
}

/* ---------- Validación ---------- */
function limpiarUno(x) { return (x && typeof x.t === 'string' && typeof x.b === 'string') ? { t: x.t.slice(0, 60), b: x.b.slice(0, 240) } : null; }
function limpiarMsgs(m) { // por día: un aviso, o una lista de hasta 3 (mañana, tarde, noche); null = ese día no se avisa
  if (!Array.isArray(m) || m.length !== 7) return null;
  return m.map((x) => Array.isArray(x) ? x.slice(0, 3).map(limpiarUno) : limpiarUno(x));
}
function avisoPara(msgs, ms, tz) { // el aviso de ese día y esa franja (si el día solo tiene uno, solo se manda en la mañana)
  const dia = msgs[partes(ms, tz).dow];
  if (!dia) return null;
  const f = Math.max(0, franjaDe(ms, tz));
  if (!Array.isArray(dia)) return f === 0 ? dia : null;
  return dia[f] || null;
}
function endpointValido(e) {
  try { const u = new URL(e); return u.protocol === 'https:' && PUSH_HOSTS.test(u.hostname) && e.length < 1000; } catch (err) { return false; }
}

/* ---------- HTTP ---------- */
function cors(req) {
  const o = req.headers.get('Origin');
  const h = { 'Content-Type': 'application/json; charset=utf-8', Vary: 'Origin' };
  if (ORIGENES.includes(o)) { h['Access-Control-Allow-Origin'] = o; h['Access-Control-Allow-Methods'] = 'POST, OPTIONS'; h['Access-Control-Allow-Headers'] = 'Content-Type'; h['Access-Control-Max-Age'] = '86400'; }
  return h;
}
const resp = (req, obj, st = 200) => new Response(JSON.stringify(obj), { status: st, headers: cors(req) });

async function peticion(req, env) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  const ruta = new URL(req.url).pathname;
  if (req.method === 'GET' && ruta === '/') return resp(req, { ok: true, servicio: 'lode-avisos' });
  if (req.method !== 'POST') return resp(req, { error: 'método' }, 405);
  if ((+req.headers.get('Content-Length') || 0) > 20000) return resp(req, { error: 'demasiado grande' }, 413);
  let d;
  try { d = await req.json(); } catch (e) { return resp(req, { error: 'json' }, 400); }
  const sub = d && d.sub;
  const endpoint = sub && sub.endpoint;
  if (!endpointValido(endpoint)) return resp(req, { error: 'suscripción no válida' }, 400);

  if (ruta === '/baja') {
    await env.DB.prepare('DELETE FROM subs WHERE endpoint = ?').bind(endpoint).run();
    return resp(req, { ok: true });
  }

  if (ruta === '/suscribir') {
    const k = sub.keys || {};
    const hora = d.hora == null ? 0 : +d.hora; // ya no se usa: la hora es al azar
    const msgs = limpiarMsgs(d.msgs);
    if (typeof k.p256dh !== 'string' || typeof k.auth !== 'string' || k.p256dh.length > 120 || k.auth.length > 40) return resp(req, { error: 'claves' }, 400);
    if (!Number.isInteger(hora) || hora < 0 || hora >= 1440) return resp(req, { error: 'hora' }, 400);
    if (typeof d.tz !== 'string' || d.tz.length > 64 || !zonaValida(d.tz)) return resp(req, { error: 'zona horaria' }, 400);
    if (!msgs) return resp(req, { error: 'mensajes' }, 400);
    const previo = await env.DB.prepare('SELECT prox, tz FROM subs WHERE endpoint = ?').bind(endpoint).first();
    const prox = previo && previo.tz === d.tz && previo.prox > Date.now() ? previo.prox : siguienteAzar(d.tz, Date.now()); // no se re-sortea al actualizar frases
    await env.DB.prepare(
      'INSERT INTO subs (endpoint, p256dh, auth, hora, tz, msgs, prox, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ' +
      'ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, hora = excluded.hora, tz = excluded.tz, msgs = excluded.msgs, prox = excluded.prox'
    ).bind(endpoint, k.p256dh, k.auth, hora, d.tz, JSON.stringify(msgs), prox, Date.now()).run();
    return resp(req, { ok: true, prox });
  }

  if (ruta === '/prueba') {
    const s = await env.DB.prepare('SELECT * FROM subs WHERE endpoint = ?').bind(endpoint).first();
    if (!s) return resp(req, { error: 'no suscrito' }, 404);
    if (Date.now() - (s.prueba || 0) < 20000) return resp(req, { error: 'espera unos segundos' }, 429);
    await env.DB.prepare('UPDATE subs SET prueba = ? WHERE endpoint = ?').bind(Date.now(), endpoint).run();
    const msgs = JSON.parse(s.msgs);
    const hoy = msgs[partes(Date.now(), s.tz).dow];
    const m = (Array.isArray(hoy) ? hoy.find(Boolean) : hoy) || { t: 'LODE', b: '¡Las notificaciones funcionan! 💪' };
    const st = await enviar(env, s, m);
    if (st === 404 || st === 410) await env.DB.prepare('DELETE FROM subs WHERE endpoint = ?').bind(endpoint).run();
    return resp(req, { ok: st >= 200 && st < 300, estado: st }, st >= 200 && st < 300 ? 200 : 502);
  }
  return resp(req, { error: 'ruta' }, 404);
}

/* ---------- Cada minuto: enviar los avisos que tocan ---------- */
async function ronda(env) {
  const ahora = Date.now();
  const { results } = await env.DB.prepare('SELECT * FROM subs WHERE prox <= ? ORDER BY prox LIMIT ?').bind(ahora, POR_RONDA).all();
  await Promise.all(results.map(async (s) => {
    let st = 0;
    try {
      const m = avisoPara(JSON.parse(s.msgs), s.prox, s.tz);
      if (m && ahora - s.prox < 2 * 3600000) st = await enviar(env, s, m);
    } catch (e) { st = -1; }
    if (st === 404 || st === 410) return env.DB.prepare('DELETE FROM subs WHERE endpoint = ?').bind(s.endpoint).run();
    return env.DB.prepare('UPDATE subs SET prox = ? WHERE endpoint = ?').bind(siguienteAzar(s.tz, Math.max(ahora, s.prox) + 60000), s.endpoint).run();
  }));
}

export default {
  fetch: (req, env) => peticion(req, env).catch(() => resp(req, { error: 'interno' }, 500)),
  scheduled: (ev, env, ctx) => ctx.waitUntil(ronda(env))
};

// Para pruebas locales
export { cifrar, siguiente, partes, firmaVapid, siguienteAzar, avisoPara, franjaDe };
