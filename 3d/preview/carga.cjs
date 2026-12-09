// Peso de ejemplo de cada ejercicio -> carga que recibe el motor (igual que calcularCarga de index.html, en kg y con el
// inventario de discos por defecto). Lo usan grabar.cjs y revisar.cjs.
const INV = [25, 20, 15, 10, 5, 2.5, 1.25];
const f = (v) => (Math.round(v * 100) / 100).toString() + ' kg';
function cargaDemo(e) {
  const t = e.demo || 0;
  if (e.e === 'B' || e.e === 'S' || e.carga === 'discos') {
    const barra = e.e === 'B' ? 20 : 0; // Smith y máquinas de discos: la barra/el carro no cuentan
    let resto = Math.max(0, (t - barra) / 2); const discos = [];
    for (const d of INV) while (resto >= d - 1e-9) { discos.push(d); resto -= d; }
    const lado = discos.reduce((s, d) => s + d, 0), real = barra + lado * 2;
    return { tipo: 'barra', unidad: 'kg', discos, total: real, etiqueta: (lado ? f(lado) + ' × lado · ' : 'Barra sola · ') + f(real) + (lado ? ' total' : '') };
  }
  if (e.e === 'M' || e.e === 'D') {
    if (e.una || e.e === 'D') return { tipo: 'mancuerna', kg: t, total: t, etiqueta: f(t) + (e.e === 'D' ? '' : e.una === 'mancuerna' ? ' · una mancuerna' : e.una === 'kettlebell' ? ' · kettlebell' : ' · una mano') };
    return { tipo: 'mancuerna', kg: t / 2, total: t, etiqueta: f(t / 2) + ' por mano · ' + f(t) + ' total' };
  }
  if (e.e === 'C') return { tipo: 'corporal', total: t, etiqueta: t ? 'Peso corporal + ' + f(t) + ' de lastre' : 'Peso corporal' };
  const sel = Math.round(t / 5);
  return { tipo: 'pila', sel, total: sel * 5, etiqueta: sel ? 'Pin en la placa ' + sel + ' · ' + f(sel * 5) : 'Sin placas' };
}
module.exports = { cargaDemo };
