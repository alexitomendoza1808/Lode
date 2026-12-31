/* LODE · Perfil de entrenador (v271, en prueba: solo el creador).
   Se carga al abrirlo. Vive en su propio «shadow root»: los estilos de la app no lo tocan ni él a la app.
   abrir(ctx)        panel del dueño o entrenador (con ctx.demo, usuarios inventados y sin servidor)
   miembro(ctx, cod) «Mi gimnasio»: el usuario ve qué comparte, acepta o se sale
   admin(ctx)        el creador da de alta gimnasios
   resumir(det)      resumen ligero de los entrenos de una persona (se calcula en su teléfono)
   ctx: { api(ruta, body, conClave), usuario, demo, instalar }
   det: { meta, obj, ses: [{ f: inicio, d: minutos, n: rutina, ej: [{ n, m: músculo, x: [secundarios], s: [[kg, reps, tipo, series]] }] }] } */
(() => {
  'use strict';
  const DIA = 864e5, dos = (n) => String(n).padStart(2, '0');
  const N = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 }), n1 = (v) => N.format(v);
  const plural = (n, a, b) => n1(n) + ' ' + (n === 1 ? a : b);
  const dia0 = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const mas = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
  const lunes = (t) => { const d = new Date(dia0(t)); return mas(d.getTime(), -((d.getDay() + 6) % 7)); };
  const difDias = (a, b) => Math.round((dia0(a) - dia0(b)) / DIA);
  const corta = (t) => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '');
  const haceDias = (t) => { const n = difDias(Date.now(), t); return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : 'hace ' + n + ' días'; };
  const e1 = (kg, r) => kg * (1 + r / 30);
  const LB = 0.45359237;
  let uni = 'kg'; try { uni = localStorage.getItem('lode.entrenador.uni') === 'lb' ? 'lb' : 'kg'; } catch (e) { /* nada */ }
  const pesoN = (kg) => (uni === 'lb' ? Math.round(kg / LB) : Math.round(kg * 10) / 10), peso = (kg) => n1(pesoN(kg)) + ' ' + uni;
  const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], DIAS_L = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const GRUPOS = { pecho: 'Pecho', espalda: 'Espalda', hombros: 'Hombros', brazos: 'Brazos', abdomen: 'Abdomen', cuadriceps: 'Cuádriceps', posterior: 'Glúteos e isquios', pantorrillas: 'Pantorrillas' };
  const GRUPO = { pecho_sup: 'pecho', pecho_med: 'pecho', pecho_inf: 'pecho', delt_ant: 'hombros', delt_lat: 'hombros', delt_post: 'hombros', trap_sup: 'espalda', trap_med: 'espalda', dorsal: 'espalda', romboides: 'espalda',
    biceps: 'brazos', triceps: 'brazos', antebrazo: 'brazos', abs_sup: 'abdomen', abs_inf: 'abdomen', oblicuos: 'abdomen', gluteos: 'posterior', isquios: 'posterior', cuadriceps: 'cuadriceps', aductores: 'cuadriceps', pantorrillas: 'pantorrillas' };
  const OBJ = { fuerza: ['Fuerza', 3, 6], hipertrofia: ['Ganar músculo', 8, 12], resistencia: ['Resistencia', 12, 20] };

  /* ---------- cuentas sobre los entrenos de una persona ---------- */
  const efectivas = (e) => e.s.filter((s) => s[2] !== 'w'), nSeries = (e) => efectivas(e).reduce((a, s) => a + (s[3] || 1), 0);
  const volumen = (x) => x.ej.reduce((a, e) => a + efectivas(e).reduce((b, s) => b + s[0] * s[1] * (s[3] || 1), 0), 0);
  function porEjercicio(det) { // [{ n, m, h: [{ f, v, kg, r, s }] }], del más hecho al menos
    const m = new Map();
    (det.ses || []).slice().sort((a, b) => a.f - b.f).forEach((x) => x.ej.forEach((e) => {
      const s = efectivas(e); if (!s.length) return;
      const o = m.get(e.n) || { n: e.n, m: e.m, h: [] };
      const mejor = s.reduce((a, b) => (e1(b[0], b[1]) + (b[0] ? 0 : b[1] / 1e3) > e1(a[0], a[1]) + (a[0] ? 0 : a[1] / 1e3) ? b : a));
      o.h.push({ f: x.f, v: mejor[0] > 0 ? e1(mejor[0], mejor[1]) : 0, kg: mejor[0], r: mejor[1], s }); m.set(e.n, o);
    }));
    return [...m.values()].map((o) => { // con peso corporal se mide en repeticiones
      o.reps = !o.h.some((x) => x.v > 0); if (o.reps) o.h.forEach((x) => { x.v = x.r; }); else o.h = o.h.filter((x) => x.v > 0);
      return o;
    }).filter((o) => o.h.length).sort((a, b) => b.h.length - a.h.length);
  }
  function tendencia(o, ahora) { // cómo va un ejercicio
    const h = o.h, u = h[h.length - 1];
    let rec = h[0]; h.forEach((x) => { if (x.v > rec.v * 1.005) rec = x; });
    const antes = h.filter((x) => x.f < ahora - 28 * DIA), ref = antes.length ? Math.max(...antes.slice(-4).map((x) => x.v)) : h[0].v;
    const ahoraV = Math.max(...h.slice(-3).map((x) => x.v)), pct = ref ? (ahoraV / ref - 1) * 100 : 0;
    const sinSubir = Math.floor((u.f - rec.f) / (7 * DIA)), desdeRec = h.filter((x) => x.f > rec.f).length;
    return { rec, u, pct, sem: sinSubir, estancado: sinSubir >= 4 && desdeRec >= 4 && ahora - u.f < 21 * DIA, sube: antes.length > 0 && pct >= 2.5 };
  }
  function resumir(det, ahora = Date.now()) {
    const ses = (det.ses || []).slice().sort((a, b) => a.f - b.f), ej = porEjercicio(det), r = { meta: det.meta || 3, obj: det.obj || 'hipertrofia', tot: ses.length, d: [], rec: [], est: [], mej: [], mus: {} };
    ses.filter((x) => x.f > ahora - 91 * DIA).forEach((x) => r.d.push([x.f, x.d || 0, x.ej.reduce((a, e) => a + nSeries(e), 0), Math.round(volumen(x))]));
    r.ult = ses.length ? ses[ses.length - 1].f : 0;
    ej.forEach((o) => {
      const t = tendencia(o, ahora);
      if (o.h.length >= 3 && t.rec !== o.h[0] && t.rec.f > ahora - 30 * DIA) r.rec.push({ e: o.n, kg: t.rec.kg, r: t.rec.r, f: t.rec.f });
      if (t.estancado) r.est.push({ e: o.n, sem: t.sem });
      if (t.sube) r.mej.push({ e: o.n, pct: Math.round(t.pct) });
    });
    r.rec.sort((a, b) => b.f - a.f); r.est.sort((a, b) => b.sem - a.sem); r.mej.sort((a, b) => b.pct - a.pct);
    r.rec = r.rec.slice(0, 8); r.est = r.est.slice(0, 6); r.mej = r.mej.slice(0, 6);
    Object.keys(GRUPOS).forEach((k) => { r.mus[k] = 0; });
    ses.filter((x) => x.f > ahora - 28 * DIA).forEach((x) => x.ej.forEach((e) => {
      const n = nSeries(e), p = GRUPO[e.m]; if (p) r.mus[p] += n;
      new Set((e.x || []).map((k) => GRUPO[k])).forEach((g) => { if (g && g !== p) r.mus[g] += n / 2; }); // los músculos que ayudan cuentan la mitad
    }));
    Object.keys(r.mus).forEach((k) => { r.mus[k] = Math.round(r.mus[k] / 4 * 10) / 10; });
    return r;
  }
  const diasEn = (d, a, b) => new Set(d.filter((x) => x[0] >= a && x[0] < b).map((x) => dia0(x[0]))).size;
  const ESTADOS = { ausente: ['Ausente', 'mal', '!'], baja: ['Bajó el ritmo', 'ojo', '↓'], nuevo: ['Nuevo', 'azul', '+'], estancado: ['Sin progreso', 'ojo', '='], poco: ['Viene poco', 'ojo', '↓'], bien: ['Al día', 'bien', '✓'], espera: ['Sin datos', 'gris', '…'] };
  const GUIA = { // lo mismo en la ayuda, al filtrar y en la ficha: [qué significa, qué hacer]
    ausente: ['10 días o más sin registrar un entreno.', 'Escríbele hoy. Mientras menos días pasen, más fácil es que vuelva.'],
    baja: ['Está entrenando mucho menos que el mes pasado.', 'Pregúntale si cambió su horario y ofrécele menos días por semana.'],
    poco: ['No llega a los días que se propuso.', 'Bájale la meta o dale una rutina más corta que sí pueda cumplir.'],
    estancado: ['Lleva 4 semanas o más sin subir en varios ejercicios.', 'Entra a su ficha y cámbiale el peso o las repeticiones.'],
    nuevo: ['Acaba de unirse.', 'Acompáñalo en sus primeros entrenos: es cuando más gente se va.'],
    espera: ['Aceptó compartir, pero todavía no llega ningún entreno.', 'Pídele que abra Lode con internet y registre su entreno ahí.'],
    bien: ['Cumple los días que se propuso.', 'Felicítalo: también cuenta.'] };
  function analizar(m, ahora = Date.now()) { // añade a cada usuario lo que se calcula con la fecha de hoy
    const r = m.res || { d: [], meta: 3, rec: [], est: [], mej: [], mus: {}, tot: 0, ult: 0 }, L = lunes(ahora), a = { r };
    a.sem = []; for (let i = 11; i >= 0; i--) a.sem.push(diasEn(r.d, mas(L, -7 * i), mas(L, -7 * i + 7)));
    a.hoyN = a.sem[11]; a.meta = r.meta || 3;
    a.sin = r.ult ? difDias(ahora, r.ult) : null;
    // ritmo en días corridos (no en semanas del calendario): un lunes no parece una mala semana
    a.rit = diasEn(r.d, mas(dia0(ahora), -13), ahora + DIA) / 2;
    a.prev = diasEn(r.d, mas(dia0(ahora), -41), mas(dia0(ahora), -13)) / 4;
    const sems = Math.max(1, Math.min(4, Math.ceil((ahora - Math.max(Math.min(m.desde || 0, r.d.length ? r.d[0][0] : Infinity), 0)) / (7 * DIA))));
    a.prom = diasEn(r.d, mas(dia0(ahora), -7 * sems + 1), ahora + DIA) / sems;
    a.cumple = Math.min(100, Math.round(a.prom / a.meta * 100));
    a.racha = 0; for (let i = 10; i >= 0 && a.sem[i] >= a.meta; i--) a.racha++; if (a.hoyN >= a.meta) a.racha++;
    a.durs = r.d.filter((x) => x[0] > ahora - 28 * DIA && x[1] > 0).map((x) => x[1]); a.dur = a.durs.length ? Math.round(a.durs.reduce((x, y) => x + y, 0) / a.durs.length) : 0;
    const nuevo = difDias(ahora, m.desde) <= 14 && r.tot < 6;
    a.est = !m.res ? 'espera' : !r.tot ? (difDias(ahora, m.desde) > 7 ? 'ausente' : 'nuevo') : a.sin >= 10 ? 'ausente' : nuevo ? 'nuevo' : a.prev >= 1.75 && a.rit <= a.prev * 0.6 ? 'baja' : (r.est || []).length >= 2 && r.est.length > (r.mej || []).length ? 'estancado' : a.cumple < 60 ? 'poco' : 'bien';
    a.recSem = (r.rec || []).filter((x) => x.f >= mas(dia0(ahora), -6));
    a.motivo = { poco: 'Entrena ' + n1(a.prom) + ' de los ' + a.meta + ' días de su meta', espera: 'Aceptó, pero aún no llega ningún entreno', ausente: r.tot ? 'Lleva ' + a.sin + ' días sin entrenar' : 'Se unió ' + haceDias(m.desde) + ' y no ha empezado',
      baja: 'Pasó de ' + n1(a.prev) + ' a ' + n1(a.rit) + (n1(a.rit) === '1' ? ' día' : ' días') + ' por semana', nuevo: r.tot ? 'Lleva ' + plural(r.tot, 'entreno', 'entrenos') + ' desde que empezó' : 'Se unió ' + haceDias(m.desde) + ', falta su primer entreno',
      estancado: r.est && r.est.length ? 'Sin subir en ' + r.est[0].e + ' desde hace ' + r.est[0].sem + ' semanas' : '', bien: a.racha >= 2 ? a.racha + ' semanas seguidas cumpliendo su meta' : 'Entrena ' + n1(a.prom) + ' días por semana' }[a.est];
    m.a = a; return m;
  }
  const primero = (m) => (m.nombre || '@' + m.u).split(' ')[0];
  function mensaje(m, tipo) {
    const a = m.a, n = primero(m), r = a.r;
    if (tipo === 'felicita' && a.recSem.length) { const x = a.recSem[0]; return '¡' + n + ', qué gran semana! 💪 Nueva marca en ' + x.e + ': ' + (x.kg ? peso(x.kg) + ' × ' + x.r : x.r + ' repeticiones') + '. Se nota el trabajo, ¡sigue así!'; }
    if (tipo === 'felicita') return '¡' + n + ', llevas ' + a.racha + ' semanas seguidas cumpliendo tu meta! 👏 Esa constancia es lo que da resultados.';
    return { espera: 'Hola, ' + n + '. Ya estás en el grupo del gimnasio en Lode. Abre la app con internet para que me lleguen tus entrenos y pueda ayudarte mejor.',
      ausente: r.tot ? 'Hola, ' + n + '. Hace ' + a.sin + ' días que no te vemos por aquí, ¿todo bien? Si quieres, preparamos un entreno corto para retomar esta semana. ¿Qué día te queda mejor?' : 'Hola, ' + n + '. ¡Qué bueno tenerte en el gimnasio! ¿Te ayudo con tu primer entreno? Dime qué día puedes y lo hacemos juntos.',
      baja: 'Hola, ' + n + '. Vi que estas semanas has podido venir menos. ¿Se complicó el horario? Podemos ajustar tu rutina a ' + Math.max(2, Math.round(a.rit) + 1) + ' días para que sigas avanzando.',
      nuevo: 'Hola, ' + n + '. ¿Cómo te has sentido en tus primeros días? Si tienes dudas con algún ejercicio o con el peso, dime y lo revisamos.',
      estancado: 'Hola, ' + n + '. Llevas varias semanas con el mismo peso en ' + (r.est[0] || { e: '' }).e + '. Es normal, te ayudo a cambiar el plan para que vuelvas a subir. ¿Lo vemos en tu próximo entreno?',
      poco: 'Hola, ' + n + '. Tu meta son ' + a.meta + ' días por semana y estas semanas has venido alrededor de ' + n1(a.prom) + '. ¿Te sirve si armamos una rutina más corta o con menos días para que te sea fácil cumplirla?',
      bien: 'Hola, ' + n + '. Vas muy bien, ' + n1(a.prom) + ' días por semana. ¿Cómo te sientes con tu rutina? ¿Quieres que ajustemos algo?' }[a.est];
  }

  /* ---------- usuarios inventados (para verlo sin servidor) ---------- */
  function demoDatos() {
    let sem = 20261230; const az = () => { sem = (sem * 1664525 + 1013904223) >>> 0; return sem / 4294967296; };
    const T = { // [nombre, músculo, secundarios, kg de partida]
      Empuje: [['Press de banca con barra', 'pecho_med', ['triceps', 'delt_ant'], 45], ['Press inclinado con mancuernas', 'pecho_sup', ['delt_ant', 'triceps'], 32], ['Press militar con barra', 'delt_ant', ['triceps'], 27.5], ['Elevaciones laterales con mancuernas', 'delt_lat', [], 12], ['Extensión de tríceps en polea', 'triceps', [], 22.5]],
      Jalón: [['Jalón al pecho', 'dorsal', ['biceps'], 45], ['Remo con barra', 'dorsal', ['romboides', 'biceps'], 40], ['Remo sentado en polea', 'romboides', ['dorsal', 'biceps'], 42.5], ['Face pull', 'delt_post', ['trap_med'], 20], ['Curl con barra', 'biceps', ['antebrazo'], 22.5]],
      Pierna: [['Sentadilla con barra', 'cuadriceps', ['gluteos'], 55], ['Peso muerto rumano', 'isquios', ['gluteos'], 50], ['Prensa de pierna', 'cuadriceps', ['gluteos'], 110], ['Curl femoral acostado', 'isquios', [], 30], ['Elevación de pantorrillas de pie', 'pantorrillas', [], 45], ['Plancha', 'abs_sup', ['oblicuos'], 0]]
    };
    const G = [['Andrea López', 'fijo', 4, .8], ['Carlos Méndez', 'ausente', 4, 1.1], ['Daniela Ruiz', 'fijo', 5, .75], ['Eduardo Salas', 'plano', 4, 1.3], ['Fernanda Torres', 'baja', 4, .7], ['Gabriel Núñez', 'fijo', 3, 1.1], ['Héctor Vega', 'irregular', 3, 1], ['Isabel Cano', 'nuevo', 3, .6],
      ['Jorge Rivas', 'fijo', 5, 1.35], ['Karla Ortiz', 'plano', 4, .8], ['Luis Peña', 'ausente', 3, 1], ['Mariana Soto', 'fijo', 4, .7], ['Nicolás Bravo', 'baja', 5, 1.2], ['Olivia Lara', 'irregular', 3, .65], ['Pablo Ibarra', 'fijo', 4, 1.25], ['Regina Flores', 'nuevo', 3, .6], ['Samuel Cruz', 'nuevo0', 3, 1],
      ['Teresa Gil', 'fijo', 3, .65], ['Ulises Mora', 'irregular', 4, 1.05], ['Valeria Reyes', 'fijo', 4, .75], ['Ximena Rojas', 'baja', 3, .6], ['Yahir Campos', 'fijo', 4, 1.1], ['Zoe Aguilar', 'espera', 3, .7]];
    const hoy = Date.now(), dets = {};
    const usuarios = G.map(([nombre, tipo, meta, f], i) => {
      const u = nombre.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').replace(' ', '.'), ses = [], hora = [7, 18, 19, 8, 20, 17, 13][i % 7];
      const desde = tipo.startsWith('nuevo') || tipo === 'espera' ? mas(hoy, -(5 + i % 5)) : mas(hoy, -(100 + i * 9 % 60)), dias = [[0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4]][Math.min(2, meta - 3)], fin = tipo === 'ausente' ? 11 + i : 0, orden = ['Empuje', 'Jalón', 'Pierna'];
      let k = i % 3, hechas = 0;
      if (tipo !== 'nuevo0' && tipo !== 'espera') for (let q = difDias(hoy, desde); q >= fin; q--) {
        const t = mas(dia0(hoy), -q), dw = (new Date(t).getDay() + 6) % 7, corr = (dw + (i % 2)) % 7;
        if (!dias.includes(corr)) continue;
        if (az() > (tipo === 'irregular' ? .55 : tipo === 'baja' && q < 14 ? .3 : .96)) continue;
        const ini = t + (hora * 60 + Math.round(az() * 50)) * 6e4; if (ini > hoy - 36e5) continue;
        const dia = orden[k++ % 3], av = difDias(t, desde) / 7, sube = tipo === 'plano' ? Math.min(av, 5) : av; hechas++;
        ses.push({ f: ini, d: 48 + Math.round(az() * 26), n: dia, ej: T[dia].filter(() => az() < .95).map(([n, m, x, kg], j) => {
          const p = kg ? Math.max(2.5, Math.round(kg * f * (1 + sube * (.013 + (j % 3) * .004)) / (kg < 25 ? 1 : 2.5)) * (kg < 25 ? 1 : 2.5)) : 0;
          return { n, m, x, s: Array.from({ length: 3 + (j < 2 ? 1 : 0) }, (_, s) => [p, kg ? Math.max(5, (j < 3 ? 10 : 12) - Math.floor(s * az() * 1.7)) : 40 + Math.round(sube * 2), '', 1]) };
        }) });
      }
      const det = { meta, obj: ['hipertrofia', 'fuerza', 'hipertrofia', 'resistencia'][i % 4], ses, rut: tipo === 'nuevo0' ? [] : orden.map((n) => ({ n, e: T[n].map((x) => [x[0], 3, 10]) })) }; dets[u] = det;
      return { u, nombre, mini: '', desde, ts: ses.length ? ses[ses.length - 1].f + 4e6 : 0, nota: { 'Eduardo Salas': 'Molestia en el hombro derecho: evitar press militar pesado.\nCompite en marzo.', 'Fernanda Torres': 'Cambió de turno en el trabajo. Prefiere mañanas.' }[nombre] || '', contacto: nombre === 'Luis Peña' ? mas(hoy, -2) : 0, res: tipo === 'espera' ? null : resumir(det) };
    });
    return { usuarios, dets };
  }
  let DEMO = null;
  async function demoApi(ruta, body) {
    DEMO = DEMO || Object.assign(demoDatos(), { gym: { id: 'demo', nombre: 'Gimnasio de ejemplo', codigo: 'LQDE24' }, equipo: [{ usuario: 'dueno.ejemplo', nombre: 'Dueño de ejemplo', rol: 'dueño' }, { usuario: 'coach.ejemplo', nombre: 'Coach de ejemplo', rol: 'entrenador' }], miembro: null });
    const [r, q] = ruta.split('?'), p = new URLSearchParams(q || ''), D = DEMO, m = (u) => D.usuarios.find((x) => x.u === u);
    await new Promise((ok) => setTimeout(ok, 120));
    if (r === '/gym/mio') return { miembro: D.miembro, equipo: [{ id: 'demo', nombre: D.gym.nombre, rol: 'dueño' }] };
    if (r === '/gym/info') { if (p.get('c') !== D.gym.codigo) throw new Error('Ese código no existe. En esta demostración usa ' + D.gym.codigo + '.'); return { nombre: D.gym.nombre, equipo: D.equipo }; }
    if (r === '/gym/unirse') { D.miembro = { gym: 'demo', nombre: D.gym.nombre, desde: Date.now(), ts: 0 }; return D.miembro; }
    if (r === '/gym/salir') { D.miembro = null; return {}; }
    if (r === '/gym/datos') { if (D.miembro) D.miembro.ts = Date.now(); return {}; }
    if (r === '/gym/panel') return { gym: D.gym, rol: 'dueño', equipo: D.equipo, usuarios: D.usuarios };
    if (r === '/gym/usuario') return { det: D.dets[p.get('u')] };
    if (r === '/gym/nota') { const x = m(body.u); if (typeof body.nota === 'string') x.nota = body.nota; if (body.contacto) x.contacto = Date.now(); return { contacto: x.contacto }; }
    if (r === '/gym/quitar') { D.usuarios = D.usuarios.filter((x) => x.u !== body.u); return {}; }
    if (r === '/gym/codigo') { D.gym.codigo = 'NVA' + Math.floor(222 + Math.random() * 700); return { codigo: D.gym.codigo }; }
    if (r === '/gym/equipo') { if (body.quitar) D.equipo = D.equipo.filter((x) => x.usuario !== body.u); else D.equipo.push({ usuario: body.u.replace(/^@/, ''), nombre: '', rol: 'entrenador' }); return {}; }
    throw new Error('ruta');
  }

  /* ---------- código QR (versión 3, corrección M, bytes: hasta 42 letras) ---------- */
  function qr(txt) {
    const by = [...new TextEncoder().encode(txt)]; if (by.length > 42) return null;
    const bits = []; const pon = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };
    pon(4, 4); pon(by.length, 8); by.forEach((b) => pon(b, 8)); pon(0, Math.min(4, 352 - bits.length)); while (bits.length % 8) bits.push(0);
    const d = []; for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; d.length < 44; i++) d.push(i % 2 ? 17 : 236);
    const E = [], L = []; for (let i = 0, x = 1; i < 255; i++) { E[i] = x; L[x] = i; x <<= 1; if (x > 255) x ^= 285; }
    const mul = (a, b) => (a && b ? E[(L[a] + L[b]) % 255] : 0);
    let g = [1]; for (let i = 0; i < 26; i++) { const h = new Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= mul(c, E[i]); }); g = h; }
    const r = d.concat(new Array(26).fill(0)); for (let i = 0; i < 44; i++) { const c = r[i]; if (c) g.forEach((x, j) => { r[i + j] ^= mul(x, c); }); }
    const cod = d.concat(r.slice(44)), S = 29, M = Array.from({ length: S }, () => new Array(S).fill(null));
    const cua = (y, x) => { for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) if (M[y + i] && x + j >= 0 && x + j < S) M[y + i][x + j] = +(i >= 0 && i < 7 && j >= 0 && j < 7 && (i % 6 === 0 || j % 6 === 0 || (i > 1 && i < 5 && j > 1 && j < 5))); };
    cua(0, 0); cua(0, 22); cua(22, 0);
    for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) M[22 + i][22 + j] = +(Math.max(Math.abs(i), Math.abs(j)) !== 1);
    for (let i = 8; i < 21; i++) M[6][i] = M[i][6] = +(i % 2 === 0);
    let f = 0; let v = f << 10; for (let i = 4; i >= 0; i--) if (v >> (i + 10) & 1) v ^= 1335 << i; f = (f << 10 | v) ^ 21522; // corrección M (00) + máscara 0
    for (let i = 0; i < 15; i++) { const b = f >> i & 1; M[i < 6 ? i : i < 8 ? i + 1 : S - 15 + i][8] = b; M[8][i < 8 ? S - 1 - i : i < 9 ? 7 : 14 - i] = b; } M[21][8] = 1;
    let n = 0, y = S - 1, dir = -1; for (let x = S - 1; x > 0; x -= 2) { if (x === 6) x--; for (;;) { for (let c = 0; c < 2; c++) if (M[y][x - c] === null) { const b = n < 560 ? cod[n >> 3] >> (7 - n % 8) & 1 : 0; n++; M[y][x - c] = b ^ +((y + x - c) % 2 === 0); } y += dir; if (y < 0 || y >= S) { y -= dir; dir = -dir; break; } } }
    return M;
  }

  /* ---------- piezas de pantalla ---------- */
  const ANCHO = () => (innerWidth < 760 ? 360 : 520); // ancho del dibujo: así las letras se leen igual en teléfono y computadora
  const SVG = 'http://www.w3.org/2000/svg';
  function h(t, a, ...hijos) {
    const [tag, ...cl] = t.split('.'), e = document.createElement(tag || 'div'); if (cl.length) e.className = cl.join(' ');
    if (tag === 'button') e.type = 'button';
    for (const k in a || {}) { const v = a[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
    hijos.flat(3).forEach((x) => { if (x != null && x !== false) e.append(x); }); return e;
  }
  function s(tag, a, ...hijos) { const e = document.createElementNS(SVG, tag); for (const k in a || {}) e.setAttribute(k, a[k]); hijos.flat().forEach((x) => x != null && e.append(x)); return e; }
  const CSS = `
:host { all: initial; position: fixed; inset: 0; z-index: 9000; }
* { box-sizing: border-box; margin: 0; } [hidden] { display: none !important; }
.app { --az: #3987e5; --t: #f4f6fb; --t2: #aab2c2; --t3: #7f889b; --sup: #11141c; --raya: rgba(255,255,255,.09); --bien: #0ca30c; --ojo: #fab219; --mal: #e66767;
  position: absolute; inset: 0; display: flex; flex-direction: column; background: #080a10; color: var(--t); font: 400 16px/1.45 'Montserrat Lode', -apple-system, system-ui, sans-serif; -webkit-font-smoothing: antialiased; color-scheme: dark; }
button, input, textarea, select { font: inherit; color: inherit; } button { cursor: pointer; background: none; border: 0; padding: 0; text-align: inherit; }
:focus-visible { outline: 2px solid #86b6ef; outline-offset: 2px; }
.cab { display: flex; align-items: center; gap: 12px; padding: calc(12px + env(safe-area-inset-top, 0px)) 16px 10px; } .cab > div { flex: 1; min-width: 0; }
.cab h1 { font-size: 1.22rem; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .cab p { font-size: .8rem; color: var(--t2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.red { flex: none; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.07); } .red svg { width: 20px; height: 20px; }
.demo { padding: 7px 16px; font-size: .8rem; text-align: center; background: #1b2436; color: #cfe0fb; }
.nav { display: flex; gap: 4px; padding: 0 12px; border-bottom: 1px solid var(--raya); overflow-x: auto; scrollbar-width: none; }
.nav button { flex: 1 0 auto; text-align: center; min-height: 46px; padding: 0 12px; font-size: .92rem; font-weight: 500; color: var(--t2); border-bottom: 2px solid transparent; } .nav button[aria-selected=true] { color: var(--t); border-color: var(--az); }
.cont { flex: 1; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; } .dentro { max-width: 1120px; margin: 0 auto; padding: 18px 16px calc(48px + env(safe-area-inset-bottom, 0px)); display: grid; gap: 28px; grid-template-columns: minmax(0, 1fr); }
h2 { font-size: 1.06rem; font-weight: 600; } h2 + .sub, .sub { font-size: .84rem; color: var(--t2); } .sub { margin-top: 2px; } section > h2 { margin-bottom: 0; } section > .sub { margin-bottom: 12px; } section > h2:has(+ :not(.sub)) { margin-bottom: 12px; }
.frase { font-size: 1.24rem; line-height: 1.4; font-weight: 400; letter-spacing: -.01em; color: var(--t2); text-wrap: pretty; } .frase b { color: var(--t); font-weight: 600; }
.cifras { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1px; background: var(--raya); border-radius: 16px; overflow: hidden; } .cifras > div { background: var(--sup); padding: 14px 16px; } .cifras span { font-size: .8rem; color: var(--t2); display: block; } .cifras b { font-size: 1.62rem; font-weight: 500; letter-spacing: -.02em; line-height: 1.25; } .cifras small { display: block; font-size: .78rem; color: var(--t3); }
.lista { display: grid; } .lista > * { border-top: 1px solid var(--raya); } .lista > :first-child { border-top: 0; }
.per { display: grid; grid-template-columns: 42px minmax(0, 1fr) auto; gap: 12px; align-items: center; width: 100%; padding: 11px 0; min-height: 64px; } .per strong { display: block; font-weight: 500; font-size: .98rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .per small { display: block; font-size: .82rem; color: var(--t2); line-height: 1.35; } .per small.ya { color: var(--t3); }
.av { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; background: #1d2433; color: #cfd8ea; font-size: .84rem; font-weight: 600; background-size: cover; background-position: center; }
.est { display: inline-flex; align-items: center; gap: 6px; font-size: .78rem; font-weight: 500; color: var(--t); white-space: nowrap; } .est i { font: 700 11px/17px -apple-system, system-ui, sans-serif; width: 17px; height: 17px; text-align: center; border-radius: 50%; color: #080a10; background: var(--t3); } .est.bien i { background: #35c235; } .est.ojo i { background: var(--ojo); } .est.mal i { background: var(--mal); } .est.azul i { background: #6da7ec; }
.fila-at { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; }
.b { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 16px; border-radius: 12px; font-size: .92rem; font-weight: 500; background: rgba(255,255,255,.08); text-decoration: none; color: var(--t); } .b.pri { background: #256abf; color: #fff; } .b.chi { min-height: 40px; padding: 0 13px; font-size: .84rem; } .b.rojo { color: #ff9d9d; } .b[disabled] { opacity: .45; } @media (hover: hover) { .b:hover { background: rgba(255,255,255,.14); } .b.pri:hover { background: #2a78d6; } }
.bots { display: flex; flex-wrap: wrap; gap: 8px; } .bots + * { margin-top: 14px; }
.chips { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; margin: 0 -16px; padding: 2px 16px; } .chips button { flex: none; min-height: 40px; padding: 0 14px; border-radius: 20px; font-size: .86rem; background: rgba(255,255,255,.06); color: var(--t2); } .chips button[aria-pressed=true] { background: #e9eefa; color: #0b0e15; font-weight: 500; }
.campo { width: 100%; min-height: 46px; border-radius: 12px; border: 1px solid rgba(255,255,255,.16); background: var(--sup); padding: 10px 14px; font-size: 16px; } textarea.campo { min-height: 96px; resize: vertical; display: block; } .campo::placeholder { color: var(--t3); }
svg text { font: 500 11px 'Montserrat Lode', -apple-system, system-ui, sans-serif; fill: var(--t2); } svg text.v { fill: var(--t); font-weight: 600; font-size: 12px; } .g { position: relative; } .g svg { display: block; width: 100%; height: auto; overflow: visible; touch-action: pan-y; }
.tip { position: absolute; z-index: 3; transform: translate(-50%, -100%); padding: 7px 10px; border-radius: 9px; background: #e9eefa; color: #0b0e15; font-size: .8rem; line-height: 1.3; font-weight: 500; white-space: nowrap; pointer-events: none; }
.tabla { width: 100%; border-collapse: collapse; font-size: .86rem; font-variant-numeric: tabular-nums; } .tabla th { font-weight: 500; font-size: .78rem; color: var(--t2); text-align: center; padding: 6px 2px; } .tabla td { border-top: 1px solid var(--raya); padding: 4px 2px; text-align: center; height: 46px; } .tabla th:first-child, .tabla td:first-child { text-align: left; } .tabla td:first-child button { display: block; width: 100%; min-height: 40px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tabla.fija { table-layout: fixed; } .tabla .hoy { color: var(--t); font-weight: 600; }
.ok { display: inline-block; width: 20px; height: 20px; border-radius: 6px; background: var(--az); color: #fff; font: 700 12px/20px -apple-system, sans-serif; } .nada { display: inline-block; width: 20px; height: 20px; border-radius: 6px; border: 1px solid rgba(255,255,255,.13); } .ok, .nada { vertical-align: middle; } .nada.f { border-style: dotted; opacity: .5; }
.dos { display: grid; gap: 28px; grid-template-columns: minmax(0, 1fr); } .tarj { background: var(--sup); border-radius: 16px; padding: 16px; } .tarj p + p { margin-top: 10px; } .texto { white-space: pre-wrap; font-size: .92rem; line-height: 1.55; }
.ej { padding: 13px 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; width: 100%; } .ej strong { font-weight: 500; font-size: .95rem; } .ej small { font-size: .82rem; color: var(--t2); } .ej .d { text-align: right; font-size: .9rem; } .ej .paso { grid-column: 1 / -1; }
details summary { list-style: none; cursor: pointer; padding: 13px 0; min-height: 48px; display: flex; justify-content: space-between; gap: 12px; font-size: .93rem; font-weight: 500; } summary::-webkit-details-marker { display: none; } summary span { color: var(--t2); font-weight: 400; font-size: .84rem; text-align: right; } details ul { padding: 0 0 14px; list-style: none; font-size: .86rem; color: var(--t2); display: grid; gap: 7px; } details li b { color: var(--t); font-weight: 500; display: block; }
.velo { position: absolute; inset: 0; z-index: 5; background: rgba(4,6,10,.66); display: grid; align-items: end; justify-items: center; } .hoja { width: 100%; max-width: 560px; max-height: 92%; overflow-y: auto; background: #161a24; border-radius: 22px 22px 0 0; padding: 20px 18px calc(22px + env(safe-area-inset-bottom, 0px)); display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); animation: sube .26s cubic-bezier(.2,.85,.25,1); } @keyframes sube { from { transform: translateY(40px); opacity: 0; } }
.hoja h2 { font-size: 1.2rem; } .qr { background: #fff; padding: 14px; border-radius: 14px; width: min(230px, 62vw); justify-self: center; } .codigo { font: 600 1.9rem/1 ui-monospace, Menlo, monospace; letter-spacing: .16em; text-align: center; }
.av2 { position: absolute; left: 50%; bottom: calc(26px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 9; background: #e9eefa; color: #0b0e15; padding: 11px 18px; border-radius: 12px; font-size: .9rem; font-weight: 500; max-width: 88%; text-align: center; }
.vacio { padding: 34px 0; text-align: center; color: var(--t2); font-size: .94rem; } .marca { padding-left: 0; list-style: none; display: grid; gap: 9px; font-size: .94rem; } .marca li { display: grid; grid-template-columns: 20px 1fr; gap: 9px; } .marca li::before { content: '✓'; color: #6da7ec; font-weight: 700; } .marca.no li::before { content: '✕'; color: var(--t3); }
.acepta { display: grid; grid-template-columns: 24px 1fr; gap: 12px; font-size: .92rem; cursor: pointer; } .acepta input { width: 24px; height: 24px; accent-color: #3987e5; } .err { color: #ff9d9d; font-size: .88rem; }
.pasos { list-style: none; padding: 0; margin-bottom: 8px; display: grid; gap: 16px; } .pasos li { display: grid; grid-template-columns: 30px minmax(0, 1fr); gap: 12px; } .pasos i { font: 600 .92rem/30px 'Montserrat Lode', -apple-system, system-ui, sans-serif; width: 30px; height: 30px; border-radius: 50%; text-align: center; background: #1c3a63; color: #dbe9fd; } .pasos b { display: block; font-weight: 600; } .pasos span { font-size: .92rem; color: var(--t2); display: block; } .pasos b + span { margin-top: 1px; }
.grande { font-size: 1.5rem; line-height: 1.25; font-weight: 600; letter-spacing: -.02em; text-wrap: balance; } .grande + p { color: var(--t2); margin-top: 8px; } .guia { background: #131c2c; border-radius: 18px; padding: 18px; display: grid; gap: 16px; } .estrecho { display: grid; gap: 14px; max-width: 480px; width: 100%; } .enl { color: #8ebcf5; font-weight: 500; font-size: .92rem; min-height: 44px; text-align: left; }
.sig { display: grid; gap: 2px; padding: 12px 0; } .sig p { font-size: .9rem; color: var(--t2); } .sig p b { color: var(--t); font-weight: 500; } .cta { width: 100%; min-height: 52px; font-size: 1rem; font-weight: 600; } .plega { border-top: 1px solid var(--raya); border-bottom: 1px solid var(--raya); } .plega > div { padding: 4px 0 20px; } .plega summary::after { content: '+'; font-size: 1.3rem; line-height: 1; color: var(--t2); } .plega[open] summary::after { content: '−'; } .plega + .plega { border-top: 0; margin-top: -28px; }
@media (min-width: 760px) { .plega + .plega { margin-top: -40px; } .dentro { padding: 28px 28px 60px; gap: 40px; } .cab { padding-inline: 28px; } .nav { padding-inline: 24px; } .nav button { flex: 0 0 auto; padding-inline: 18px; } .cifras { grid-template-columns: repeat(4, 1fr); } .dos { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px; } .frase { font-size: 1.5rem; max-width: 34em; } .chips { margin: 0; padding: 2px 0; flex-wrap: wrap; } .velo { align-items: center; } .hoja { border-radius: 22px; padding: 26px; } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;
  const ico = { atras: 'M15 5l-7 7 7 7', cerrar: 'M6 6l12 12M18 6L6 18' };
  const pasos = (l) => h('ol.pasos', null, l.map(([t, d], i) => h('li', null, h('i', { 'aria-hidden': 'true' }, String(i + 1)), h('div', null, h('b', null, t), h('span', null, d)))));
  const plega = (t, ...x) => h('details.plega', null, h('summary', null, t), h('div', null, x));
  const PEDIR = 'https://wa.me/526591028510?text=' + encodeURIComponent('Hola Alejandro, quiero mi panel de entrenador en Lode.'); // el mismo contacto que ya sale en la app
  const icono = (k) => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: ico[k], fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  const estado = (k) => h('span.est.' + ESTADOS[k][1], null, h('i', { 'aria-hidden': 'true' }, ESTADOS[k][2]), ESTADOS[k][0]);
  function avatar(m) { const e = h('span.av', { 'aria-hidden': 'true' }); if (/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(m.mini || '')) e.style.backgroundImage = 'url(' + m.mini + ')'; else e.textContent = (m.nombre || m.u).split(/[ ._]/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase(); return e; }
  const cifras = (l) => h('div.cifras', null, l.map(([a, b, c]) => h('div', null, h('span', null, a), h('b', null, b), h('small', null, c || '\u00a0'))));

  function conTip(caja, svg, W, pts) { // pts: [{ x, y, t, marca }] en unidades del dibujo; se elige el más cercano en horizontal
    const tip = h('div.tip', { hidden: true }); caja.append(tip); const guia = s('line', { stroke: '#7f889b', 'stroke-width': 1, y1: 0, y2: 0, visibility: 'hidden' }); svg.prepend(guia);
    const ver = (ev) => { const r = svg.getBoundingClientRect(), k = r.width / W, x = (ev.clientX - r.left) / k, p = pts.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
      tip.hidden = false; tip.textContent = p.t; const an = tip.offsetWidth / 2; tip.style.left = Math.max(an, Math.min(r.width - an, p.x * k)) + 'px'; tip.style.top = p.y * k - 9 + 'px';
      if (p.base) { guia.setAttribute('x1', p.x); guia.setAttribute('x2', p.x); guia.setAttribute('y1', p.y); guia.setAttribute('y2', p.base); guia.setAttribute('visibility', 'visible'); } };
    svg.addEventListener('pointermove', ver); svg.addEventListener('pointerdown', ver); svg.addEventListener('pointerleave', () => { tip.hidden = true; guia.setAttribute('visibility', 'hidden'); });
  }
  function barras(vals, etq, tips, alt, meta) { // una serie; la semana en curso, más clara (aún no termina)
    const W = ANCHO(), H = 190, b0 = 160, max = Math.max(1, meta || 0, ...vals), n = vals.length, paso = W / n, an = Math.min(28, paso - (W < 400 ? 8 : 6)), y = (v) => b0 - v / max * 128, iMax = vals.indexOf(Math.max(...vals));
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': alt }), pts = [];
    svg.append(s('line', { x1: 0, x2: W, y1: b0, y2: b0, stroke: 'rgba(255,255,255,.2)' }));
    vals.forEach((v, i) => {
      const x = paso * i + (paso - an) / 2, yy = y(v), al = b0 - yy, r = Math.min(4, al);
      if (v) svg.append(s('path', { d: `M${x} ${b0}V${yy + r}q0 ${-r} ${r} ${-r}h${an - 2 * r}q${r} 0 ${r} ${r}V${b0}z`, fill: i === n - 1 ? '#86b6ef' : '#3987e5' }));
      if (i === n - 1 || i === iMax) svg.append(s('text', { x: x + an / 2, y: yy - 7, 'text-anchor': 'middle', class: 'v' }, n1(v)));
      if (i % 3 === (n - 1) % 3) svg.append(s('text', { x: i === n - 1 ? W : x + an / 2, y: b0 + 20, 'text-anchor': i === n - 1 ? 'end' : 'middle' }, etq[i]));
      pts.push({ x: x + an / 2, y: yy - (i === n - 1 || i === iMax ? 16 : 0), t: tips[i] });
    });
    if (meta) svg.append(s('line', { x1: 0, x2: W, y1: y(meta), y2: y(meta), stroke: '#aab2c2', 'stroke-dasharray': '4 4' }), s('text', { x: 0, y: y(meta) - 6 }, 'Meta: ' + meta));
    const c = h('div.g', null, svg); conTip(c, svg, W, pts); return c;
  }
  function linea(o) { // fuerza de un ejercicio en el tiempo
    const W = ANCHO(), H = 200, b0 = 168, iz = 4, de = 12, hs = o.h, val = (v) => (o.reps ? v : pesoN(v)), vs = hs.map((x) => val(x.v)), lo = Math.min(...vs), hi = Math.max(...vs), mg = (hi - lo) * .15 || hi * .05 || 1, a = lo - mg, b = hi + mg;
    const t0 = hs[0].f, t1 = hs[hs.length - 1].f, X = (t) => iz + (t1 > t0 ? (t - t0) / (t1 - t0) : 1) * (W - iz - de), Y = (v) => b0 - (v - a) / (b - a) * 138, un = o.reps ? ' reps' : ' ' + uni;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Progreso en ' + o.n }), P = hs.map((x, i) => ({ x: X(x.f), y: Y(vs[i]), base: b0, t: corta(x.f) + ' · ' + (o.reps ? x.r + ' reps' : peso(x.kg) + ' × ' + x.r + ' (máx. est. ' + n1(vs[i]) + ')') }));
    svg.append(s('line', { x1: 0, x2: W, y1: b0, y2: b0, stroke: 'rgba(255,255,255,.2)' }), s('polyline', { points: P.map((p) => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' '), fill: 'none', stroke: '#3987e5', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    const iM = vs.indexOf(hi), pon = (i, an) => { const p = P[i]; svg.append(s('circle', { cx: p.x, cy: p.y, r: 5, fill: '#3987e5', stroke: '#080a10', 'stroke-width': 2 }), s('text', { x: p.x, y: p.y - 11, 'text-anchor': an, class: 'v' }, n1(vs[i]) + un)); };
    pon(P.length - 1, 'end'); if (P[P.length - 1].x - P[iM].x > 90) pon(iM, P[iM].x < 40 ? 'start' : 'middle'); else if (P.length > 1 && P[P.length - 1].x > 120) pon(0, 'start');
    svg.append(s('text', { x: 0, y: H - 12 }, corta(t0)), s('text', { x: W, y: H - 12, 'text-anchor': 'end' }, corta(t1)));
    const c = h('div.g', null, svg); conTip(c, svg, W, P); return c;
  }
  function musculos(mus) { // series por semana y zona de referencia de 10 a 20
    const L = Object.keys(GRUPOS), W = ANCHO(), fh = 34, x0 = 142, H = L.length * fh + 26, max = Math.max(24, ...L.map((k) => mus[k] || 0)), X = (v) => x0 + v / max * (W - x0 - 40), svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Series por semana de cada grupo muscular' });
    svg.append(s('rect', { x: X(10), y: 0, width: X(20) - X(10), height: H - 24, fill: 'rgba(255,255,255,.07)' }), s('text', { x: X(10), y: H - 6, 'text-anchor': 'middle' }, '10'), s('text', { x: X(20), y: H - 6, 'text-anchor': 'middle' }, '20 series'));
    L.forEach((k, i) => { const v = mus[k] || 0, y = i * fh + 9, w = Math.max(0, X(v) - x0), r = Math.min(4, w); svg.append(s('text', { x: 0, y: y + 13, style: 'font-size:13px' }, GRUPOS[k])); if (w > 0) svg.append(s('path', { d: `M${x0} ${y}h${w - r}q${r} 0 ${r} ${r}v${16 - 2 * r}q0 ${r} ${-r} ${r}h${r - w}z`, fill: '#3987e5' })); svg.append(s('text', { x: x0 + w + 8, y: y + 13, class: 'v' }, n1(v))); });
    return h('div.g', null, svg);
  }
  function calor(us) { // cuántos entrenos empiezan en cada día y franja (últimos 28 días)
    const F = [['Mañana', 0, 12], ['Tarde', 12, 18], ['Noche', 18, 24]], C = ['#161c29', '#0d366b', '#184f95', '#256abf', '#3987e5'], m = F.map(() => new Array(7).fill(0)), d0 = Date.now() - 28 * DIA;
    us.forEach((u) => u.a.r.d.forEach((x) => { if (x[0] < d0) return; const t = new Date(x[0]), hh = t.getHours(); m[F.findIndex((f) => hh >= f[1] && hh < f[2])][(t.getDay() + 6) % 7]++; }));
    const mx = Math.max(1, ...m.flat());
    const t = h('table.tabla.fija', null, h('thead', null, h('tr', null, h('th', { style: 'width:22%' }, ''), DIAS.map((d) => h('th', null, d)))), h('tbody', null, F.map((f, i) => h('tr', null, h('td', { style: 'border:0;color:var(--t2)' }, f[0]), m[i].map((v, j) => h('td', { title: v + ' entrenos, ' + DIAS_L[j] + ' por la ' + f[0].toLowerCase(), style: 'padding:2px;border:0' }, h('div', { style: 'height:40px;line-height:40px;border-radius:7px;background:' + C[v ? 1 + Math.min(3, Math.floor(v / mx * 3.99)) : 0] }, String(v))))))));
    let top = [0, 0]; m.forEach((f, i) => f.forEach((v, j) => { if (v > m[top[0]][top[1]]) top = [i, j]; })); return { t, txt: m[top[0]][top[1]] ? DIAS_L[top[1]] + ' por la ' + F[top[0]][0].toLowerCase() : '' };
  }
  function calendario(d) {
    const L = lunes(Date.now()), hechos = new Set(d.map((x) => dia0(x[0]))), hoy = dia0(Date.now()), W = ANCHO(), c = 26, x0 = 30, pw = (W - x0) / 12, svg = s('svg', { viewBox: `0 0 ${W} ${7 * c + 22}`, role: 'img', 'aria-label': 'Días entrenados en las últimas 12 semanas' });
    DIAS.forEach((n, i) => svg.append(s('text', { x: 0, y: i * c + 16 }, n)));
    for (let w = 0; w < 12; w++) { const l = mas(L, -7 * (11 - w)); if (w % 3 === 2) svg.append(s('text', { x: x0 + w * pw + pw / 2, y: 7 * c + 16, 'text-anchor': 'middle' }, corta(l)));
      for (let i = 0; i < 7; i++) { const t = mas(l, i); if (t > hoy) continue; svg.append(s('rect', { x: x0 + w * pw + 2, y: i * c + 1, width: pw - 4, height: c - 4, rx: 5, fill: hechos.has(t) ? '#3987e5' : '#161c29' }, s('title', null, corta(t) + (hechos.has(t) ? ': entrenó' : ': sin entreno')))); } }
    return h('div.g', null, svg);
  }

  /* ---------- armazón ---------- */
  function marco(ctx, titulo, sub) {
    const host = document.createElement('div'); host.className = 'lode-entrenador'; const raiz = host.attachShadow({ mode: 'open' });
    raiz.append(h('style', null, CSS));
    const tit = h('h1', null, titulo), subt = h('p', null, sub || ''), atras = h('button.red', { 'aria-label': 'Volver', onclick: () => V.volver() }, icono('atras')), der = h('div', { style: 'flex:none' });
    const cont = h('div.cont', { tabindex: '-1' }), nav = h('div.nav', { role: 'tablist', hidden: true }), app = h('div.app', { role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo }, h('div.cab', null, atras, h('div', null, tit, subt), der), ctx.demo && h('div.demo', null, 'Ejemplo con personas y datos inventados'), nav, cont);
    raiz.append(app); document.body.append(host); const des = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; const foco = document.activeElement;
    let tAv = 0;
    const V = { app, cont, nav, tit, subt, der, ctx, volver: () => V.cerrar(),
      cerrar() { removeEventListener('keydown', tecla, true); host.remove(); document.documentElement.style.overflow = des; if (foco && foco.focus) foco.focus(); if (ctx.alCerrar) ctx.alCerrar(); },
      pinta(...x) { cont.replaceChildren(h('div.dentro', null, x)); cont.scrollTop = 0; },
      aviso(t) { const v = app.querySelector('.av2'); if (v) v.remove(); const a = h('div.av2', { role: 'status' }, t); app.append(a); clearTimeout(tAv); tAv = setTimeout(() => a.remove(), 2600); },
      hoja(...x) { const velo = h('div.velo', { onclick: (e) => { if (e.target === velo) velo.remove(); } }), hj = h('div.hoja', { role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }, x); velo.append(hj); app.append(velo); hj.focus({ preventScroll: true }); return () => velo.remove(); },
      confirma(t, boton) { return new Promise((ok) => { const c = V.hoja(h('h2', null, t), h('div.bots', null, h('button.b.rojo', { onclick: () => { c(); ok(true); } }, boton), h('button.b', { onclick: () => { c(); ok(false); } }, 'Cancelar'))); }); },
      async copia(t, dicho) { try { await navigator.clipboard.writeText(t); V.aviso(dicho || 'Copiado'); } catch (e) { V.hoja(h('h2', null, 'Copia el texto'), h('textarea.campo', { readonly: true, style: 'min-height:200px' }, t)); } } };
    const tecla = (e) => { if (e.key !== 'Escape' || host !== [...document.querySelectorAll('.lode-entrenador')].pop()) return; e.stopPropagation(); const v = [...app.querySelectorAll('.velo')].pop(); if (v) v.remove(); else V.volver(); };
    addEventListener('keydown', tecla, true); app.tabIndex = -1; app.focus({ preventScroll: true });
    return V;
  }
  const cargando = (V) => V.pinta(h('p.vacio', { role: 'status' }, 'Cargando…'));
  const fallo = (V, e, otra) => V.pinta(h('div.vacio', { role: 'alert' }, h('p', { style: 'margin-bottom:14px' }, e.message), e.sinCuenta ? h('button.b.pri', { onclick: () => { V.cerrar(); V.ctx.irPerfil(); } }, 'Crear mi cuenta') : otra && h('button.b', { onclick: otra }, 'Volver a intentar')));

  /* ---------- panel del entrenador ---------- */
  async function abrir(ctx) {
    const api = ctx.demo ? demoApi : ctx.api, V = marco(ctx, 'Panel de entrenador');
    cargando(V);
    let P, G, US, tab = 'hoy', filtro = 'todos', busca = '', orden = 'atencion', semana = 0, ejSel = null;
    async function carga(id) {
      try {
        if (!id) { const r = await api('/gym/mio'); if (!r.equipo.length) { V.pinta(sinPanel()); return; } id = r.equipo[0].id; carga.todos = r.equipo; }
        P = await api('/gym/panel?g=' + encodeURIComponent(id)); G = P.gym; US = P.usuarios.map((m) => analizar(m)); base();
      } catch (e) { fallo(V, e, () => carga(id)); }
    }
    const TABS = [['hoy', 'Hoy'], ['usuarios', 'Clientes'], ['asistencia', 'Asistencia'], ['informe', 'Informe']];
    function base() {
      V.volver = () => V.cerrar(); V.tit.textContent = G.nombre; V.subt.textContent = plural(US.length, 'cliente', 'clientes');
      V.der.replaceChildren(h('div', { style: 'display:flex;gap:8px;align-items:center' }, h('button.red', { onclick: ayuda, 'aria-label': 'Cómo funciona el panel', style: 'font-weight:600;font-size:1.05rem' }, '?'), US.length > 0 && h('button.b.chi.pri', { onclick: gimnasio }, 'Invitar')));
      V.nav.hidden = false; V.nav.replaceChildren(...TABS.map(([k, t]) => h('button', { role: 'tab', 'aria-selected': String(k === tab), onclick: () => { tab = k; base(); } }, t)));
      ({ hoy, usuarios, asistencia, informe })[tab]();
    }
    const K_GUIA = 'lode.entrenador.guia'; let guia = true; try { guia = localStorage.getItem(K_GUIA) !== '1'; } catch (e) { /* nada */ }
    const COMO = [['Invita a tus clientes', 'Con tu código o tu QR. Cada quien acepta desde su teléfono.'], ['Ellos entrenan como siempre', 'Lo que registran en Lode te llega solo al terminar.'], ['Abre «Hoy» cada día', 'Te dice a quién escribirle y por qué, con el mensaje ya listo.']];
    const explica = (k) => h('div.sig', null, estado(k), h('p', null, GUIA[k][0]), h('p', null, h('b', null, 'Qué hacer: '), GUIA[k][1]));
    function ayuda() {
      const c = V.hoja(h('h2', null, 'Cómo funciona tu panel'), pasos(COMO), h('h2', { style: 'margin-top:8px' }, 'Qué significa cada aviso'), h('div.lista', null, ['ausente', 'baja', 'poco', 'estancado', 'nuevo', 'espera', 'bien'].map(explica)),
        h('p.sub', null, 'Todo sale de lo que cada quien registra en Lode. Si alguien va al gimnasio pero no lo anota, aquí aparece como ausente.'), !ctx.demo && h('button.enl', { onclick: () => { c(); abrir({ demo: true }); } }, 'Ver un ejemplo con personas inventadas'), h('button.b.pri.cta', { onclick: () => c() }, 'Entendido'));
    }
    const dibujaQr = () => { const M = qr(enlace()); return M && h('div.qr', null, s('svg', { viewBox: '-2 -2 33 33', role: 'img', 'aria-label': 'Código QR para unirse', 'shape-rendering': 'crispEdges', style: 'display:block;width:100%' }, s('path', { d: M.map((f, y) => f.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : '')).join('')).join(''), fill: '#000' }))); };
    const enlace = () => (ctx.base || 'https://lode-fit.github.io/') + '?gym=' + G.codigo;
    const invita = () => V.copia('Únete a ' + G.nombre + ' en Lode para que pueda ver cómo vas y ayudarte.\n' + enlace() + '\nCódigo: ' + G.codigo, 'Invitación copiada: pégala en WhatsApp');
    const contactado = (m) => m.contacto > 0 && Date.now() - m.contacto < 7 * DIA;
    async function apunta(m, d) { const r = await api('/gym/nota', Object.assign({ g: G.id, u: m.u }, d)); if (d.contacto) m.contacto = r.contacto || Date.now(); if (typeof d.nota === 'string') m.nota = d.nota; }
    function escribir(m, tipo) {
      const t = h('textarea.campo', { 'aria-label': 'Mensaje', style: 'min-height:150px' }, mensaje(m, tipo)), hecho = async () => { c(); try { await apunta(m, { contacto: true }); } catch (e) { V.aviso(e.message); } if (V.volver.ficha) ficha(m); else base(); };
      const c = V.hoja(h('h2', null, 'Mensaje para ' + primero(m)), h('p.sub', null, 'Cámbialo si quieres. Lode no lo envía: se abre en tu WhatsApp o lo copias.'), t,
        h('div.bots', null, h('button.b.pri', { onclick: () => { window.open('https://wa.me/?text=' + encodeURIComponent(t.value), '_blank', 'noopener'); hecho(); } }, 'Abrir WhatsApp'), h('button.b', { onclick: async () => { await V.copia(t.value, 'Mensaje copiado'); hecho(); } }, 'Copiar')));
    }
    const persona = (m, txt) => h('button.per', { onclick: () => ficha(m) }, avatar(m), h('span', null, h('strong', null, m.nombre || '@' + m.u), h('small', null, txt || m.a.motivo), contactado(m) && h('small.ya', null, 'Le escribiste ' + haceDias(m.contacto))), h('span'));
    const conMensaje = (m, txt, tipo, b) => { const p = persona(m, txt); p.lastChild.remove(); p.style.gridTemplateColumns = '42px minmax(0,1fr)'; return h('div.fila-at', null, p, h('button.b.chi', { onclick: () => escribir(m, tipo), 'aria-label': b + ' a ' + (m.nombre || m.u) }, b)); };
    const PRIO = { ausente: 0, baja: 1, nuevo: 2, estancado: 3, poco: 4, espera: 5, bien: 6 };
    // primero quien aún se puede recuperar: menos días sin venir, antes; quien ya recibió mensaje, al final
    const atencion = () => US.filter((m) => m.a.est !== 'bien' && (m.a.est !== 'nuevo' || !m.a.r.tot)).sort((a, b) => !!contactado(a) - !!contactado(b) || PRIO[a.a.est] - PRIO[b.a.est] || (a.a.sin || 99) - (b.a.sin || 99));
    function semanaGym() { // esta semana contra la anterior hasta el mismo momento
      const L = lunes(Date.now()), pas = mas(L, -7), ahora = Date.now(), de = (a, b) => US.reduce((n, m) => n + m.a.r.d.filter((x) => x[0] >= a && x[0] < b).length, 0);
      return { ses: de(L, ahora), ant: de(pas, ahora - 7 * DIA), pasada: de(pas, L), act: US.filter((m) => m.a.hoyN).length, act14: US.filter((m) => m.a.sin != null && m.a.sin < 14).length };
    }

    function vacio(t, d) {
      V.pinta(h('section.estrecho', null, h('div', null, h('h2.grande', null, t), h('p', null, d)), dibujaQr(), h('p.codigo', null, G.codigo), h('button.b.pri.cta', { onclick: invita }, 'Copiar invitación')),
        h('section', null, h('h2', null, 'Así funciona'), pasos(COMO)), h('div', null, !ctx.demo && h('button.enl', { onclick: () => abrir({ demo: true }) }, 'Ver un ejemplo con personas inventadas'), h('button.enl', { style: 'display:block', onclick: gimnasio }, 'Añadir a otro entrenador')));
    }
    function hoy() {
      if (!US.length) { vacio('Invita a tu primer cliente', 'Enséñale este QR o mándale la invitación. En cuanto acepte, aparece aquí.'); return; }
      const w = semanaGym(), at = atencion(), aus = US.filter((m) => m.a.est === 'ausente').length, fel = US.filter((m) => !['ausente', 'baja'].includes(m.a.est) && (m.a.recSem.length || m.a.racha >= 4)).sort((a, b) => b.a.recSem.length - a.a.recSem.length || b.a.racha - a.a.racha);
      const L = lunes(Date.now()), sm = [], et = []; for (let i = 11; i >= 0; i--) { const a = mas(L, -7 * i), b = mas(a, 7); sm.push(US.reduce((n, m) => n + m.a.r.d.filter((x) => x[0] >= a && x[0] < b).length, 0)); et.push(corta(a)); }
      const dif = w.ses - w.ant, cum = US.filter((m) => m.a.r.tot), prom = cum.length ? Math.round(cum.reduce((a, m) => a + m.a.cumple, 0) / cum.length) : 0, cl = calor(US), todas = hoy.todas;
      const primera = guia && h('section.guia', null, h('h2', null, 'Así funciona tu panel'), pasos(COMO), h('div.bots', null, h('button.b.pri', { onclick: () => { guia = false; try { localStorage.setItem(K_GUIA, '1'); } catch (e) { /* nada */ } primera.remove(); } }, 'Entendido'), h('button.b', { onclick: ayuda }, 'Ver los avisos')));
      V.pinta(primera,
        h('p.frase', null, 'Esta semana entrenaron ', h('b', null, w.act + ' de ' + US.length), ' clientes. ', at.length ? ['Hay ', h('b', null, plural(at.length, 'persona', 'personas')), ' a quien conviene escribirle.'] : 'Todos van al día.'),
        h('div.dos', null,
          h('section', null, h('h2', null, 'A quién escribirle hoy'), h('p.sub', null, 'Toca «Escribir»: el mensaje ya está listo y lo puedes cambiar'), at.length ? h('div.lista', null, at.slice(0, todas ? 99 : 5).map((m) => conMensaje(m, null, null, 'Escribir'))) : h('p.vacio', null, 'Nadie por ahora. Buen trabajo.'), at.length > 5 && !todas && h('button.b', { style: 'margin-top:10px', onclick: () => { hoy.todas = true; const y = V.cont.scrollTop; hoy(); V.cont.scrollTop = y; } }, 'Ver los ' + at.length)),
          h('section', null, h('h2', null, 'A quién felicitar'), h('p.sub', null, 'Rompieron una marca o llevan semanas cumpliendo'), fel.length ? h('div.lista', null, fel.slice(0, 5).map((m) => { const x = m.a.recSem[0]; return conMensaje(m, x ? 'Marca en ' + x.e + ': ' + (x.kg ? peso(x.kg) + ' × ' + x.r : x.r + ' reps') : m.a.racha + ' semanas seguidas cumpliendo su meta', 'felicita', 'Felicitar'); })) : h('p.vacio', null, 'Aún no hay marcas nuevas esta semana.'))),
        h('section', null, h('h2', null, 'Cómo va tu gimnasio'), h('p.sub', null, 'Según lo que tus clientes registran en Lode'), cifras([['Entrenos esta semana', n1(w.ses), dif === 0 ? 'Igual que la semana pasada' : (dif > 0 ? '+' : '−') + Math.abs(dif) + ' que la semana pasada'], ['Siguen viniendo', w.act14 + ' de ' + US.length, 'Entrenaron en las últimas 2 semanas'], ['Cumplen sus días', prom + '%', 'De los que se propusieron, en 4 semanas'], ['Ausentes', n1(aus), '10 días o más sin entrenar']])),
        h('div.dos', null,
          h('section', null, h('h2', null, 'Entrenos por semana'), h('p.sub', null, 'Todo el gimnasio, 12 semanas. La última sigue en curso'), barras(sm, et, sm.map((v, i) => 'Semana del ' + et[i] + ': ' + v), 'Entrenos por semana')),
          h('section', null, h('h2', null, 'Cuándo entrenan'), h('p.sub', null, cl.txt ? 'Lo más concurrido: ' + cl.txt + ' (28 días)' : 'Últimos 28 días'), cl.t)));
    }

    const FILTROS = [['todos', 'Todos', () => true], ['ausente', 'Ausentes', (m) => m.a.est === 'ausente'], ['baja', 'Bajaron el ritmo', (m) => m.a.est === 'baja'], ['poco', 'Vienen poco', (m) => m.a.est === 'poco'], ['estancado', 'Sin progreso', (m) => m.a.est === 'estancado'], ['nuevo', 'Nuevos', (m) => m.a.est === 'nuevo' || m.a.est === 'espera'], ['bien', 'Al día', (m) => m.a.est === 'bien']];
    const llano = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    function usuarios() {
      if (!US.length) { vacio('Aquí verás a tus clientes', 'Todavía no se une nadie. Mándales tu invitación.'); return; }
      const caja = h('div.lista'), inp = h('input.campo', { type: 'search', placeholder: 'Buscar por nombre', 'aria-label': 'Buscar cliente', oninput: () => { busca = inp.value; lista(); } }); inp.value = busca;
      const ord = h('select.campo', { 'aria-label': 'Ordenar', onchange: () => { orden = ord.value; lista(); } }, [['atencion', 'Primero, a quien escribirle'], ['nombre', 'Por nombre'], ['cumple', 'Más constantes'], ['ultimo', 'Último entreno']].map(([v, t]) => h('option', { value: v }, t))); ord.value = orden;
      const chips = h('div.chips', { role: 'toolbar', 'aria-label': 'Filtrar' }, FILTROS.map(([k, t, f]) => h('button', { 'aria-pressed': String(k === filtro), onclick: () => { filtro = k; usuarios(); } }, t + ' ' + US.filter(f).length)));
      function lista() {
        const f = FILTROS.find((x) => x[0] === filtro)[2], cmp = { atencion: (a, b) => PRIO[a.a.est] - PRIO[b.a.est] || a.nombre.localeCompare(b.nombre), nombre: (a, b) => a.nombre.localeCompare(b.nombre), cumple: (a, b) => b.a.cumple - a.a.cumple || b.a.racha - a.a.racha, ultimo: (a, b) => (b.a.r.ult || 0) - (a.a.r.ult || 0) }[orden];
        const l = US.filter((m) => f(m) && llano(m.nombre + ' ' + m.u).includes(llano(busca.trim()))).sort(cmp);
        caja.replaceChildren(...(l.length ? l.map((m) => { const p = persona(m); p.lastChild.replaceWith(estado(m.a.est)); return p; }) : [h('p.vacio', null, 'Nadie por aquí.')]));
      }
      V.pinta(h('section', { style: 'display:grid;gap:12px;grid-template-columns:minmax(0,1fr)' }, h('div', { style: 'display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(230px,1fr))' }, inp, ord), chips, GUIA[filtro] && h('div.tarj', null, h('p', { style: 'font-size:.9rem' }, GUIA[filtro][0], ' ', h('b', { style: 'font-weight:600' }, 'Qué hacer: '), GUIA[filtro][1])), caja)); lista();
    }

    function asistencia() {
      if (!US.length) { vacio('Aquí verás qué días viene cada quien', 'Todavía no se une nadie. Mándales tu invitación.'); return; }
      const L = mas(lunes(Date.now()), -7 * semana), hoyD = dia0(Date.now()), l = US.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)), tot = new Array(7).fill(0);
      const filas = l.map((m) => { const set = new Set(m.a.r.d.map((x) => dia0(x[0]))); let n = 0; const c = DIAS.map((_, i) => { const t = mas(L, i), si = set.has(t); if (si) { n++; tot[i]++; } return h('td', null, si ? h('span.ok', { role: 'img', 'aria-label': 'Entrenó' }, '✓') : h('span.nada' + (t > hoyD ? '.f' : ''), { role: 'img', 'aria-label': t > hoyD ? 'Aún no llega' : 'No' })); }); return h('tr', null, h('td', null, h('button', { onclick: () => ficha(m) }, m.nombre || m.u)), c, h('td', { style: n >= m.a.meta ? 'font-weight:600' : 'color:var(--t2)' }, n + '/' + m.a.meta)); });
      V.pinta(h('section', null, h('h2', null, 'Asistencia'), h('p.sub', null, 'Una palomita es un día con entreno registrado en Lode. A la derecha, los días que lleva y los que se propuso'),
        h('div.bots', { style: 'align-items:center;justify-content:space-between' }, h('button.b.chi', { onclick: () => { semana++; asistencia(); }, disabled: semana > 10 }, 'Anterior'), h('span', { style: 'font-size:.92rem;font-weight:500' }, semana === 0 ? 'Esta semana' : corta(L) + ' al ' + corta(mas(L, 6))), h('button.b.chi', { onclick: () => { semana--; asistencia(); }, disabled: semana === 0 }, 'Siguiente')),
        h('table.tabla.fija', null, h('thead', null, h('tr', null, h('th', { style: 'width:32%' }, 'Cliente'), DIAS.map((d, i) => h('th' + (mas(L, i) === hoyD ? '.hoy' : ''), null, d)), h('th', { style: 'width:12%' }, 'Días'))), h('tbody', null, filas, h('tr', null, h('td', { style: 'color:var(--t2)' }, 'Total'), tot.map((n) => h('td', null, String(n))), h('td', null, String(tot.reduce((a, b) => a + b, 0)))))),
        h('div.bots', { style: 'margin-top:16px' }, h('button.b', { onclick: csv }, 'Descargar para Excel'))));
    }
    function csv() {
      const q = (v) => { let t = String(v == null ? '' : v); if (/^[=+\-@\t]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; }, L = mas(lunes(Date.now()), -7 * semana);
      const f = [['Usuario', 'Nombre', 'Estado', 'Último entreno', ...DIAS_L.map((d, i) => d + ' ' + corta(mas(L, i))), 'Días en la semana', 'Meta', 'Cumplimiento 4 semanas %', 'Semanas seguidas', 'Minutos por entreno', 'Unido desde']].concat(US.map((m) => { const st = new Set(m.a.r.d.map((x) => dia0(x[0]))), c = DIAS.map((_, i) => (st.has(mas(L, i)) ? 1 : 0)), fe = (t) => (t ? new Date(t).toLocaleDateString('es-MX') : ''); return ['@' + m.u, m.nombre, ESTADOS[m.a.est][0], fe(m.a.r.ult), ...c, c.reduce((a, b) => a + b, 0), m.a.meta, m.a.cumple, m.a.racha, m.a.dur, fe(m.desde)]; }));
      const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + f.map((x) => x.map(q).join(',')).join('\r\n')], { type: 'text/csv' })), download: 'lode-asistencia-' + new Date(L).toISOString().slice(0, 10) + '.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); V.aviso('Archivo descargado');
    }

    function textoInforme() {
      const w = semanaGym(), de = (e) => US.filter((m) => m.a.est === e), nom = (l) => l.slice(0, 8).map((m) => m.nombre || '@' + m.u).join(', ') + (l.length > 8 ? ' y ' + (l.length - 8) + ' más' : ''), con = US.filter((m) => m.a.racha >= 4), rec = US.flatMap((m) => m.a.recSem.map((x) => ({ m, x }))).sort((a, b) => b.x.f - a.x.f), cl = calor(US);
      const o = ['Informe de ' + G.nombre + ' · ' + corta(Date.now()), '', 'Asistencia', '• ' + plural(w.ses, 'entreno', 'entrenos') + ' esta semana (la pasada completa: ' + w.pasada + ').', '• ' + w.act + ' de ' + US.length + ' clientes ya entrenaron esta semana.'];
      if (cl.txt) o.push('• Lo más concurrido del último mes: ' + cl.txt + '.');
      if (con.length) o.push('', 'Constancia', '• Cumplen su meta 4 semanas seguidas o más: ' + nom(con) + '.');
      if (rec.length) o.push('', 'Marcas de los últimos 7 días', ...rec.slice(0, 6).map(({ m, x }) => '• ' + (m.nombre || '@' + m.u) + ': ' + x.e + ', ' + (x.kg ? peso(x.kg) + ' × ' + x.r : x.r + ' reps')));
      const p = [['ausente', 'Ausentes (10 días o más)'], ['baja', 'Bajaron el ritmo'], ['poco', 'Vienen menos de lo que planean'], ['estancado', 'Sin progreso en varios ejercicios'], ['nuevo', 'Nuevos por acompañar'], ['espera', 'Sin datos todavía']].filter(([k]) => de(k).length);
      if (p.length) o.push('', 'Por atender', ...p.map(([k, t]) => '• ' + t + ': ' + nom(de(k)) + '.'));
      return o.join('\n');
    }
    function informe() {
      if (!US.length) { vacio('Aquí tendrás el resumen de la semana', 'Se escribe solo cuando tengas clientes. Mándales tu invitación.'); return; }
      const t = textoInforme();
      V.pinta(h('section', null, h('h2', null, 'Resumen de la semana'), h('p.sub', null, 'Ya está escrito: cópialo y mándaselo a tu equipo. Lleva nombres, no lo publiques'), h('div.bots', null, h('button.b.pri', { onclick: () => V.copia(t, 'Informe copiado') }, 'Copiar'), navigator.share && h('button.b', { onclick: () => navigator.share({ text: t }).catch(() => {}) }, 'Compartir'), h('button.b', { onclick: csv }, 'Descargar para Excel')), h('div.tarj.texto', null, t)));
    }

    /* --- ficha de una persona --- */
    async function ficha(m) {
      const y = V.cont.scrollTop, vuelve = () => { ejSel = null; base(); V.cont.scrollTop = y; }; vuelve.ficha = true; V.volver = vuelve;
      V.nav.hidden = true; V.tit.textContent = m.nombre || '@' + m.u; V.subt.textContent = '@' + m.u; V.der.replaceChildren(h('button.b.chi', { onclick: () => { uni = uni === 'kg' ? 'lb' : 'kg'; try { localStorage.setItem('lode.entrenador.uni', uni); } catch (e) { /* nada */ } ficha(m); }, 'aria-label': 'Cambiar unidad de peso' }, uni === 'kg' ? 'Ver en lb' : 'Ver en kg'));
      if (!m.det) { cargando(V); try { m.det = (await api('/gym/usuario?g=' + encodeURIComponent(G.id) + '&u=' + encodeURIComponent(m.u))).det || { ses: [] }; } catch (e) { if (V.volver === vuelve) fallo(V, e, () => ficha(m)); return; } if (V.volver !== vuelve) return; }
      const a = m.a, r = a.r, det = m.det, ej = porEjercicio(det), ob = OBJ[r.obj] || OBJ.hipertrofia, ahora = Date.now(), L = lunes(ahora);
      const con = (o) => { const u = o.h[o.h.length - 1], t = tendencia(o, ahora); // siguiente paso: regla sencilla de progresión según su objetivo
        let paso; if (ahora - u.f > 28 * DIA) paso = 'Hace ' + difDias(ahora, u.f) + ' días que no lo hace'; else if (o.reps) paso = t.estancado ? 'Prueba una variante más difícil' : 'Intenta ' + (u.r + 1) + ' o más repeticiones'; else if (t.estancado) paso = 'Sin subir desde hace ' + t.sem + ' semanas: baja a ' + peso(Math.round(u.kg * .9 / 2.5) * 2.5) + ' una semana o cambia el rango'; else if (u.s.every((x) => x[1] >= ob[2])) paso = 'Listo para subir: ' + peso(u.kg + 2.5); else paso = 'Mantén ' + peso(u.kg) + ' hasta lograr ' + ob[2] + ' repeticiones en todas';
        return { t, u, paso }; };
      const bajos = Object.keys(GRUPOS).filter((k) => (r.mus[k] || 0) < 6), altos = Object.keys(GRUPOS).filter((k) => (r.mus[k] || 0) > 22), jl = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || '');
      const sube = r.mej[0], frase = !r.tot ? [h('b', null, m.a.motivo + '.')] : [h('b', null, a.motivo + '. '), sube ? ['Su mayor avance es en ', h('b', null, sube.e), ' (+' + sube.pct + '% en el último mes). '] : '', bajos.length && r.tot > 5 ? 'Trabaja poco: ' + jl(bajos.slice(0, 3).map((k) => GRUPOS[k].toLowerCase())) + '.' : ''];
      const nota = h('textarea.campo', { placeholder: 'Lesiones, horario, metas, acuerdos…', 'aria-label': 'Notas del equipo', maxlength: '600' }); nota.value = m.nota || '';
      const partes = [h('div', { style: 'display:grid;gap:12px;justify-items:start' }, estado(a.est), h('p.frase', null, frase), h('div.bots', null, h('button.b.pri', { onclick: () => escribir(m, a.recSem.length || (a.est === 'bien' && a.racha >= 4) ? 'felicita' : null) }, 'Escribirle'), h('button.b', { onclick: () => V.copia(textoPersona(m, ej, con, bajos), 'Resumen copiado') }, 'Copiar resumen')), contactado(m) && h('p.sub', { style: 'margin:0' }, 'Le escribiste ' + haceDias(m.contacto)), h('div.tarj', { style: 'width:100%' }, h('p', { style: 'font-size:.92rem' }, h('b', { style: 'font-weight:600' }, 'Qué hacer: '), GUIA[a.est][1])))];
      if (r.tot) {
        partes.push(cifras([['Días por semana', n1(a.prom) + ' de ' + a.meta, 'Cumple el ' + a.cumple + '% de su meta'], ['Último entreno', haceDias(r.ult), plural(r.tot, 'entreno', 'entrenos') + ' en 6 meses'], ['Semanas seguidas', n1(a.racha), 'Cumpliendo su meta'], ['Duración', a.dur ? a.dur + ' min' : 'Sin dato', 'Objetivo: ' + ob[0].toLowerCase()]]));
        if (!ej.some((o) => o.n === ejSel)) ejSel = ej.length ? ej[0].n : null;
        const gr = h('div'), pon = () => { const o = ej.find((x) => x.n === ejSel); if (o) gr.replaceChildren(linea(o)); }, sel = h('select.campo', { 'aria-label': 'Ejercicio', style: 'margin-bottom:14px', onchange: () => { ejSel = sel.value; pon(); } }, ej.map((o) => h('option', { value: o.n }, o.n))); sel.value = ejSel; pon();
        const et = []; for (let i = 11; i >= 0; i--) et.push(corta(mas(L, -7 * i)));
        const vol = et.map((_, i) => Math.round(pesoN(r.d.filter((x) => x[0] >= mas(L, -7 * (11 - i)) && x[0] < mas(L, -7 * (11 - i) + 7)).reduce((q, x) => q + x[3], 0)) / 100) / 10);
        partes.push(
          h('section', null, h('h2', null, 'Qué ponerle en su próximo entreno'), h('p.sub', null, 'Sugerencia según sus últimas series; tú decides. Referencia: ' + ob[1] + ' a ' + ob[2] + ' repeticiones'), h('div.lista', null, ej.slice(0, 8).map((o) => { const c = con(o), p = Math.round(c.t.pct); return h('div.ej', null, h('strong', null, o.n), h('span.d', null, o.reps ? c.u.r + ' reps' : peso(c.u.kg) + ' × ' + c.u.r), h('small', null, c.paso), h('small', { style: 'text-align:right' }, o.h.length > 3 ? (p > 0 ? '+' + p : p < 0 ? '−' + -p : '0') + '% en 4 sem' : '')); }))),
          h('div.dos', null,
            h('section', null, h('h2', null, 'Progreso por ejercicio'), h('p.sub', null, 'Lo más que podría levantar una vez, estimado con su mejor serie de cada día'), sel, gr),
            h('section', null, h('h2', null, 'Series por músculo a la semana'), h('p.sub', null, 'Promedio de 4 semanas. Entre 10 y 20, la franja clara, es lo habitual' + (altos.length ? '. Muy alto: ' + jl(altos.map((k) => GRUPOS[k].toLowerCase())) : '')), musculos(r.mus))),
          h('div.dos', null,
            h('section', null, h('h2', null, 'Días entrenados'), h('p.sub', null, 'Últimas 12 semanas'), calendario(r.d)),
            h('section', null, h('h2', null, 'Peso total levantado'), h('p.sub', null, (uni === 'kg' ? 'Toneladas' : 'Miles de libras') + ' por semana. La última sigue en curso'), barras(vol, et, vol.map((v, i) => 'Semana del ' + et[i] + ': ' + n1(v) + (uni === 'kg' ? ' t' : ' mil lb')), 'Peso total por semana'))),
          h('div.dos', null,
            h('section', null, h('h2', null, 'Últimos entrenos'), h('div.lista', null, det.ses.slice().sort((x, z) => z.f - x.f).slice(0, 8).map((x) => h('details', null, h('summary', null, x.n || 'Entreno', h('span', null, corta(x.f) + (x.d ? ' · ' + x.d + ' min' : ''))), h('ul', null, x.ej.map((e) => h('li', null, h('b', null, e.n), e.s.map((q) => (q[3] > 1 ? q[3] + ' × ' : '') + (q[0] ? peso(q[0]) + ' × ' : '') + q[1] + (q[0] ? '' : ' reps') + (q[2] === 'w' ? ' (calentamiento)' : q[2] === 'f' ? ' (al fallo)' : q[2] === 'd' ? ' (drop set)' : '')).join('  ·  ')))))))),
            h('section', null, h('h2', null, 'Su rutina actual'), (det.rut || []).length ? h('div.lista', null, det.rut.map((x) => h('details', null, h('summary', null, x.n, h('span', null, plural(x.e.length, 'ejercicio', 'ejercicios'))), h('ul', null, x.e.map((e) => h('li', null, h('b', null, e[0]), e[1] + ' series de ' + e[2])))))) : h('p.sub', null, 'No tiene rutinas guardadas.'))));
      }
      partes.push(h('section', null, h('h2', null, 'Apuntes sobre ' + primero(m)), h('p.sub', null, 'Los ve tu equipo y también ' + primero(m) + ', en su «Mi gimnasio»'), nota, h('div.bots', { style: 'margin-top:10px' }, h('button.b', { onclick: async () => { try { await apunta(m, { nota: nota.value }); V.aviso('Apunte guardado'); } catch (e) { V.aviso(e.message); } } }, 'Guardar apunte'))),
        h('section', null, h('button.b.rojo', { onclick: async () => { if (!await V.confirma('¿Quitar a ' + primero(m) + ' de tu gimnasio? Se borran aquí sus datos y tus notas. En su app no pierde nada.', 'Quitar')) return; try { await api('/gym/quitar', { g: G.id, u: m.u }); US = US.filter((x) => x !== m); vuelve(); } catch (e) { V.aviso(e.message); } } }, 'Quitar del gimnasio')));
      V.pinta(partes);
    }
    function textoPersona(m, ej, con, bajos) {
      const a = m.a, r = a.r, o = ['Resumen de ' + (m.nombre || '@' + m.u) + ' · ' + corta(Date.now()), ''];
      if (!r.tot) return o.concat(a.motivo + '.').join('\n');
      o.push('Asistencia: ' + n1(a.prom) + ' días por semana (meta ' + a.meta + ', ' + a.cumple + '%). Último entreno: ' + haceDias(r.ult) + '.'); if (a.dur) o.push('Duración promedio: ' + a.dur + ' min.');
      if (r.mej.length) o.push('Mejor avance del mes: ' + r.mej.slice(0, 3).map((x) => x.e + ' +' + x.pct + '%').join(', ') + '.'); if (r.est.length) o.push('Sin subir: ' + r.est.slice(0, 3).map((x) => x.e + ' (' + x.sem + ' semanas)').join(', ') + '.');
      if (bajos.length) o.push('Músculos por reforzar: ' + bajos.map((k) => GRUPOS[k].toLowerCase()).join(', ') + '.');
      o.push('', 'Siguiente entreno'); ej.slice(0, 6).forEach((x) => o.push('• ' + x.n + ': ' + con(x).paso)); return o.join('\n');
    }

    /* --- invitar y equipo --- */
    function gimnasio() {
      const dueno = P.rol === 'dueño';
      const inp = h('input.campo', { placeholder: '@usuario del entrenador', 'aria-label': 'Usuario del entrenador', autocapitalize: 'none', autocomplete: 'off' }), otra = () => { cierra(); gimnasio(); }, haz = async (ruta, b) => { try { const r = await api(ruta, Object.assign({ g: G.id }, b)); if (r.codigo) G.codigo = r.codigo; const p = await api('/gym/panel?g=' + encodeURIComponent(G.id)); P.equipo = p.equipo; otra(); } catch (e) { V.aviso(e.message); } };
      const cierra = V.hoja(h('h2', null, 'Invita a tus clientes'), h('p.sub', null, 'Que escaneen el QR con la cámara, o que abran Lode, vayan a Perfil, «Mi gimnasio», y escriban este código:'), dibujaQr(), h('p.codigo', null, G.codigo),
        h('div.bots', { style: 'justify-content:center' }, h('button.b.pri', { onclick: invita }, 'Copiar invitación'), dueno && h('button.b', { onclick: async () => { if (await V.confirma('¿Cambiar el código? El QR que ya imprimiste dejará de servir. Quienes ya se unieron siguen dentro.', 'Cambiar código')) haz('/gym/codigo', {}); } }, 'Cambiar código')),
        h('h2', { style: 'margin-top:8px' }, 'Quién más ve este panel'), h('p.sub', null, dueno ? 'Añade a tus entrenadores con su @usuario de Lode' : 'El dueño puede añadir o quitar entrenadores'), h('div.lista', null, P.equipo.map((x) => h('div.fila-at', { style: 'min-height:54px' }, h('span', null, x.nombre || '@' + x.usuario, h('small', { style: 'display:block;color:var(--t2);font-size:.82rem' }, '@' + x.usuario + ' · ' + x.rol)), dueno && x.rol !== 'dueño' && h('button.b.chi.rojo', { onclick: () => haz('/gym/equipo', { u: x.usuario, quitar: true }) }, 'Quitar')))),
        dueno && h('div', { style: 'display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px' }, inp, h('button.b', { onclick: () => inp.value.trim() && haz('/gym/equipo', { u: inp.value }) }, 'Añadir')),
        (carga.todos || []).length > 1 && [h('h2', null, 'Tus gimnasios'), carga.todos.map((x) => h('button.b', { onclick: () => { cierra(); cargando(V); carga(x.id); } }, x.nombre))],
        h('button.b', { onclick: () => cierra() }, 'Cerrar'));
    }
    await carga();
    return V;
  }

  // quien abre el panel sin ser parte de un gimnasio
  const sinPanel = () => h('section.estrecho', null, h('div', null, h('h2.grande', null, '¿Entrenas a otras personas?'), h('p', null, 'Con el panel ves quién vino, quién está dejando de venir y qué ponerle a cada quien, sin preguntarles uno por uno.')),
    pasos([['Pide tu panel', 'Escríbenos con el nombre de tu gimnasio y tu @usuario de Lode.'], ['Ábrelo aquí mismo', 'En Perfil, «Mi gimnasio».'], ['Invita a tus clientes', 'Con un código o un QR.']]),
    h('a.b.pri.cta', { href: PEDIR, target: '_blank', rel: 'noopener' }, 'Pedir mi panel por WhatsApp'), h('button.b', { onclick: () => abrir({ demo: true }) }, 'Ver un ejemplo'));

  /* ---------- «Mi gimnasio»: lo que ve el usuario ---------- */
  async function miembro(ctx, codigo) {
    const api = ctx.demo ? demoApi : ctx.api, V = marco(ctx, 'Mi gimnasio'), limpio = (t) => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const marcas = (no, l) => h('ul.marca' + (no ? '.no' : ''), null, l.map((t) => h('li', null, h('span', null, t))));
    const lista = () => [h('section', null, h('h2', null, 'Tu entrenador sí ve'), marcas(false, ['Tu nombre, @usuario y foto de perfil', 'Qué días y a qué hora entrenas, y cuánto tardas', 'Tus ejercicios, series, repeticiones y pesos de los últimos 6 meses', 'Tus rutinas, tu objetivo y tus récords'])),
      h('section', null, h('h2', null, 'Tu entrenador no ve'), marcas(true, ['Tu peso corporal ni tus medidas', 'Lo que comes', 'Las fotos y videos de tus ejercicios', 'Tu código de recuperación']))];
    const dudas = () => [plega('¿Qué ve mi entrenador y qué no?', h('div.dos', null, lista())),
      plega('¿Me puedo salir?', h('p.sub', { style: 'font-size:.92rem' }, 'Sí, cuando quieras y desde aquí mismo. Lo que compartiste y los apuntes sobre ti se borran del gimnasio en ese momento. En tu app no pierdes nada.')),
      EQ.length === 0 && plega('¿Eres entrenador o tienes un gimnasio?', sinPanel())];
    let EQ = [];
    const soyEquipo = () => EQ.length > 0 && !ctx.demo && h('section.guia', null, h('div', null, h('h2', null, 'Eres parte del equipo de ' + EQ.map((x) => x.nombre).join(', ')), h('p.sub', null, 'En tu panel ves cómo van tus clientes y a quién escribirle hoy')), h('button.b.pri.cta', { onclick: () => { V.cerrar(); abrir(ctx); } }, 'Abrir mi panel de entrenador'));
    async function inicio() {
      cargando(V);
      let r; try { r = await api('/gym/mio'); } catch (e) { if (e.sinCuenta) presenta(true); else fallo(V, e, inicio); return; }
      if (ctx.alEstado) ctx.alEstado(r.miembro); EQ = r.equipo || [];
      if (ctx.demo) EQ = [];
      if (r.miembro) { dentro(r.miembro); return; }
      if (codigo) { ver(codigo); return; }
      presenta(false);
    }
    function presenta(sinCuenta) { // la primera pantalla: qué es, para qué sirve y cómo se entra
      const inp = h('input.campo', { placeholder: 'Ej.: LQDE24', 'aria-label': 'Código de tu gimnasio', autocapitalize: 'characters', autocomplete: 'off', style: 'letter-spacing:.12em;text-align:center;font-size:1.15rem', oninput: () => { inp.value = limpio(inp.value); } }), er = h('p.err', { role: 'alert' });
      const sigue = () => (inp.value.length === 6 ? ver(inp.value, er) : (er.textContent = 'El código tiene 6 letras y números. Pídelo en tu gimnasio.'));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') sigue(); });
      const equipo = soyEquipo(), entra = sinCuenta
        ? h('section.estrecho', null, h('p.sub', { style: 'font-size:.92rem' }, 'Primero crea tu cuenta gratis: un nombre y un @usuario. Así tu entrenador sabe quién eres.' + (codigo ? ' Tu código ' + limpio(codigo) + ' queda guardado: vuelve aquí al terminar.' : '')), h('button.b.pri.cta', { onclick: () => { V.cerrar(); ctx.irPerfil(); } }, 'Crear mi cuenta'), h('p.sub', null, '¿Ya usas Lode en este teléfono? Abre la app desde su icono y entra a «Mi gimnasio» ahí.'))
        : h('section.estrecho', null, h('h2', null, equipo ? '¿También entrenas en un gimnasio? Escribe su código' : 'Escribe el código de tu gimnasio'), inp, er, h('button.b.pri.cta', { onclick: sigue }, 'Continuar'), ctx.demo && h('button.enl', { onclick: () => { inp.value = DEMO ? DEMO.gym.codigo : 'LQDE24'; sigue(); } }, 'Usar el código del ejemplo'));
      V.pinta(equipo, h('section.estrecho', null, h('div', null, h('h2.grande', null, 'Deja que tu entrenador vea cómo vas'), h('p', null, 'Verá los entrenos que registras en Lode y te ayudará a mejorar, sin que tengas que contarle.')),
        pasos([['Pide el código en tu gimnasio', 'Son 6 letras y números. Si tienen un QR, escanéalo con la cámara de tu teléfono.'], ['Escríbelo aquí y acepta', 'Antes de aceptar ves todo lo que se comparte.'], ['Entrena como siempre', 'Al terminar cada entreno, tu entrenador lo ve.']])), entra, h('div', { style: 'display:contents' }, dudas()));
    }
    async function ver(c, er) {
      let g; try { g = await api('/gym/info?c=' + encodeURIComponent(limpio(c))); } catch (e) { if (e.sinCuenta) { presenta(true); return; } codigo = null; if (er) er.textContent = e.message; else fallo(V, e, inicio); return; }
      const ch = h('input', { type: 'checkbox', onchange: () => { b.disabled = !ch.checked; } }), b = h('button.b.pri.cta', { disabled: true, onclick: async () => { b.disabled = true; try { await api('/gym/unirse', { codigo: limpio(c), acepta: true }); if (ctx.alUnir) await ctx.alUnir(); codigo = null; inicio(); V.aviso('Listo: ya estás en ' + g.nombre); } catch (e) { V.aviso(e.message); b.disabled = false; } } }, 'Unirme');
      V.pinta(h('div', null, h('h2.grande', null, 'Vas a unirte a ' + g.nombre), h('p', null, 'Verán tus entrenos: ', g.equipo.map((x) => x.nombre || '@' + x.usuario).join(', '), ' y los entrenadores que el gimnasio añada.')), h('div.dos', null, lista()), h('section.estrecho', null, h('p.sub', null, 'El equipo puede guardar apuntes sobre tu entrenamiento, y tú los ves aquí. Puedes salirte cuando quieras: tus datos y esos apuntes se borran del gimnasio en ese momento.'), h('label.acepta', null, ch, h('span', null, 'Acepto compartir estos datos con mi gimnasio. Si tengo menos de 18 años, mi madre, padre o tutor está de acuerdo.')), b, h('button.b', { onclick: () => V.cerrar() }, 'Ahora no')));
    }
    function dentro(m) {
      V.pinta(soyEquipo(), h('section.estrecho', null, h('span.est.bien', null, h('i', { 'aria-hidden': 'true' }, '✓'), 'Conectado'), h('div', null, h('h2.grande', null, 'Estás en ' + m.nombre), h('p', null, 'No tienes que hacer nada más: registra tus entrenos en Lode y tu entrenador los ve al terminar.')), h('p.sub', null, 'Desde el ' + corta(m.desde) + '. ' + (m.ts ? 'Último envío: ' + haceDias(m.ts) + '.' : 'Tu próximo entreno será el primero que vea.'))),
        h('section', null, h('h2', null, 'Apuntes de tu entrenador'), m.nota ? h('div.tarj.texto', null, m.nota) : h('p.sub', null, 'Cuando anote algo sobre tu entrenamiento, lo leerás aquí.')), // v276: el usuario ve lo que el equipo anota de él
        h('div', { style: 'display:contents' }, plega('¿Qué ve mi entrenador y qué no?', h('div.dos', null, lista()))), h('div.bots', null, h('button.b.rojo', { onclick: async () => { if (!await V.confirma('¿Salir de ' + m.nombre + '? Se borra lo que compartiste con el gimnasio. En tu app no pierdes nada.', 'Salir del gimnasio')) return; try { await api('/gym/salir', {}); if (ctx.alSalir) ctx.alSalir(); inicio(); } catch (e) { V.aviso(e.message); } } }, 'Dejar de compartir y salir')));
    }
    await inicio(); return V;
  }

  /* ---------- el creador da de alta gimnasios ---------- */
  async function admin(ctx) {
    const V = marco(ctx, 'Gimnasios', 'Administrador');
    async function pinta() {
      cargando(V);
      let r; try { r = await ctx.api('/gym/admin/lista', null, true); } catch (e) { fallo(V, e, pinta); return; }
      const nom = h('input.campo', { placeholder: 'Nombre del gimnasio', 'aria-label': 'Nombre del gimnasio', maxlength: '60' }), usu = h('input.campo', { placeholder: '@usuario del dueño en Lode', 'aria-label': 'Usuario del dueño', autocapitalize: 'none', autocomplete: 'off' });
      V.pinta(h('section', { style: 'display:grid;gap:10px;max-width:520px' }, h('h2', null, 'Dar de alta un gimnasio'), pasos([['El dueño crea su cuenta en Lode', 'Necesitas su @usuario.'], ['Escribe aquí el nombre y su @usuario', 'Con eso se crea su panel y su código.'], ['Dile que abra Perfil, «Mi gimnasio»', 'Ahí le sale «Abrir mi panel de entrenador» y ya puede invitar.']]), nom, usu, h('button.b.pri', { onclick: async () => { try { await ctx.api('/gym/admin/crear', { nombre: nom.value, usuario: usu.value }, true); V.aviso('Gimnasio creado'); pinta(); } catch (e) { V.aviso(e.message); } } }, 'Crear gimnasio'), h('p.sub', null, 'Tú no ves los entrenos de sus clientes: solo cuántos son.')),
        h('section', null, h('h2', null, 'Gimnasios'), r.gimnasios.length ? h('div.lista', null, r.gimnasios.map((g) => h('div.fila-at', { style: 'min-height:62px' }, h('span', null, g.nombre, h('small', { style: 'display:block;color:var(--t2);font-size:.82rem' }, plural(g.usuarios, 'cliente', 'clientes') + ' · código ' + g.codigo + (g.duenos ? ' · @' + g.duenos.replace(/,/g, ', @') : ''))), h('button.b.chi.rojo', { onclick: async () => { if (!await V.confirma('¿Eliminar ' + g.nombre + '? Se borran su equipo, sus apuntes y lo que sus clientes compartieron. No se puede deshacer.', 'Eliminar')) return; try { await ctx.api('/gym/admin/borrar', { g: g.id }, true); pinta(); } catch (e) { V.aviso(e.message); } } }, 'Eliminar')))) : h('p.vacio', null, 'Todavía no hay ninguno.')));
    }
    await pinta(); return V;
  }
  window.LODE_ENTRENADOR = { abrir, miembro, admin, resumir, _qr: qr, _demo: demoDatos, _analizar: analizar };
})();
