// Pruebas de premium-calculo.js (sin navegador): node servidor/pruebas/premium-calculo.pruebas.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
new Function(readFileSync(join(raiz, 'premium-calculo.js'), 'utf8'))(); const C = globalThis.LODE_PREMIUM_CALC;
const html = readFileSync(join(raiz, 'index.html'), 'utf8'), txt = html.slice(html.indexOf('const ALIMENTOS_TXT = `') + 23, html.indexOf('`;', html.indexOf('const ALIMENTOS_TXT = `')));
const alimentos = txt.split('\n').map((l) => { const [n, , mac, uni] = l.split('|'), [kcal, p, c, g] = mac.split(',').map(Number), u = {}; uni.split(',').forEach((x) => { const [k, v] = x.split(':'); u[k] = +v; }); return { n, kcal, p, c, g, u }; });
const AHORA = new Date(2026, 11, 30, 13).getTime(), DIA = 864e5;
const ini = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
const MUS = { Banca: { p: 'pecho', s: ['triceps'] }, Sentadilla: { p: 'cuadriceps', s: ['gluteos'] } };
const base = (x) => ({ registros: [], rutinas: [], alimentos, objetivo: 'hipertrofia', perfil: {}, metas: { kcal: 2500, prot: 150, carb: 300, gras: 70 }, totales: { kcal: 1500, p: 100, c: 180, g: 40 }, ahora: () => AHORA,
  seriesDe: (r) => Array.from({ length: r.series || 1 }, () => ({ reps: r.reps, peso: r.peso, tipo: r.tipo || '' })), e1rm: (p, r) => p * (1 + r / 30), claveMovimiento: (n) => n.toLowerCase(), diaClave: (t) => new Date(t).toDateString(), musculosDe: (r) => MUS[r.nombre] || null, grupo: (k) => k, nombreGrupo: (g) => g,
  inicioSemana: ini, semanaMas: (t, n) => { const d = new Date(t); d.setDate(d.getDate() + 7 * n); return d.getTime(); }, rango: () => ({ min: 6, max: 12 }), sugerir: () => null, kilos: (n, k) => k + ' kg', ...x });
