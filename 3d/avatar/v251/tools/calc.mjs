// comprueba la calculadora de cargas con el código real de index.html
import fs from 'fs';
const s = fs.readFileSync('__LODE__/index.html', 'utf8');
const saca = (a, b) => { const i = s.indexOf(a); if (i < 0) throw new Error(a); return s.slice(i, s.indexOf(b, i)); };
const cod = saca("  const LB = 0.45359237;", "  function fkg(") + saca("  const fmtP = ", "\n") + '\n' + saca("  const INV_3D = ", "\n") + '\n' + saca("  const PASOS_3D = ", "\n") + '\n' + saca("  function mejoresDiscos", "\n  }\n") + '\n  }\n' + saca("  function pasoDe(", "  let motor3d = null");
const f = new Function('ajustes3d', 'normEq', 'px', cod + '\nreturn { calcularCarga, aUnidad, aKg, pasoDe, PASOS_3D, INV_3D };');
const px = { on: false, pila: false, paso: 0 }, aj = { paso: { kg: 5, lb: 10 }, inv: { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] } };
const { calcularCarga: C, aUnidad, aKg } = f(() => aj, (x) => x, px);
for (const [eq, t, u, una] of [['polea', 53, 'lb'], ['polea', 3, 'lb'], ['polea', 50, 'lb'], ['polea', 52.25, 'lb'], ['polea', 237, 'lb'], ['polea', 999, 'lb'], ['maquina', 53, 'kg'], ['barra', 53, 'lb'], ['barra', 30, 'lb'], ['barra', 61.3, 'kg'], ['barra', 100, 'kg'], ['smith', 53, 'lb'], ['mancuernas', 53, 'lb'], ['mancuernas', 53, 'lb', 'mancuerna'], ['mancuernas', 21, 'kg'], ['mancuernas', 1.3, 'kg'], ['disco', 7.7, 'kg'], ['corporal', 3.3, 'kg'], ['polea', 0, 'kg']]) console.log(eq, t, u, JSON.stringify(C(eq, t, u, una)));
let mal = 0, n = 0;
for (const u of ['kg', 'lb']) for (let i = 1; i <= 99999; i += +(process.argv[2] || 101)) { const t = i / 100; if (t > (u === 'kg' ? 999 : 999)) continue; n++;
  const p = C('polea', t, u); if (Math.abs(p.sel * p.paso + p.extra - t) > 1e-3 || p.sel > 20 || (p.sel === 20 && p.extra > 0) || p.extra < 0 || p.extra >= p.paso + 1e-9) { if (mal++ < 5) console.log('MAL pila', t, u, p); }
  for (const eq of ['barra', 'smith']) { const b = C(eq, t, u), B = eq === 'smith' ? 0 : u === 'lb' ? 45 : 20; if (t >= B && Math.abs(B + 2 * b.discos.reduce((a, d) => a + d, 0) - t) > 2.1e-3) { if (mal++ < 5) console.log('MAL', eq, t, u, b); } if (b.discos.some((d) => !(d > 0))) mal++; }
  const m = C('mancuernas', t, u); if (Math.abs(m.kg * 2 - aKg(t, u)) > 2e-3 || m.extra < 0 || m.extra >= m.kg && t > 6) { if (mal++ < 5) console.log('MAL manc', t, u, m); }
  if (u === 'lb') { const kg = aKg(t, 'lb'), v = aUnidad(kg, 'lb', true); if (Math.abs(v - t) > 0.0051) { if (mal++ < 5) console.log('MAL ida y vuelta', t, kg, v); } } }
console.log('casos', n, 'fallos', mal);
const viejo = (kg) => Math.round(kg / 0.45359237 * 2) / 2; let dif = 0; for (let k = 1; k <= 400; k++) { const kg = k * 1.25; if (aUnidad(kg, 'lb') !== viejo(kg)) { if (dif++ < 8) console.log('kg→lb distinto', kg, aUnidad(kg, 'lb'), viejo(kg)); } } console.log('kilos redondos que cambian', dif);
