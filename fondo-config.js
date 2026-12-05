/* ==========================================================================
   LODE · Configuración del fondo animado (cilindro de cuerdas de luz)
   Cambia estos valores y recarga la app. Si ya la tienes instalada, sube
   también la versión de la caché en sw.js (const APP = 'lode-app-vNN').
   ========================================================================== */
window.LODE_FONDO_CONFIG = {
  activo: true,                 // false = sin fondo animado (queda el color de fondo)
  ocultarEn: 'en-inicio',       // no se muestra en la pestaña Inicio (clase del body); null = en todas
  anillos: false,               // false = sin los óvalos de arriba y abajo: las cuerdas van de extremo a extremo
  difuminadoPuntas: 160,        // px en que las puntas de las cuerdas se desvanecen arriba y abajo

  /* --- Colores --- */
  colorFondo: '#03040b',        // casi negro con tono azul marino (color de fondo de toda la app)
  colorCuerpo: [92, 104, 214],  // azul-violeta del cuerpo translúcido (R, G, B)
  colorCuerdas: [178, 186, 255],// color de las cuerdas de luz (R, G, B)
  colorAnillo: [236, 230, 255], // borde brillante de los anillos (blanco-lavanda)
  colorGlow: [138, 120, 255],   // halo de los anillos y de los bordes (R, G, B)
  colorDestello: [255, 242, 228], // núcleo cálido del anillo inferior
  colorToque: [255, 46, 36],    // rojo LODE con que se encienden las cuerdas al tocarlas y mientras vibra la onda
  colorToqueNucleo: [255, 112, 84], // centro de la luz roja cuando la onda es más fuerte (coral, nunca blanco)

  /* --- Forma --- */
  ancho: 0.72,                  // ancho del cilindro (fracción del ancho de pantalla)
  anchoMax: 520,                // ancho máximo en px (tablets / escritorio)
  perspectiva: 0.13,            // alto de la elipse de los anillos respecto al radio
  margenArriba: 26,             // px desde el inicio de la página hasta el anillo superior
  anclaInferior: '.wrap > footer', // el anillo inferior se coloca respecto al final de este elemento (null = final de la página)
  anclaFraccion: 1,             // 1 = borde de abajo del elemento, 0 = borde de arriba
  margenAbajo: -70,             // px: positivo = anillo más arriba del ancla, negativo = más abajo (aquí, 70 px bajo el último apartado)

  /* --- Cuerdas --- */
  numCuerdas: 200,              // cuántas cuerdas de luz forman el cilindro
  grosorCuerda: 0.8,            // grosor en px
  brilloCuerdas: 0.16,          // opacidad base de cada cuerda
  parpadeo: 0.35,               // cuánto parpadea el brillo (0 = nada, 1 = mucho)
  brilloCuerpo: 0.2,            // opacidad del relleno translúcido del cilindro

  /* --- Glow --- */
  glow: 1,                      // intensidad general del halo (0 = sin glow, 2 = muy intenso)
  glowAnilloInferior: 1.25,     // intensidad extra del anillo inferior y sus rayos
  numRayos: 260,                // rayos finos del destello inferior

  /* --- Movimiento --- */
  ondaReposo: 0.7,              // amplitud (px) de la vibración leve en reposo
  velocidadReposo: 0.55,        // velocidad de esa vibración
  parallax: 0.06,               // parallax sutil de las cuerdas frente al contenido (0 = sin parallax)

  /* --- Toques (física de cuerda) --- */
  fuerzaOnda: 1,                // fuerza de la onda al tocar (0 = no reaccionan)
  radioToque: 70,               // px alrededor del dedo que reciben el empujón
  velocidadOnda: 0.22,          // qué tan rápido se propaga la onda (máx. ~0.24)
  amortiguacion: 0.955,         // 0.94 = se calma rápido · 0.98 = tarda más (≈1,5 s con 0.955)

  /* --- Rendimiento --- */
  dprMax: 2,                    // límite de devicePixelRatio (nitidez vs. rendimiento)
  fps: 60,                      // fotogramas por segundo objetivo (30 ahorra batería)
  fpsAdaptativo: true           // si el teléfono no sostiene 60 fps, baja solo a 30 para no trabar la app
};
