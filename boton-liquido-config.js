/* ==========================================================================
   LODE · Configuración de los botones de humo líquido (botones principales de Inicio)
   Cambia estos valores y recarga la app. Si ya la tienes instalada, sube
   también la versión de la caché en sw.js (const APP = 'lode-app-vNN').
   ========================================================================== */
window.LODE_BOTON_CONFIG = {
  /* --- Colores (R, G, B de 0 a 255) --- */
  colorHumo: [236, 234, 255],       // humo/líquido: blanco con un toque lavanda
  colorParticulas: [255, 255, 255], // polvo de luz
  colorBorde: [232, 230, 255],      // borde blanco-plateado
  colorGlow: [196, 186, 255],       // halo del borde y del texto (lavanda suave)
  colorVidrio: [8, 8, 12],          // vidrio oscuro del fondo del botón
  opacidadVidrio: 0.62,             // 0 = transparente · 1 = negro opaco (deja ver un poco el fondo de la app)

  /* --- Animación --- */
  velocidad: 0.32,                  // velocidad del humo (0.15 = muy lento · 0.6 = rápido)
  ladoHumo: 0.78,                   // dónde se concentra el humo: 0 = izquierda · 0.5 = centro · 1 = derecha
  escalaHumo: 1.8,                  // tamaño de los remolinos (más alto = remolinos más pequeños)
  agitacionToque: 1,                // cuánto se agita el humo al presionar (0 = nada)
  fps: 60,                          // fotogramas por segundo (30 ahorra batería)
  dprMax: 2,                        // límite de nitidez en pantallas retina

  /* --- Botón principal ("Empezar entrenamiento de hoy") --- */
  principal: {
    glow: 1,                        // intensidad del brillo del borde y del texto (0 a 2)
    humo: 1,                        // cantidad de humo visible (0 a 1.5)
    particulas: 34,                 // cuántas partículas de luz flotan dentro
    alto: 58                        // alto en px
  },

  /* --- Botón secundario ("Ver rutinas") --- */
  secundario: {
    glow: 0.55,
    humo: 0.55,
    particulas: 14,
    alto: 50
  }
};
