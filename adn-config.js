/* LODE · Pantalla de bienvenida: ADN de partículas (WebGL2).
   Parámetros principales. Cambia aquí los valores; el motor está en adn-bienvenida.js. */
window.LODE_ADN_CONFIG = {
  // Colores (azul eléctrico → azul profundo, brillos cian y extremo lejano casi blanco)
  colores: {
    sombra: '#070b3a',     // zonas en sombra (azul profundo con un toque violeta, como el resto de la app)
    base: '#1d4dff',       // azul eléctrico de las hebras iluminadas
    brillo: '#8fe6ff',     // brillos especulares (azul claro / cian)
    lejano: '#dbe8ff',     // extremo lejano desenfocado (azul muy claro, casi blanco)
    polvo: '#b7a6ff',      // partículas de polvo flotando
    rojo: '#ff2d3d',       // rojo de la segunda hebra (se combina con el azul en los peldaños)
    sombraRoja: '#3a0612', // zonas en sombra de la parte roja
    suelta: '#ffffff'      // las partículas que mueve el dedo se vuelven blancas
  },

  // Giro de la hélice sobre su propio eje (radianes por segundo; el signo cambia el sentido)
  velocidadGiro: 0.32,
  velocidadGiroReducido: 0.06,   // con «reducir movimiento» activado (y sin dispersión)

  // Cantidad de partículas según la potencia del dispositivo (se reduce sola si bajan los fps)
  particulas: { alto: 96000, medio: 62000, bajo: 36000, minimo: 22000 },
  polvo: 150,                    // motas de polvo flotando
  fpsObjetivo: 55,               // si el promedio cae por debajo, se usan menos partículas

  // Toque
  toque: {
    radio: 100,          // px alrededor del dedo (80–120)
    fuerza: 9000,        // empuje hacia afuera (más fuerte en el centro)
    tiempoRegreso: 1.25, // segundos que tardan en volver a la hélice (resorte con ligera inercia)
    amortiguacion: 0.55, // < 1: rebota un poco al volver; 1: sin rebote
    friccionSuelta: 2.6, // qué tanto frenan mientras flotan sueltas
    maxDedos: 5
  },

  // Forma de la hélice (unidades del mundo 3D)
  helice: {
    radio: 1.0,              // radio de la doble hélice
    paso: 3.4,               // largo de una vuelta completa
    grosorHebra: 0.1,        // radio de cada hebra
    grosorPeldano: 0.085,   // radio de los peldaños (pares de bases)
    peldanosPorVuelta: 10,
    largoCuenta: 0.21,       // tamaño de cada «cuenta» de la textura
    desde: -5, hasta: 10     // tramo de hélice que se genera (negativo = hacia la cámara)
  },

  // Encuadre: la hélice entra por arriba a la izquierda y baja en diagonal hacia abajo a la derecha
  encuadre: {
    centro: [0.35, -0.05, -4.0], // punto enfocado de la hélice (cámara mirando hacia -z)
    eje: [-0.6, 0.6, -0.68],    // dirección hacia el extremo lejano
    campoVision: 58                // grados (vertical)
  },

  // Profundidad de campo simulada con tamaño y opacidad de cada partícula
  enfoque: {
    apertura: 1.3,       // más alto = más desenfoque fuera de la zona nítida
    zonaNitida: 0.03,    // profundidad que se ve nítida alrededor del centro (en 1/distancia)
    tamano: 0.04,        // tamaño de cada partícula en el mundo 3D
    maxPx: 150           // tamaño máximo de una partícula desenfocada (px)
  }
};
