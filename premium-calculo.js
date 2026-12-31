/* LODE · Lode Premium: los cálculos (sin pantalla). Los usa premium.js y se prueban aparte con node (servidor/pruebas/premium-calculo.pruebas.mjs).
   Todo sale de lo que la persona ya anotó en la app y se calcula en su teléfono. «api» es el puente que arma index.html (premiumApi). */
(function (raiz) {
  'use strict';
  const DIA = 864e5;
  const f1 = new Intl.NumberFormat('es', { maximumFractionDigits: 1 }), f0 = new Intl.NumberFormat('es', { maximumFractionDigits: 0 });
  const efectivas = (api, r) => api.seriesDe(r).filter((x) => x.tipo !== 'w');
  const suma = (l, f) => l.reduce((s, x) => s + f(x), 0);
  const media = (l) => (l.length ? suma(l, (x) => x) / l.length : 0);
  const plural = (n, uno, varios) => f0.format(n) + ' ' + (n === 1 ? uno : varios);

  /* ---------- Fuerza estimada por ejercicio (Epley). Con más de 12 repeticiones la fórmula exagera: esas series no cuentan. ---------- */
  function fuerza(api, desde) {
    const m = new Map();
    api.registros.forEach((r) => {
      if (r.fecha < (desde || 0)) return;
      const k = api.claveMovimiento(r.nombre), d = api.diaClave(r.fecha);
      efectivas(api, r).forEach((x) => {
        if (!(x.peso > 0) || !(x.reps >= 1) || x.reps > 12) return;
        const e = m.get(k) || { clave: k, nombre: r.nombre, equipo: r.equipo, ult: 0, dias: new Map() };
        if (r.fecha >= e.ult) { e.ult = r.fecha; e.nombre = r.nombre; e.equipo = r.equipo; }
        const v = api.e1rm(x.peso, x.reps), a = e.dias.get(d);
        if (!a || v > a.v) e.dias.set(d, { v, fecha: r.fecha, peso: x.peso, reps: x.reps });
        m.set(k, e);
      });
    });
    return [...m.values()].map((e) => ({ clave: e.clave, nombre: e.nombre, equipo: e.equipo, ult: e.ult, puntos: [...e.dias.values()].sort((a, b) => a.fecha - b.fecha) }))
      .sort((a, b) => b.puntos.length - a.puntos.length || b.ult - a.ult);
  }

  /* ---------- Series por músculo contra la meta de la semana ---------- */
  const GRUPOS = ['pecho', 'espalda', 'hombros', 'biceps', 'triceps', 'cuadriceps', 'isquios', 'gluteos', 'pantorrillas', 'abdomen', 'trapecio', 'antebrazo'];
  const CHICOS = new Set(['pantorrillas', 'abdomen', 'trapecio', 'antebrazo']);
  // orientativo: la mayoría progresa entre 10 y 20 series semanales por músculo; menos en los chicos, que ya trabajan en los compuestos
  const metaSeries = (g, objetivo) => { const b = objetivo === 'fuerza' ? [6, 14] : objetivo === 'resistencia' ? [8, 16] : [10, 20]; return CHICOS.has(g) ? [Math.round(b[0] * .4), Math.round(b[1] * .7)] : b; };
  function seriesPorMusculo(api, desde, hasta) { // el músculo principal cuenta 1 serie; el que ayuda, media
    const t = {}; GRUPOS.forEach((g) => { t[g] = 0; });
    const cache = new Map();
    api.registros.forEach((r) => {
      if (r.fecha < desde || r.fecha >= hasta) return;
      const ck = r.nombre + '|' + (r.musculo || ''); let mu = cache.get(ck); if (mu === undefined) { mu = api.musculosDe(r); cache.set(ck, mu); }
      if (!mu) return;
      const n = efectivas(api, r).length, p = api.grupo(mu.p); if (p in t) t[p] += n;
      new Set(mu.s.map(api.grupo)).forEach((g) => { if (g !== p && g in t) t[g] += n * .5; });
    });
    return t;
  }
  function semanaMusculos(api, ahora, cuantas) { // cuantas = 0: la semana en curso; n: el promedio de las n semanas completas anteriores
    const ini = api.inicioSemana(ahora);
    const t = cuantas ? seriesPorMusculo(api, api.semanaMas(ini, -cuantas), ini) : seriesPorMusculo(api, ini, Infinity);
    return GRUPOS.map((g) => { const n = cuantas ? Math.round(t[g] / cuantas * 2) / 2 : t[g], m = metaSeries(g, api.objetivo); return { g, nombre: api.nombreGrupo(g), n, min: m[0], max: m[1], estado: n < m[0] ? 'falta' : n > m[1] ? 'mucho' : 'bien' }; });
  }

  /* ---------- Récords de fuerza dentro de un periodo ---------- */
  function mejoras(api, desde, hasta) { // ejercicios cuya mejor fuerza estimada del periodo supera todo lo anterior
    return fuerza(api, 0).map((e) => {
      const antes = e.puntos.filter((p) => p.fecha < desde), en = e.puntos.filter((p) => p.fecha >= desde && p.fecha < hasta);
      if (!antes.length || !en.length) return null;
      const a = Math.max(...antes.map((p) => p.v)), b = en.reduce((m, p) => (p.v > m.v ? p : m));
      return b.v > a + 1e-6 ? { nombre: e.nombre, sube: (b.v - a) / a, peso: b.peso, reps: b.reps } : null;
    }).filter(Boolean).sort((a, b) => b.sube - a.sube);
  }
  function cifras(api, desde, hasta) {
    const rs = api.registros.filter((r) => r.fecha >= desde && r.fecha < hasta);
    return { dias: new Set(rs.map((r) => api.diaClave(r.fecha))).size, series: suma(rs, (r) => efectivas(api, r).length),
      volumen: suma(rs, (r) => suma(efectivas(api, r), (x) => x.peso * x.reps)), records: mejoras(api, desde, hasta).length };
  }

  /* ---------- Un mes contra otro. Si uno va a medias, los dos se cortan al mismo día para que sea justo. ---------- */
  const mesIni = (y, m) => new Date(y, m, 1).getTime();
  function meses(api) {
    const s = new Set(api.registros.map((r) => { const d = new Date(r.fecha); return d.getFullYear() * 12 + d.getMonth(); }));
    return [...s].sort((a, b) => b - a);
  }
  function comparar(api, a, b, ahora) { // a, b = año * 12 + mes
    const hoy = new Date(ahora), actual = hoy.getFullYear() * 12 + hoy.getMonth(), parcial = a === actual || b === actual;
    const dias = parcial ? hoy.getDate() : 31;
    const de = (k) => { const y = Math.floor(k / 12), m = k % 12, ini = mesIni(y, m), fin = Math.min(mesIni(y, m + 1), new Date(y, m, dias + 1).getTime()); return cifras(api, ini, fin); };
    return { a: de(a), b: de(b), dias: parcial ? dias : 0 };
  }

  /* ---------- Resumen de una semana, en palabras ---------- */
  function resumen(api, ini) {
    const fin = api.semanaMas(ini, 1), previa = api.semanaMas(ini, -1), c = cifras(api, ini, fin), a = cifras(api, previa, ini);
    const meta = new Set(api.rutinas.flatMap((r) => r.dias || [])).size || 3, p = [];
    if (!c.dias) return { vacia: true, cifras: c, parrafos: ['Esta semana no anotaste ningún entreno. Para volver no hace falta recuperar lo perdido: haz tu próxima rutina con pesos un poco más ligeros y sube desde ahí.'] };
    p.push('Entrenaste ' + plural(c.dias, 'día', 'días') + (c.dias >= meta ? ' y cumpliste tu plan de ' + meta + '.' : ' de los ' + meta + ' que tienes en tu plan.') + ' En total fueron ' + plural(c.series, 'serie', 'series') +
      (a.series ? (Math.abs(c.series - a.series) <= Math.max(2, a.series * .05) ? ', casi las mismas que la semana anterior.' : ', ' + f0.format(Math.abs(c.series - a.series)) + (c.series > a.series ? ' más' : ' menos') + ' que la semana anterior.') : '.'));
    const mj = mejoras(api, ini, fin);
    if (mj.length) p.push('Tu mejor avance fue en ' + mj[0].nombre + ': ' + api.kilos(mj[0].nombre, mj[0].peso) + ' por ' + plural(mj[0].reps, 'repetición', 'repeticiones') + ', tu mejor marca de fuerza hasta ese momento.' +
      (mj.length > 1 ? ' También mejoraste en ' + mj.slice(1, 3).map((x) => x.nombre).join(' y ') + '.' : ''));
    else p.push('No hubo marcas nuevas. Es normal: la fuerza sube por temporadas, y repetir tus pesos con buena técnica también cuenta.');
    const t = seriesPorMusculo(api, ini, fin), hab = seriesPorMusculo(api, api.semanaMas(ini, -4), ini);
    const falta = GRUPOS.map((g) => ({ g, n: t[g], m: metaSeries(g, api.objetivo), h: hab[g] })).filter((x) => !CHICOS.has(x.g) && x.n < x.m[0] && (x.h > 0 || x.n > 0)).sort((x, y) => x.n / x.m[0] - y.n / y.m[0]);
    if (falta.length) p.push('Lo que menos trabajaste fue ' + api.nombreGrupo(falta[0].g).toLowerCase() + ': ' + f1.format(falta[0].n) + ' series, y tu meta empieza en ' + falta[0].m[0] + '. La próxima semana dale prioridad al principio del entreno, cuando tienes más energía.');
    else p.push('Todos tus músculos grandes llegaron a su meta de series. La próxima semana mantén este ritmo y busca una repetición más en tu primer ejercicio.');
    return { cifras: c, parrafos: p };
  }

  /* ---------- Rutina que se ajusta: como mucho 3 cambios por rutina a la semana, siempre pequeños y con su motivo ---------- */
  function ajustarRutina(api, rt, ahora) {
    // «desde»: el último ajuste de esta rutina. Solo cuentan entrenos posteriores; si no, el mismo dato ajustaría dos lunes seguidos
    const ini = api.inicioSemana(ahora), desde = api.ajustada ? api.ajustada(rt.id) : 0, hace4 = Math.max(api.semanaMas(ini, -4), desde), F = new Map(fuerza(api, 0).map((e) => [e.clave, e]));
    const prom = seriesPorMusculo(api, api.semanaMas(ini, -3), ini), cambios = [], tocados = new Set();
    const semanasConDatos = new Set(api.registros.filter((r) => r.fecha >= api.semanaMas(ini, -3) && r.fecha < ini).map((r) => api.inicioSemana(r.fecha))).size;
    const nueva = { ...rt, ejercicios: rt.ejercicios.map((e) => ({ ...e })) };
    nueva.ejercicios.forEach((e, i) => {
      const h = F.get(api.claveMovimiento(e.nombre)), rec = h ? h.puntos.filter((p) => p.fecha >= hace4).slice(-4) : [];
      if (rec.length < 3 || cambios.length >= 3) return;
      const u = rec.slice(-3), rg = api.rango(e.nombre);
      if (u[0].v > u[1].v * 1.005 && u[1].v > u[2].v * 1.005 && u[2].v < u[0].v * .95 && e.series > 2) { // tres sesiones cayendo: descansar un poco
        cambios.push({ i, nombre: e.nombre, que: e.series + ' → ' + (e.series - 1) + ' series', motivo: 'Tu fuerza bajó en las últimas 3 sesiones. Una serie menos te ayuda a recuperarte.' }); e.series--; tocados.add(i); return;
      }
      if (rec.length >= 4 && Math.max(...rec.slice(1).map((p) => p.v)) <= rec[0].v * 1.01) { // cuatro sesiones sin subir: cambiar el estímulo
        const medio = (rg.min + rg.max) / 2, reps = Math.min(rg.max, Math.max(rg.min, e.reps > medio ? e.reps - 2 : e.reps + 2));
        if (reps !== e.reps) { cambios.push({ i, nombre: e.nombre, que: e.reps + ' → ' + reps + ' repeticiones', motivo: 'Llevas 4 sesiones con la misma fuerza. ' + (reps < e.reps ? 'Menos repeticiones con algo más de peso' : 'Más repeticiones con algo menos de peso') + ' suele desatorarlo.' }); e.reps = reps; tocados.add(i); }
      }
    });
    if (semanasConDatos >= 2 && (!desde || (desde < api.semanaMas(ini, -2) && api.registros.some((r) => r.fecha > desde)))) { // el volumen solo se toca con al menos 2 de las últimas 3 semanas entrenadas
      const vistos = new Set();
      nueva.ejercicios.forEach((e, i) => {
        const mu = api.musculosDe({ nombre: e.nombre }), g = mu && api.grupo(mu.p); if (!g || !(g in prom) || vistos.has(g)) return; vistos.add(g);
        const n = prom[g] / semanasConDatos, m = metaSeries(g, api.objetivo);
        if (cambios.length >= 3 || tocados.has(i)) return;
        if (n > 0 && n < m[0] && e.series < 5) { cambios.push({ i, nombre: e.nombre, que: e.series + ' → ' + (e.series + 1) + ' series', motivo: api.nombreGrupo(g) + ' va en ' + f1.format(n) + ' series por semana y tu meta empieza en ' + m[0] + '.' }); e.series++; tocados.add(i); }
        else if (n > m[1] && e.series > 2) { cambios.push({ i, nombre: e.nombre, que: e.series + ' → ' + (e.series - 1) + ' series', motivo: api.nombreGrupo(g) + ' va en ' + f1.format(n) + ' series por semana, arriba de tu tope de ' + m[1] + '.' }); e.series--; tocados.add(i); }
      });
    }
    return { nueva, cambios };
  }
  function proximos(api, rt) { // con cuánto peso empezar la próxima vez
    return rt.ejercicios.map((e) => {
      const k = api.claveMovimiento(e.nombre), rs = api.registros.filter((r) => api.claveMovimiento(r.nombre) === k).sort((a, b) => a.fecha - b.fecha);
      const ef = rs.length ? rs.filter((r) => api.diaClave(r.fecha) === api.diaClave(rs[rs.length - 1].fecha)).flatMap((r) => efectivas(api, r)) : [];
      const s = ef.length ? api.sugerir(e.equipo === 'auto' ? rs[rs.length - 1].equipo : e.equipo, ef[ef.length - 1], e.nombre) : null;
      return { nombre: e.nombre, txt: !s ? 'Sin datos aún' : s.peso > 0 ? api.kilos(e.nombre, s.peso) + ' × ' + s.reps : s.reps + ' repeticiones', tipo: s ? s.tipo : '' };
    });
  }

  /* ---------- Sugerencias de comida ---------- */
  // [momento m = mañana, t = tarde, n = noche; nombre; [alimento del catálogo, cantidad, unidad]…]
  const PLATOS = [
    ['mn', 'Huevos revueltos con frijoles y tortilla', ['Huevo revuelto', 2, 'pieza'], ['Frijoles', 100, 'g'], ['Tortilla de maíz', 2, 'pieza']],
    ['m', 'Claras con espinaca y pan integral', ['Clara de huevo', 5, 'pieza'], ['Espinaca', 1, 'taza'], ['Pan integral', 2, 'rebanada']],
    ['m', 'Avena con leche y plátano', ['Avena', 50, 'g'], ['Leche descremada', 1, 'vaso'], ['Plátano', 1, 'pieza']],
    ['mtn', 'Yogur griego con fresas y avena', ['Yogur griego', 1, 'taza'], ['Fresas', 1, 'taza'], ['Avena', 20, 'g']],
    ['mtn', 'Licuado de proteína con plátano', ['Proteína en polvo', 1, 'scoop'], ['Leche descremada', 1, 'vaso'], ['Plátano', 1, 'pieza']],
    ['mtn', 'Proteína con agua', ['Proteína en polvo', 1, 'scoop']],
    ['t', 'Pechuga de pollo con arroz y ensalada', ['Pechuga de pollo', 150, 'g'], ['Arroz blanco', 1, 'taza'], ['Ensalada verde', 1, 'plato']],
    ['t', 'Bistec con frijoles y nopales', ['Bistec', 1, 'filete'], ['Frijoles', 150, 'g'], ['Nopales', 1, 'taza']],
    ['tn', 'Tacos de pollo en tortilla de maíz', ['Pollo deshebrado', 120, 'g'], ['Tortilla de maíz', 3, 'pieza'], ['Pico de gallo', 60, 'g']],
    ['tn', 'Tostadas de atún con aguacate', ['Atún en agua', 1, 'lata'], ['Tostada', 2, 'pieza'], ['Aguacate', 40, 'g']],
    ['tn', 'Pescado con papa y verduras', ['Pescado', 150, 'g'], ['Papa cocida', 1, 'pieza'], ['Verduras al vapor', 1, 'taza']],
    ['tn', 'Salmón con arroz integral', ['Salmón', 120, 'g'], ['Arroz integral', 120, 'g'], ['Brócoli', 1, 'taza']],
    ['tn', 'Camarones con ensalada', ['Camarones', 150, 'g'], ['Ensalada verde', 1, 'plato'], ['Aguacate', 40, 'g']],
    ['t', 'Lentejas con arroz', ['Lentejas', 1, 'taza'], ['Arroz blanco', 100, 'g'], ['Jitomate', 1, 'pieza']],
    ['t', 'Pasta con pollo', ['Pasta', 1, 'taza'], ['Pechuga de pollo', 120, 'g'], ['Calabacita', 1, 'taza']],
    ['tn', 'Tofu con verduras y arroz', ['Tofu', 200, 'g'], ['Verduras al vapor', 1, 'taza'], ['Arroz blanco', 100, 'g']],
    ['n', 'Quesadillas de panela con nopales', ['Queso panela', 60, 'g'], ['Tortilla de maíz', 2, 'pieza'], ['Nopales', 1, 'taza']],
    ['n', 'Pechuga de pavo con pan integral', ['Pechuga de pavo', 4, 'rebanada'], ['Pan integral', 2, 'rebanada'], ['Jitomate', 60, 'g']],
    ['n', 'Atún con pepino y jitomate', ['Atún en agua', 1, 'lata'], ['Pepino', 1, 'taza'], ['Jitomate', 1, 'pieza']],
    ['mn', 'Queso cottage con papaya', ['Queso cottage', 1, 'taza'], ['Papaya', 1, 'taza']],
    ['tn', 'Garbanzos con verduras y quinoa', ['Garbanzos', 1, 'taza'], ['Quinoa', 90, 'g'], ['Verduras al vapor', 1, 'taza']],
    ['mtn', 'Proteína vegetal con plátano', ['Proteína vegetal', 1, 'scoop'], ['Plátano', 1, 'pieza']],
    ['mtn', 'Manzana con almendras', ['Manzana', 1, 'pieza'], ['Almendras', 20, 'g']],
    ['mtn', 'Fruta picada', ['Fruta picada', 1, 'taza']],
    ['tn', 'Caldo de pollo con verduras', ['Caldo de pollo', 1, 'plato'], ['Verduras al vapor', 100, 'g']]
  ];
  const TIENE = { // qué lleva cada alimento que mucha gente evita
    lacteo: /leche (entera|desc|semi|desl)|yogur|queso|prote[ií]na en polvo/i, huevo: /huevo|clara/i, pescado: /at[uú]n|salm[oó]n|pescado/i, marisco: /camar/i,
    gluten: /pan |pasta|avena/i, soya: /tofu|prote[ií]na vegetal|pan |at[uú]n/i, nuez: /almendra|nuez/i, cacahuate: /cacahuate/i, carne: /pollo|bistec|pavo/i, cerdo: /cerdo|jam[oó]n/i, leguminosa: /frijol|lenteja|garbanzo/i, platano: /pl[aá]tano/i, fresa: /fresa|fruta picada/i, fruta: /fresa|fruta|pl[aá]tano|manzana|papaya/i, jitomate: /jitomate|pico de gallo|ensalada|verduras al vapor|caldo/i, aguacate: /aguacate/i, maiz: /tortilla|tostada/i, arroz: /arroz/i, papa: /\bpapa\b|caldo/i, verdura: /verdura|ensalada/i
  };
  // cuidado: ante una alergia se quita de más, nunca de menos (soya: el atún enlatado y el pan suelen llevarla; avena: suele tener gluten)
  const EVITA = [
    [/lact|lacte|leche|queso|yogur|suero|caseina|crema|mantequilla/, ['lacteo'], 'lácteos'], [/huevo/, ['huevo'], 'huevo'], [/pescad|atun|salmon|sardina|tilapia/, ['pescado'], 'pescado'], [/marisc|camaron|crustace|molusc|\bmar\b/, ['marisco', 'pescado'], 'mariscos y pescado'],
    [/gluten|celia|trigo|harina|\bpan(es)?\b|pasta|avena|cebada|centeno/, ['gluten'], 'gluten'], [/soya|soja/, ['soya'], 'soya'], [/nuez|nuece|almendra|frutos? secos?|avellana|pistach|pinon|macadamia|maranon|pecan/, ['nuez', 'cacahuate'], 'nueces'], [/cacahuate|cacahuete|\bmani\b/, ['cacahuate', 'nuez'], 'cacahuate'],
    [/vegan/, ['lacteo', 'huevo', 'pescado', 'marisco', 'carne', 'cerdo'], 'productos animales'], [/vegetarian/, ['pescado', 'marisco', 'carne', 'cerdo'], 'carnes'],
    [/cerdo|puerco/, ['cerdo'], 'cerdo'], [/pollo|\baves?\b|pavo|\bres\b|carne/, ['carne', 'cerdo'], 'carnes'], [/frijol|legumin|legumbre|lenteja|garbanzo|chicharo|\bhabas?\b/, ['leguminosa', 'soya', 'cacahuate'], 'leguminosas'], [/platano|banana/, ['platano'], 'plátano'],
    [/fresa|frutos rojos|\bmoras?\b/, ['fresa'], 'fresas'], [/\bfrutas?\b/, ['fruta'], 'fruta'], [/tomate/, ['jitomate'], 'jitomate'], [/aguacate/, ['aguacate'], 'aguacate'], [/\bmaiz\b|tortilla/, ['maiz'], 'maíz'], [/arroz/, ['arroz'], 'arroz'], [/\bpapas?\b/, ['papa'], 'papa'], [/verdura/, ['verdura'], 'verduras']
  ];
  const simple = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function evitar(restr) { // { quita: Set, nombres, dudas }: lo que no se reconoce se dice, no se ignora
    const quita = new Set(), nombres = [], dudas = [];
    String(restr || '').split(/[,;.\n]| y | e /i).map((x) => x.trim()).filter(Boolean).forEach((trozo) => {
      const t = simple(trozo); if (/^(no|ningun[ao]?|nada|sin (alergias|restricciones)|(no tengo|ninguna|no) ?(ningun[ao]?)? ?(alergias?|restriccion(es)?)?)[ .!]*$/.test(t)) return; // solo la frase completa: «no tengo tolerancia a la lactosa» no es «no tengo alergias»
      let vio = false; EVITA.forEach(([re, q, n]) => { if (re.test(t)) { vio = true; q.forEach((x) => quita.add(x)); if (!nombres.includes(n)) nombres.push(n); } });
      if (!vio) dudas.push(trozo);
    });
    return { quita, nombres, dudas };
  }
  function platos(api, restr) {
    const ev = evitar(restr);
    const pal = ev.dudas.flatMap((d) => simple(d).split(/[^a-z]+/)).filter((w) => w.length > 3).map((w) => w.replace(/s$/, ''));
    const lista = PLATOS.map(([cuando, nombre, ...ing]) => {
      const items = [], t = { kcal: 0, p: 0, c: 0, g: 0 };
      for (const [n, cant, uni] of ing) {
        const ali = api.alimentos.findIndex((a) => a.n === n); if (ali < 0) return null;
        const a = api.alimentos[ali], gr = uni === 'g' ? cant : cant * a.u[uni]; if (!(gr > 0)) return null;
        ['kcal', 'p', 'c', 'g'].forEach((k) => { t[k] += a[k] * gr / 100; }); items.push({ texto: n, ali, cant, uni });
      }
      const txt = ing.map((x) => x[0] + ' ').join('');
      if ([...ev.quita].some((q) => TIENE[q].test(txt))) return null;
      if (pal.some((w) => simple(txt + nombre).includes(w))) return null; // también lo que no reconoció, si aparece por su nombre
      return { cuando, nombre, items, ...t };
    }).filter(Boolean);
    return { lista, ev };
  }
  function sugerirComida(api, hora, restr, revisado) { // con algo que no se entendió, no se propone nada hasta que la persona lo aclare (revisado)
    const { lista, ev } = platos(api, restr), t = api.totales, m = api.metas;
    const falta = { kcal: Math.round(m.kcal - t.kcal), p: Math.max(0, Math.round(m.prot - t.p)), c: Math.max(0, Math.round(m.carb - t.c)), g: Math.max(0, Math.round(m.gras - t.g)) };
    const momento = hora < 12 ? 'm' : hora < 18 ? 't' : 'n';
    if (falta.kcal < 80) return { falta, ev, opciones: [], lleno: true };
    if (ev.dudas.length && !revisado) return { falta, ev, opciones: [], aclarar: true };
    const quedan = hora < 12 ? 3 : hora < 17 ? 2 : 1, kObj = falta.kcal / quedan, pObj = Math.min(45, falta.p / quedan); // lo que falta se reparte en las comidas que quedan
    const opciones = lista.filter((x) => x.kcal <= falta.kcal * 1.08 + 30).map((x) => ({ ...x, pto: Math.abs(x.kcal - kObj) / Math.max(250, kObj) + (pObj > 5 ? Math.max(0, pObj - x.p) / pObj * 1.4 : 0) + (x.cuando.includes(momento) ? 0 : 1.2) }))
      .sort((a, b) => a.pto - b.pto);
    const sal = []; opciones.forEach((o) => { if (sal.length < 3 && !sal.some((s) => s.items[0].ali === o.items[0].ali)) sal.push(o); });
    return { falta, ev, opciones: sal };
  }

  /* ---------- Lo que se le cuenta al coach con IA: entrenos, metas, edad, sexo, peso, alergias y lo comido hoy, tal como lo dice permisoIA. Nunca el nombre, el usuario, el código ni las fotos. ---------- */
  function semanaPlaneada(api) { // series por músculo que suman sus rutinas en una semana, hechas o no
    const t = {}; GRUPOS.forEach((g) => { t[g] = 0; });
    api.rutinas.forEach((r) => { const veces = Math.max(1, (r.dias || []).length); r.ejercicios.forEach((e) => { const mu = api.musculosDe({ nombre: e.nombre }); if (!mu) return;
      const n = (parseInt(e.series, 10) || 0) * veces, p = api.grupo(mu.p); if (p in t) t[p] += n; new Set(mu.s.map(api.grupo)).forEach((g) => { if (g !== p && g in t) t[g] += n * .5; }); }); });
    return GRUPOS.map((g) => { const m = metaSeries(g, api.objetivo); return { g, nombre: api.nombreGrupo(g), n: t[g], min: m[0], max: m[1], estado: t[g] < m[0] ? 'falta' : t[g] > m[1] ? 'mucho' : 'bien' }; });
  }
  function contexto(api, ahora) {
    const l = [], p = api.perfil || {}, sexo = { h: 'hombre', hombre: 'hombre', m: 'mujer', mujer: 'mujer' }[p.sexo];
    l.push('Objetivo: ' + api.objetivo + '.' + (sexo ? ' ' + sexo + '.' : '') + (p.edad ? ' ' + parseInt(p.edad, 10) + ' años.' : '') + (p.peso ? ' Pesa ' + f1.format(+p.peso) + ' kg.' : ''));
    l.push('Alergias y preferencias de comida: ' + (String(p.restr || '').trim() ? '«' + String(p.restr).trim().slice(0, 200) + '»' : 'no lo ha dicho') + '.');
    // lo que la app ya le avisa va primero y con los ceros incluidos: sin esto el coach decía que no faltaba nada
    if (api.rutinas.length) {
      const sin = api.sinRutina ? api.sinRutina() : [], plan = semanaPlaneada(api), corto = plan.filter((x) => x.estado === 'falta'), mucho = plan.filter((x) => x.estado === 'mucho'), una = (x) => x.nombre + ' ' + f1.format(x.n) + ' (meta ' + x.min + ' a ' + x.max + ')';
      l.push('REVISIÓN DE LA APP. Músculos que ninguna de sus rutinas trabaja: ' + (sin.length ? sin.join(', ') : 'ninguno, todos aparecen en alguna rutina') + '.');
      l.push('REVISIÓN DE LA APP. Series por semana que suman sus rutinas, por debajo de la meta: ' + (corto.length ? corto.map(una).join(', ') : 'ninguna') + '. Por arriba: ' + (mucho.length ? mucho.map(una).join(', ') : 'ninguna') + '.');
      if (api.revisar) api.rutinas.slice(0, 7).forEach((r) => { const v = api.revisar(r); if (v.length) l.push('REVISIÓN DE LA APP en «' + r.nombre + '»: ' + v.slice(0, 3).join(' ')); });
    }
    api.rutinas.slice(0, 7).forEach((r) => l.push('Rutina «' + r.nombre + '»' + ((r.dias || []).length > 1 ? ' (' + r.dias.length + ' días por semana)' : '') + ': ' + r.ejercicios.slice(0, 12).map((e) => e.nombre + ' ' + e.series + 'x' + e.reps).join(', ')));
    fuerza(api, ahora - 60 * DIA).slice(0, 10).forEach((e) => l.push(e.nombre + ' (últimas sesiones): ' + e.puntos.slice(-5).map((x) => new Date(x.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) + ' ' + api.kilos(e.nombre, x.peso) + ' x ' + x.reps).join('; ')));
    const s = semanaMusculos(api, ahora, 3); if (s.some((x) => x.n > 0)) l.push('Series que de verdad hizo por semana (promedio de 3 semanas): ' + s.map((x) => x.nombre + ' ' + f1.format(x.n)).join(', '));
    if (api.metas) l.push('Hoy lleva ' + f0.format(api.totales.kcal) + ' de ' + f0.format(api.metas.kcal) + ' kcal y ' + f0.format(api.totales.p) + ' de ' + f0.format(api.metas.prot) + ' g de proteína.');
    return l.map((x) => x.slice(0, 520)).join('\n').slice(0, 4900);
  }

  raiz.LODE_PREMIUM_CALC = { GRUPOS, metaSeries, fuerza, seriesPorMusculo, semanaMusculos, mejoras, cifras, meses, comparar, resumen, ajustarRutina, semanaPlaneada, proximos, platos, evitar, sugerirComida, contexto, media, PLATOS };
})(typeof window !== 'undefined' ? window : globalThis);
