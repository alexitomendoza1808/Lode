// LODE · registro de ejercicios del avatar real (v207): qué clip anima cada ejercicio del catálogo.
// Añadir un ejercicio = añadir una línea: [nombre exacto del catálogo, código de equipo, clip, peso de ejemplo, opciones].
// El peso de ejemplo es lo que anotaría el usuario (total con barra; mancuernas = las dos, salvo «una»: una sola).
// Varios nombres pueden compartir clip (son el mismo movimiento con otro nombre).
import { SPECS } from './biblioteca.js';
import './familias/piernas.js';
import './familias/pecho.js';
import './familias/espalda.js';
import './familias/hombros.js';
import './familias/brazos.js';
import './familias/abdomen.js';

export const GRUPOS = ['piernas', 'pecho', 'espalda', 'hombros', 'brazos', 'abdomen'];
const L = {
  piernas: [
    // cuádriceps
    ['Sentadilla', 'B', 'sentadilla', 100],
    ['Sentadilla frontal', 'B', 'sentadillaFrontal', 80],
    ['Sentadilla en Smith', 'S', 'sentadillaSmith', 80],
    ['Sentadilla búlgara con mancuernas', 'M', 'bulgara', 30],
    ['Zancada búlgara con mancuernas', 'M', 'bulgara', 30],
    ['Búlgaras con mancuernas', 'M', 'bulgara', 30],
    ['Sentadilla búlgara en Smith', 'S', 'bulgaraSmith', 50],
    ['Sentadilla goblet', 'M', 'sentadillaGoblet', 24, { una: 'mancuerna' }],
    ['Sentadilla hack', 'MQ', 'sentadillaHack', 60],
    ['Sentadilla pendular', 'MQ', 'sentadillaPendular', 50],
    ['Sentadilla sissy', 'C', 'sentadillaSissy', 0],
    ['Sentadilla con peso corporal', 'C', 'sentadillaCorporal', 0],
    ['Prensa de piernas', 'MQ', 'prensa', 100],
    ['Prensa inclinada', 'MQ', 'prensa', 100],
    ['Extensión de cuádriceps', 'EP', 'extensionCuadriceps', 45],
    ['Extensión de pierna', 'EP', 'extensionCuadriceps', 45],
    ['Extensión de piernas', 'EP', 'extensionCuadriceps', 45],
    ['Extensión de pierna a una pierna', 'EP', 'extensionUnaPierna', 20],
    ['Zancadas con mancuernas', 'M', 'zancadaMancuernas', 30],
    ['Zancadas caminando', 'M', 'zancadaMancuernas', 30],
    ['Zancadas con barra', 'B', 'zancadaBarra', 60],
    ['Zancadas en Smith', 'S', 'zancadaSmith', 50],
    ['Step up con mancuernas', 'M', 'stepUp', 20],
    // isquios
    ['Peso muerto rumano', 'B', 'pesoMuertoRumano', 80],
    ['Peso muerto rumano con barra', 'B', 'pesoMuertoRumano', 80],
    ['Peso muerto rumano con mancuernas', 'M', 'rumanoMancuernas', 40],
    ['Peso muerto rumano en Smith', 'S', 'rumanoSmith', 70],
    ['Peso muerto piernas rígidas', 'B', 'piernasRigidas', 60],
    ['Buenos días', 'B', 'buenosDias', 40],
    ['Curl femoral', 'CP', 'curlFemoralTumbado', 35],
    ['Curl femoral tumbado', 'CP', 'curlFemoralTumbado', 35],
    ['Curl femoral acostado', 'CP', 'curlFemoralTumbado', 35],
    ['Curl de pierna', 'CP', 'curlFemoralTumbado', 35],
    ['Curl femoral sentado', 'CP', 'curlFemoralSentado', 40],
    ['Curl femoral de pie', 'CP', 'curlFemoralDePie', 15],
    ['Curl femoral con mancuerna', 'M', 'curlFemoralMancuerna', 10, { una: 'mancuerna' }],
    ['Curl nórdico', 'C', 'curlNordico', 0],
    // glúteos
    ['Hip thrust', 'B', 'hipThrust', 100],
    ['Hip thrust con barra', 'B', 'hipThrust', 100],
    ['Hip thrust en Smith', 'S', 'hipThrustSmith', 80],
    ['Hip thrust en máquina', 'MQ', 'hipThrustMaquina', 60],
    ['Puente de glúteo', 'C', 'puenteGluteo', 0],
    ['Patada de glúteo en polea', 'PB', 'patadaGluteoPolea', 10],
    ['Patada de glúteo en máquina', 'MQ', 'patadaGluteoMaquina', 30],
    ['Abducción de cadera en máquina', 'MQ', 'abduccionMaquina', 45],
    ['Abducción de cadera en polea', 'PB', 'abduccionPolea', 5],
    ['Pull through en polea', 'PB', 'pullThrough', 25],
    ['Peso muerto sumo', 'B', 'pesoMuertoSumo', 120],
    ['Kettlebell swing', 'M', 'kettlebellSwing', 20, { una: 'mancuerna' }],
    // pantorrillas
    ['Elevación de pantorrillas', 'MQ', 'pantorrillaDePie', 80],
    ['Elevación de pantorrillas de pie', 'MQ', 'pantorrillaDePie', 80],
    ['Gemelos en máquina', 'MQ', 'pantorrillaDePie', 80],
    ['Elevación de gemelos de pie', 'MQ', 'pantorrillaDePie', 80],
    ['Elevación de pantorrillas sentado', 'MQ', 'pantorrillaSentado', 40],
    ['Elevación de pantorrillas en Smith', 'S', 'pantorrillaSmith', 60],
    ['Elevación de pantorrillas en prensa', 'MQ', 'pantorrillaPrensa', 100],
    ['Elevación de pantorrillas con mancuernas', 'M', 'pantorrillaMancuernas', 30],
    // aductores
    ['Aducción de cadera en máquina', 'MQ', 'aduccionMaquina', 45],
    ['Aducción de cadera en polea', 'PB', 'aduccionPolea', 10],
    ['Sentadilla sumo con mancuerna', 'M', 'sentadillaSumoMancuerna', 24, { una: 'mancuerna' }],
    // cuerpo completo
    ['Thruster con barra', 'B', 'thruster', 40],
    ['Cargada de potencia', 'B', 'cargadaPotencia', 60],
    ['Burpees', 'C', 'burpees', 0]
  ],
  pecho: [
    ['Press de banca', 'B', 'pressBanca', 70],
    ['Press plano con barra', 'B', 'pressBanca', 70],
    ['Press plano con barra (libre)', 'B', 'pressBanca', 70],
    ['Press de banca inclinado', 'B', 'pressInclinado', 60],
    ['Press de banca declinado', 'B', 'pressDeclinado', 70],
    ['Press de banca en Smith', 'S', 'pressBancaSmith', 60],
    ['Press inclinado en Smith', 'S', 'pressInclinadoSmith', 50],
    ['Press declinado en Smith', 'S', 'pressDeclinadoSmith', 60],
    ['Press de banca con mancuernas', 'M', 'pressMancuernas', 50],
    ['Press inclinado con mancuernas', 'M', 'pressInclinadoMancuernas', 44],
    ['Press declinado con mancuernas', 'M', 'pressDeclinadoMancuernas', 50],
    ['Aperturas con mancuernas', 'M', 'aperturas', 24],
    ['Aperturas inclinadas con mancuernas', 'M', 'aperturasInclinadas', 20],
    ['Aperturas declinadas con mancuernas', 'M', 'aperturasDeclinadas', 24],
    ['Pullover con mancuerna', 'M', 'pullover', 24, { una: 'mancuerna' }],
    ['Pec deck', 'PD', 'pecDeck', 50],
    ['Aperturas en máquina', 'PD', 'pecDeck', 50],
    ['Contractora de pecho', 'PD', 'pecDeck', 50],
    ['Cruce de poleas', 'PA', 'crucePoleas', 25],
    ['Cruce de poleas bajo', 'PB', 'crucePoleasBajo', 20],
    ['Aperturas en polea baja', 'PB', 'crucePoleasBajo', 20],
    ['Press de pecho en máquina', 'MQ', 'pressPechoMaquina', 60],
    ['Press inclinado en máquina', 'MQ', 'pressInclinadoMaquina', 50],
    ['Flexiones', 'C', 'flexiones', 0],
    ['Flexiones declinadas', 'C', 'flexionesDeclinadas', 0],
    ['Fondos en paralelas', 'C', 'fondos', 0]
  ],
  espalda: [
    ['Remo con mancuerna', 'M', 'remoMancuerna', 22.5, { una: true }],
    ['Jalón al pecho', 'PA', 'jalonPecho', 45],
    ['Jalón al pecho en polea', 'PA', 'jalonPecho', 45],
    ['Dominadas', 'C', 'dominadas', 0],
    ['Dominadas supinas', 'C', 'dominadasSupinas', 0],
    ['Dominadas lastradas', 'C', 'dominadas', 10],
    ['Dominadas asistidas', 'MQ', 'dominadasAsistidas', 30],
    ['Jalón al pecho agarre cerrado', 'PA', 'jalonCerrado', 45],
    ['Jalón al pecho en polea (triángulo cerrado)', 'PA', 'jalonCerrado', 45],
    ['Jalón al pecho unilateral', 'PA', 'jalonUnilateral', 25],
    ['Jalón al pecho agarre supino', 'PA', 'jalonSupino', 45],
    ['Jalón tras nuca', 'PA', 'jalonTrasNuca', 35],
    ['Jalón con brazos rectos', 'PA', 'jalonBrazosRectos', 25],
    ['Pullover en polea alta', 'PA', 'jalonBrazosRectos', 25],
    ['Pullover en polea alta (barra corta)', 'PA', 'jalonBrazosRectos', 25],
    ['Remo con barra', 'B', 'remoBarra', 60],
    ['Remo con barra de pie', 'B', 'remoBarra', 60],
    ['Remo Pendlay', 'B', 'remoPendlay', 60],
    ['Remo en T', 'B', 'remoT', 50],
    ['Remo en Smith', 'S', 'remoSmith', 50],
    ['Remo con mancuernas en banco inclinado', 'M', 'remoBancoInclinado', 36],
    ['Remo en polea baja', 'PB', 'remoPoleaBaja', 50],
    ['Remo en polea baja (triángulo)', 'PB', 'remoPoleaBaja', 50],
    ['Remo unilateral en polea baja', 'PB', 'remoPoleaBaja', 25],
    ['Remo en polea baja agarre abierto', 'PB', 'remoPoleaAbierto', 45],
    ['Remo sentado en polea baja (barra)', 'PB', 'remoPoleaAbierto', 45],
    ['Remo en máquina', 'MQ', 'remoMaquina', 50],
    ['Remo invertido', 'C', 'remoInvertido', 0],
    ['Peso muerto', 'B', 'pesoMuerto', 100],
    ['Rack pull', 'B', 'rackPull', 120],
    ['Hiperextensiones', 'C', 'hiperextension', 0],
    ['Extensión lumbar en máquina', 'MQ', 'hiperextension', 30],
    // trapecio
    ['Encogimientos con barra', 'B', 'encogimientoBarra', 80],
    ['Encogimientos con mancuernas', 'M', 'encogimientoMancuernas', 50],
    ['Encogimientos en Smith', 'S', 'encogimientoSmith', 60],
    ['Encogimientos en máquina', 'MQ', 'encogimientoPolea', 60],
    ['Encogimientos con mancuernas sentado', 'M', 'encogimientoSentado', 40],
    ['Encogimiento de hombros en polea baja (barra)', 'PB', 'encogimientoPolea', 40],
    ['Encogimientos con barra en polea', 'PB', 'encogimientoPolea', 40]
  ],
  hombros: [
    ['Press militar', 'B', 'pressMilitar', 50],
    ['Press militar sentado', 'B', 'pressMilitarSentado', 45],
    ['Press militar en Smith', 'S', 'pressMilitarSmith', 40],
    ['Press tras nuca', 'B', 'pressTrasNuca', 40],
    ['Press de hombros con mancuernas', 'M', 'pressHombrosMancuernas', 36],
    ['Press militar con mancuernas sentado', 'M', 'pressHombrosMancuernas', 36],
    ['Press militar con mancuernas', 'M', 'pressMilitarMancuernas', 32],
    ['Press Arnold', 'M', 'pressArnold', 28],
    ['Press de hombros en máquina', 'MQ', 'pressHombrosMaquina', 40],
    ['Elevaciones laterales con mancuernas', 'M', 'elevacionesLaterales', 16],
    ['Elevaciones laterales en polea', 'PB', 'lateralPolea', 10],
    ['Elevaciones laterales en máquina', 'MQ', 'lateralMaquina', 30],
    ['Elevaciones frontales con mancuernas', 'M', 'frontalesMancuernas', 16],
    ['Elevaciones frontales con barra', 'B', 'frontalesBarra', 30],
    ['Elevaciones frontales en polea', 'PB', 'frontalesPolea', 20],
    ['Pájaros con mancuernas', 'M', 'pajaros', 16],
    ['Pec deck inverso', 'PD', 'pecDeckInverso', 35],
    ['Face pull', 'PA', 'facePull', 25],
    ['Face pull con cuerda', 'PA', 'facePull', 25],
    ['Face pulls en polea (cuerda)', 'PA', 'facePull', 25],
    ['Face pull en polea alta (cuerda)', 'PA', 'facePull', 25],
    ['Remo al mentón', 'B', 'remoMenton', 40],
    ['Remo al mentón en polea', 'PB', 'remoMentonPolea', 30],
    ['Elevaciones en Y con mancuernas', 'M', 'elevacionesY', 10]
  ],
  brazos: [
    // bíceps
    ['Curl de bíceps con barra', 'B', 'curlBarra', 30],
    ['Curl con barra Z', 'B', 'curlBarra', 30],
    ['Curl de bíceps con mancuernas', 'M', 'curlMancuernas', 24],
    ['Curl martillo con mancuernas', 'M', 'curlMartillo', 24],
    ['Curl concentrado', 'M', 'curlConcentrado', 12, { una: 'mancuerna' }],
    ['Curl inclinado con mancuernas', 'M', 'curlInclinado', 20],
    ['Curl predicador con barra', 'B', 'curlPredicador', 25],
    ['Curl predicador', 'B', 'curlPredicador', 25],
    ['Curl predicador con mancuerna', 'M', 'curlPredicadorMancuerna', 12, { una: 'mancuerna' }],
    ['Curl predicador en máquina', 'MQ', 'curlPredicadorMaquina', 30],
    ['Curl en polea', 'PB', 'curlPolea', 25],
    ['Curl en polea con cuerda', 'PB', 'curlPoleaCuerda', 25],
    ['Curl en polea alta', 'PA', 'curlPoleaAlta', 15],
    ['Curl araña', 'B', 'curlArana', 25],
    // antebrazo
    ['Curl invertido con barra', 'B', 'curlInvertido', 25],
    ['Curl de muñeca con barra', 'B', 'curlMuneca', 30],
    ['Curl de muñeca con mancuerna', 'M', 'curlMunecaMancuerna', 20],
    ['Curl de muñeca inverso', 'B', 'curlMunecaInverso', 25],
    ['Curl de muñeca en polea', 'PB', 'curlMunecaPolea', 20],
    ['Curl inverso con polea', 'PB', 'curlInversoPolea', 20],
    ['Paseo del granjero', 'M', 'paseoGranjero', 60],
    ['Rodillo de muñeca', 'C', 'rodilloMuneca', 5],
    ['Colgarse de la barra', 'C', 'colgarse', 0],
    // tríceps
    ['Extensión de tríceps con cuerda', 'PA', 'tricepsCuerda', 25],
    ['Extensión de tríceps en polea', 'PA', 'tricepsPolea', 30],
    ['Extensión de tríceps con barra en polea', 'PA', 'tricepsPolea', 30],
    ['Extensión de tríceps tras nuca en polea', 'PB', 'tricepsNucaPolea', 20],
    ['Extensión de tríceps por encima de la cabeza en polea (cuerda)', 'PB', 'tricepsNucaPolea', 20],
    ['Extensión de tríceps por encima de la cabeza con polea', 'PB', 'tricepsNucaPoleaBarra', 20],
    ['Press francés', 'B', 'pressFrances', 30],
    ['Press francés con mancuernas', 'M', 'pressFrancesMancuernas', 20],
    ['Extensión de tríceps tras nuca con mancuerna', 'M', 'tricepsNucaMancuerna', 16, { una: 'mancuerna' }],
    ['Patada de tríceps con mancuerna', 'M', 'patadaTriceps', 8, { una: 'mancuerna' }],
    ['Patada de tríceps en polea', 'PB', 'patadaTricepsPolea', 10],
    ['Extensión de tríceps en máquina', 'MQ', 'tricepsMaquina', 35],
    ['Press de banca agarre cerrado', 'B', 'pressCerrado', 60],
    ['Press cerrado en Smith', 'S', 'pressCerradoSmith', 50],
    ['Fondos', 'C', 'fondosTriceps', 0],
    ['Fondos en banco', 'C', 'fondosBanco', 0],
    ['Fondos en máquina', 'MQ', 'fondosMaquina', 50],
    ['Flexiones diamante', 'C', 'flexionesDiamante', 0]
  ],
  abdomen: [
    ['Crunch', 'C', 'crunch', 0],
    ['Crunch en polea', 'PA', 'crunchPolea', 30],
    ['Abdominal en polea', 'PA', 'crunchPolea', 30],
    ['Crunch en máquina', 'MQ', 'crunchMaquina', 35],
    ['Plancha', 'C', 'plancha', 0],
    ['Plancha lateral', 'C', 'planchaLateral', 0],
    ['Elevación de piernas colgado', 'C', 'elevacionPiernasColgado', 0],
    ['Elevación de piernas en banco', 'C', 'elevacionPiernasBanco', 0],
    ['Rueda abdominal', 'C', 'ruedaAbdominal', 0],
    ['Russian twist', 'C', 'russianTwist', 0],
    ['Leñador en polea', 'PA', 'lenador', 20],
    ['Pallof press', 'PB', 'pallof', 15],
    ['Abdominales bicicleta', 'C', 'bicicleta', 0],
    ['Dead bug', 'C', 'deadBug', 0],
    ['Crunch con peso', 'D', 'crunchDisco', 10],
    ['Russian twist con peso', 'D', 'russianTwistDisco', 5],
    ['Crunch inverso', 'C', 'crunchInverso', 0],
    ['Crunch oblicuo', 'C', 'crunchOblicuo', 0]
  ]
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
