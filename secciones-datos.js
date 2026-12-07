/* LODE · Datos de ejemplo de las secciones visuales de ENTRENO y NUTRICIÓN (secciones-lux.js).
   Cambia aquí los textos y números; más adelante se pueden conectar a datos reales
   reemplazando window.LODE_SECCIONES.entreno.stats (o cualquier parte) y llamando a LODE_SECCION.refrescar('entreno'). */
window.LODE_SECCIONES = {
  // Gráficas (Progreso): solo el título gigante y la media rueda animada
  graficas: {
    palabra: 'GRÁFICAS',
    nav: [['datos', 'lxGrid'], ['análisis', 'lxFases'], ['progreso', 'lxStats']],
    hueco: ['periodoChips'],   // dentro del recuadro de cristal: 7 días · 30 días · 90 días · Todo
    grid: {
      etiqueta: 'Lo que se mide',
      titulo: 'Todo tu entreno convertido en datos',
      tiles: ['Días', 'Series', 'Volumen', 'Récords', 'Racha', 'Músculos', 'Ejercicios', 'Frecuencia', 'Fuerza', 'Constancia']
    },
    fases: {
      etiqueta: 'Cómo se analiza',
      titulo: 'De cada serie a una tendencia clara',
      lado: 'Elige el periodo y las gráficas se recalculan con tus registros.',
      tarjetas: [
        { icono: 'pesa', titulo: 'Registras', texto: 'Cada serie que anotas guarda peso, repeticiones y fecha.' },
        { icono: 'calendario', titulo: 'Se agrupa', texto: 'Tus entrenos se ordenan por día, semana y grupo muscular.' },
        { icono: 'macros', titulo: 'Se compara', texto: 'Ves qué músculos entrenas más y cuáles se quedan atrás.' },
        { icono: 'check', titulo: 'Resultado', texto: 'Sabes exactamente dónde mejorar en tu próxima rutina.' }
      ]
    },
    stats: {
      etiqueta: 'Progreso',
      titulo: ['Lo que mides', 'es lo que mejoras'],
      pildora: 'Progreso',
      de: 52, a: 100, sufijo: ' kg',
      descripcion: 'en press de banca en 6 meses',
      delta: '+48 kg', deltaTexto: 'más en tu mejor marca',
      metricas: [
        { n: 96, texto: 'entrenos analizados' },
        { n: 2140, texto: 'series registradas' },
        { n: 21, texto: 'músculos medidos' }
      ],
      destacado: {
        tags: ['Tu semana', 'volumen', 'récords', 'frecuencia'],
        etiqueta: 'Récords',
        numero: 12,
        texto: 'marcas personales superadas en los últimos 3 meses.',
        boton: 'Ver más', accion: ''
      }
    }
  },

  entreno: {
    palabra: 'ENTRENO',
    nav: [['grupos', 'lxGrid'], ['fases', 'lxFases'], ['progreso', 'lxStats']],
    hueco: ['btnLibre'],   // dentro del recuadro de cristal: «Empezar entreno libre»
    grid: {
      etiqueta: 'Grupos musculares',
      titulo: 'Entrena cada parte de tu cuerpo',
      tiles: ['Pecho', 'Espalda', 'Pierna', 'Glúteo', 'Hombro', 'Bíceps', 'Tríceps', 'Core', 'Cardio', 'Movilidad']
    },
    fases: {
      etiqueta: 'Fases del entreno',
      titulo: 'Cada sesión te lleva al siguiente nivel',
      lado: 'Tus rutinas se arman por fases, según tu objetivo, tu nivel y los días que entrenas.',
      tarjetas: [
        { icono: 'llama', titulo: 'Calentamiento', texto: 'Movilidad y series ligeras para activar el cuerpo y prevenir lesiones.' },
        { icono: 'pesa', titulo: 'Fuerza', texto: 'Ejercicios compuestos con cargas altas y pocas repeticiones.' },
        { icono: 'flecha', titulo: 'Hipertrofia', texto: 'Volumen y control del tempo para ganar masa muscular.' },
        { icono: 'check', titulo: 'Resultado', texto: 'Más fuerza, mejor técnica y un progreso que puedes medir semana a semana.' }
      ]
    },
    stats: {
      etiqueta: 'Progreso',
      titulo: ['Tu constancia', 'se convierte en resultados'],
      pildora: 'Progreso',
      de: 35, a: 82, sufijo: '%',
      descripcion: 'asistencia semanal en los últimos 3 meses',
      delta: '+47%', deltaTexto: 'más días entrenados',
      metricas: [
        { n: 48, texto: 'entrenos completados' },
        { n: 12, texto: 'récords personales (PRs)' },
        { n: 18450, sufijo: ' kg', texto: 'levantados en total' }
      ],
      destacado: {
        tags: ['Tu mejor racha', 'fuerza', 'constancia', 'volumen'],
        etiqueta: 'Racha',
        numero: 6,
        texto: 'semanas seguidas entrenando al menos 3 días por semana.',
        boton: 'Ver más', accion: 'progreso'
      }
    }
  },

  nutricion: {
    palabra: 'NUTRICIÓN',
    nav: [['macros', 'lxGrid'], ['plan', 'lxFases'], ['progreso', 'lxStats']],
    hueco: ['perfilResumen'],   // dentro del recuadro de cristal: años, kg, cm y «Editar mi perfil»
    grid: {
      etiqueta: 'Macros y comidas',
      titulo: 'Todo lo que comes, en un solo lugar',
      tiles: ['Proteína', 'Carbohidratos', 'Grasas', 'Fibra', 'Desayuno', 'Comida', 'Cena', 'Snacks', 'Hidratación', 'Suplementos']
    },
    fases: {
      etiqueta: 'Tu plan',
      titulo: 'Un plan que se adapta a tu objetivo',
      lado: 'Calculado con tu peso, altura, edad, actividad y meta.',
      tarjetas: [
        { icono: 'diana', titulo: 'Objetivo calórico', texto: 'Las calorías exactas para perder grasa, mantenerte o ganar músculo.' },
        { icono: 'macros', titulo: 'Macros', texto: 'Proteína, carbohidratos y grasas repartidos según tu entreno.' },
        { icono: 'calendario', titulo: 'Plan semanal', texto: 'Comidas organizadas por día para que no tengas que pensar.' },
        { icono: 'check', titulo: 'Resultado', texto: 'Energía estable, mejor recuperación y un físico que avanza contigo.' }
      ]
    },
    stats: {
      etiqueta: 'Progreso',
      titulo: ['Comer bien', 'también se entrena'],
      pildora: 'Progreso',
      de: 40, a: 86, sufijo: '%',
      descripcion: 'días dentro de tu objetivo en 2 meses',
      delta: '+46%', deltaTexto: 'más días en objetivo',
      metricas: [
        { n: 312, texto: 'comidas registradas' },
        { n: 52, texto: 'días en objetivo' },
        { n: 148, sufijo: ' g', texto: 'de proteína promedio al día' }
      ],
      destacado: {
        tags: ['Tu meta diaria', 'proteína', 'energía', 'hidratación'],
        etiqueta: 'Calorías',
        numero: 2450,
        texto: 'kcal al día recomendadas para tu objetivo, repartidas en tus comidas.',
        boton: 'Ver más', accion: 'arriba'
      }
    }
  }
};
