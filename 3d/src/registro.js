// LODE · registro de ejercicios del avatar real (v207): qué clip anima cada ejercicio del catálogo.
// Añadir un ejercicio = añadir una línea: [nombre exacto del catálogo, código de equipo, clip, peso de ejemplo, opciones].
// El peso de ejemplo es lo que anotaría el usuario (total con barra; mancuernas = las dos, salvo «una»: una sola).
// Varios nombres pueden compartir clip (son el mismo movimiento con otro nombre).
import { SPECS } from './biblioteca.js';

export const GRUPOS = ['piernas', 'pecho', 'espalda', 'hombros', 'brazos', 'abdomen'];
const L = {
  piernas: [],
  pecho: [
    ['Press de banca', 'B', 'pressBanca', 70],
    ['Press plano con barra', 'B', 'pressBanca', 70],
    ['Press plano con barra (libre)', 'B', 'pressBanca', 70]
  ],
  espalda: [
    ['Remo con mancuerna', 'M', 'remoMancuerna', 22.5, { una: true }],
    ['Jalón al pecho', 'PA', 'jalonPecho', 45],
    ['Jalón al pecho en polea', 'PA', 'jalonPecho', 45]
  ],
  hombros: [],
  brazos: [],
  abdomen: []
};

// color del brillo de cada músculo (los mismos tonos que el selector de la app)
export const COLOR_MUSCULO = {
  pecho_sup: '#ff4d6d', pecho_med: '#ff4d6d', pecho_inf: '#ff4d6d', delt_ant: '#ff8a2a', delt_lat: '#ffb02e', delt_post: '#ffd23f',
  trap_sup: '#b44dff', trap_med: '#b44dff', dorsal: '#39ff7a', romboides: '#3de0ff', biceps: '#ff5ad1', triceps: '#4d8dff',
  antebrazo: '#ff7ab0', abs_sup: '#ffe14d', abs_inf: '#ffe14d', oblicuos: '#ffc94d', gluteos: '#ff6a3d', cuadriceps: '#ff4d4d',
  isquios: '#ff9f4d', aductores: '#ff7a5c', pantorrillas: '#ff8f6b'
};

// nombre visible de cada grupo de músculos foco (la etiqueta «ENFOQUE …» del selector)
export const NOMBRE_MUSCULO = {
  pecho_sup: 'Pecho superior', pecho_med: 'Pecho', pecho_inf: 'Pecho inferior', delt_ant: 'Deltoide anterior', delt_lat: 'Deltoide lateral',
  delt_post: 'Deltoide posterior', trap_sup: 'Trapecio', trap_med: 'Trapecio medio', dorsal: 'Dorsales', romboides: 'Romboides',
  biceps: 'Bíceps', triceps: 'Tríceps', antebrazo: 'Antebrazo', abs_sup: 'Abdomen', abs_inf: 'Abdomen inferior', oblicuos: 'Oblicuos',
  gluteos: 'Glúteos', cuadriceps: 'Cuádriceps', isquios: 'Isquiotibiales', aductores: 'Aductores', pantorrillas: 'Pantorrillas'
};
const foco = (ms) => ({ m: ms, t: NOMBRE_MUSCULO[ms[0]] || ms[0], c: COLOR_MUSCULO[ms[0]] || '#ff4d6d' });

export function registro3d() {
  const lista = [];
  let num = 0;
  for (const g of GRUPOS) for (const [n, e, clip, demo, op] of L[g]) {
    const sp = SPECS[clip];
    if (!sp) continue;
    const ms = sp.musculos || [];
    lista.push(Object.assign({ num: ++num, n, e, clip, grupo: g, demo, focos: ms.map(foco) }, op || {}));
  }
  return { grupos: GRUPOS, lista };
}