let ok = 0, mal = 0; const prueba = (n, c) => { if (c) ok++; else { mal++; console.log('  ✗ ' + n); } };
const sesiones = (nombre, pesos, cada = 7, reps = 8, series = 3) => pesos.map((peso, i) => ({ nombre, equipo: 'barra', series, reps, peso, fecha: ini(AHORA) - (pesos.length - i) * cada * DIA + 2 * DIA }));
// platos: existen en el catálogo y sus cuentas son razonables
const todos = C.platos(base(), '').lista; prueba('todos los platos usan alimentos del catálogo', todos.length === C.PLATOS.length); prueba('calorías creíbles', todos.every((x) => x.kcal > 40 && x.kcal < 900 && x.p < 80));
// alergias: nunca se cuela
const lleva = (r, re) => C.platos(base(), r).lista.some((x) => re.test(x.nombre + ' ' + x.items.map((i) => i.texto).join(' ')));
[['alergia a los mariscos', /camar/i], ['intolerante a la lactosa', /leche|yogur|queso|proteína en polvo/i], ['alérgico al huevo', /huevo|clara/i], ['soy celíaca', /pan |pasta|avena/i], ['alergia al cacahuate', /almendra|cacahuate/i], ['vegana', /pollo|bistec|pavo|huevo|clara|leche|yogur|queso|atún|pescado|salmón|camar/i], ['no como cerdo, ni pescado', /pescado|atún|salmón/i], ['alergia al aguacate', /aguacate/i], ['alergia a la soya', /tofu|vegetal/i], ['kiwi, papaya', /papaya/i]].forEach(([r, re]) => prueba('evita: ' + r, !lleva(r, re)));
prueba('lo que no reconoce lo dice', C.evitar('histamina').dudas.length === 1 && C.evitar('ninguna').dudas.length === 0 && C.evitar('').dudas.length === 0);
// textos que antes se colaban (revisión del 31 dic 2026)
[['no tengo tolerancia a la lactosa', /leche|yogur|queso|proteína en polvo/i], ['No tengo alergias pero no como huevo', /huevo|clara/i], ['no tengo permitido comer mariscos', /camar|atún|salmón|pescado/i], ['leguminosas', /tofu|proteína vegetal|frijol|lenteja|garbanzo/i], ['frutos del mar', /camar|atún|salmón|pescado/i], ['caseína', /leche|yogur|queso|proteína en polvo/i], ['avellana', /almendra/i], ['pistache', /almendra/i], ['cacahuete', /almendra/i], ['harinas', /pan |pasta|avena/i], ['pan', /pan /i], ['jitomate', /jitomate|pico de gallo/i], ['fresas', /fresa|fruta picada/i], ['aves', /pollo|pavo/i]].forEach(([t, re]) => prueba('no se cuela: ' + t, !lleva(t, re)));
['no', 'Ninguna', 'nada', 'no tengo', 'No tengo alergias', 'no tengo ninguna alergia', 'sin alergias.', ''].forEach((t) => { const e = C.evitar(t); prueba('sin alergias: «' + t + '»', !e.dudas.length && !e.quita.size); });
let q = C.sugerirComida(base(), 13, 'histamina'); prueba('con dudas no propone nada hasta aclarar', q.aclarar && !q.opciones.length && C.sugerirComida(base(), 13, 'histamina', true).opciones.length > 0);
// sugerencias
let r = C.sugerirComida(base(), 13, ''); prueba('sugiere 3 distintas que caben en lo que falta', r.opciones.length === 3 && r.opciones.every((x) => x.kcal <= 1000 * 1.08 + 30) && r.falta.p === 50);
prueba('meta cumplida: no empuja a comer ni a compensar', C.sugerirComida(base({ totales: { kcal: 2600, p: 90, c: 1, g: 1 } }), 20, '').lleno === true);
// fuerza
r = C.fuerza(base({ registros: [...sesiones('Banca', [60, 62.5, 65]), { nombre: 'Banca', series: 1, reps: 30, peso: 60, fecha: AHORA }, { nombre: 'Banca', series: 1, reps: 5, peso: 200, tipo: 'w', fecha: AHORA }] }), 0); prueba('ni series de 30 ni calentamientos inflan la fuerza', r[0].puntos.length === 3 && Math.max(...r[0].puntos.map((x) => x.v)) < 90);
// rutina
const rt = { id: 'a', nombre: 'A', ejercicios: [{ nombre: 'Banca', equipo: 'barra', series: 3, reps: 10 }] }, aj = (regs) => C.ajustarRutina(base({ registros: regs }), rt, AHORA);
prueba('sin datos no cambia nada', aj([]).cambios.length === 0); r = aj(sesiones('Banca', [60, 62.5, 65, 67.5])); prueba('pocas series: una más, con motivo', r.nueva.ejercicios[0].series === 4 && /meta empieza en 10/.test(r.cambios[0].motivo)); prueba('no toca la rutina original', rt.ejercicios[0].series === 3);
prueba('estancado: cambia repeticiones dentro del rango', aj(sesiones('Banca', [60, 60, 60, 60])).nueva.ejercicios[0].reps === 8); prueba('tres sesiones cayendo: una serie menos', aj(sesiones('Banca', [70, 66, 62])).nueva.ejercicios[0].series === 2);
prueba('demasiadas series: una menos', aj([...sesiones('Banca', [60, 62.5, 65, 67.5], 7, 8, 24)]).nueva.ejercicios[0].series === 2);
// el mismo dato no ajusta dos veces: sin entrenos nuevos desde el último ajuste, nada cambia
[[70, 66, 62], [60, 60, 60, 60], [60, 62.5, 65, 67.5]].forEach((p, i) => [0, 7, 14].forEach((d) => prueba('sin entrenar no se repite ' + i + '/' + d, C.ajustarRutina(base({ registros: sesiones('Banca', p), ajustada: () => AHORA - DIA }), rt, AHORA + d * DIA).cambios.length === 0)));
prueba('con entrenos nuevos vuelve a ajustar', C.ajustarRutina(base({ registros: sesiones('Banca', [70, 66, 62]), ajustada: () => ini(AHORA) - 25 * DIA }), rt, AHORA).cambios.length === 1);
// el coach dice lo mismo que la app sobre lo que falta
const semana = [{ nombre: 'Empuje', dias: [1, 4], ejercicios: [{ nombre: 'Banca', series: 3, reps: 8 }] }, { nombre: 'Pierna', dias: [2], ejercicios: [{ nombre: 'Sentadilla', series: 4, reps: 8 }] }];
const cx = C.contexto(base({ rutinas: semana, sinRutina: () => ['Pantorrillas', 'Trapecio'], revisar: (r) => (r.nombre === 'Pierna' ? ['Aviso de prueba.'] : []) }), AHORA);
prueba('al coach le llegan los músculos sin rutina', /ninguna de sus rutinas trabaja: Pantorrillas, Trapecio\./.test(cx)); prueba('y las series en cero o cortas, con su meta', /espalda 0 \(meta 10 a 20\)/i.test(cx) && /pecho 6 \(meta 10 a 20\)/i.test(cx)); prueba('y el aviso de cada rutina', /en «Pierna»: Aviso de prueba\./.test(cx) && !/en «Empuje»/.test(cx));
prueba('dos días por semana cuentan doble', C.semanaPlaneada(base({ rutinas: semana })).find((x) => x.g === 'triceps').n === 3); prueba('sin rutinas no inventa una revisión', !/REVISIÓN/.test(C.contexto(base(), AHORA)));
const larga = Array.from({ length: 7 }, (_, i) => ({ nombre: 'Rutina ' + i, dias: [i], ejercicios: Array.from({ length: 12 }, () => ({ nombre: 'Un ejercicio con nombre bastante largo', series: 3, reps: 10 })) })); const cl = C.contexto(base({ rutinas: larga, sinRutina: () => ['Trapecio'] }), AHORA); prueba('con muchas rutinas, la revisión no se corta', cl.length <= 4900 && /trabaja: Trapecio/.test(cl) && /Hoy lleva/.test(cl));
// resumen y meses
const ws = ini(AHORA) - 7 * DIA; r = C.resumen(base({ registros: sesiones('Banca', [60, 62.5, 65]), rutinas: [{ dias: [1, 3] }] }), ws); prueba('resumen con cifras reales', /1 día de los 2/.test(r.parrafos[0]) && /65 kg por 8/.test(r.parrafos[1]) && !/NaN|undefined/.test(r.parrafos.join())); prueba('semana vacía no regaña', C.resumen(base(), ws).vacia);
const m = 2026 * 12; r = C.comparar(base({ registros: [{ nombre: 'Banca', series: 1, reps: 5, peso: 50, fecha: new Date(2026, 1, 10).getTime() }, { nombre: 'Banca', series: 1, reps: 5, peso: 50, fecha: new Date(2026, 0, 28).getTime() }] }), m + 1, m, new Date(2026, 1, 12).getTime()); prueba('mes a medias: se cortan los dos al mismo día', r.dias === 12 && r.a.dias === 1 && r.b.dias === 0);
r = C.contexto(base({ perfil: { sexo: 'm', edad: 30, peso: 60, restr: 'nuez', nombre: 'Ana Secreta', usuario: 'ana.fit' }, registros: sesiones('Banca', [60, 62]) }), AHORA); prueba('al coach no va el nombre ni el usuario', !/Ana|ana\.fit/.test(r) && /«nuez»/.test(r) && /mujer/.test(r) && r.length < 4901);
console.log(ok + '/' + (ok + mal) + ' pruebas pasaron'); if (mal) process.exit(1);
