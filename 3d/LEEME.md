# Vista 3D de los ejercicios

El código fuente está en `src/`. Se compila a `../ejercicio3d.js`, que la app carga con `import()` solo al abrir un ejercicio que tenga vista 3D. La carga inicial de la app no cambia.

```bash
cd 3d && npm install && npm run build
```

En el contenedor de Claude, si `npm install` dentro del repo está bloqueado, instala `esbuild`, `three` y `postprocessing` en otra carpeta y compila con el mismo comando de esbuild añadiendo `NODE_PATH=<carpeta>/node_modules`.

## Archivos

- `src/main.js`: el motor (`crearMotor`).
  - Un único `WebGLRenderer` y un único lienzo, reutilizados.
  - Estudio, bloom con umbral, viñeta y ACES en una sola pasada.
  - Cámara cinematográfica con 4 vistas (lado, frente, atrás y arriba), selector de enfoque y etiqueta 3D.
  - Calidad adaptativa (primero baja el bloom y luego la resolución) y liberación de memoria.
  - Hornea cada spec en un `AnimationClip` con al menos 40 poses por segundo.
- `src/pesos.js` (v254): cambiar el peso tocando el equipo: qué pieza se toca, acercamiento de cámara y pila con placas numeradas. API en `motor.peso` (`tocar`, `ancla`, `placa`, `paso`, `enfocar`, `soltar`).
- `src/rig.js`: carga el avatar (`assets/3d/avatar.glb`, meshopt) y aplica las poses a cualquier rig de Mixamo.
  - IK analítico de dos huesos para brazos y piernas, con `ejeEstable` para que el codo o la rodilla no giren de golpe cuando el polo se alinea con el hueso.
  - Los dedos se cierran alrededor del mango; el centro del puño sale de la malla real.
  - Pies: `pie.tobillo`, `pie.dir` y `pie.arriba`. Con `pie.punta` (y `pie.puntaArriba`) también se orientan los dedos del pie (`ToeBase`), por ejemplo para apoyar las puntas en las flexiones.
- `src/biblioteca.js`: lo común a todas las specs.
  - `SPECS` (el diccionario de specs) y `definir`, que convierte una spec en lo que usa el motor.
  - Anclas del cuerpo en cada fase (`anclasEn`: hombros, caderas, pecho, `frente(dy)`, `detras(dy)`, cabeza…).
  - Herramientas: `brazoFK`, `brazoHacia`, `brazosP`, `claves`, `caderaRod`, `alturaBloqueo`, `noAtravesarMuslos`, `conPila`, `tumbado`, `sentado`, `dePie`…
  - Muebles procedurales: banco, rack, Smith, poleas, columnas, cajón, esterilla, paralelas.
- `src/familias/*.js`: las specs de cada ejercicio, por grupo: `piernas`, `pecho`, `espalda`, `hombros`, `brazos` y `abdomen`.
- `src/registro.js`: el registro completo (`registro3d`). Cada línea es `[nombre exacto del catálogo, código de equipo, clip, peso de ejemplo, opciones]`. Varios nombres pueden compartir clip.
- `src/equipo.js`: barra, mancuerna, kettlebell, disco suelto, pila de placas y cable. Todo procedural, con los discos en `InstancedMesh`. `mejoresDiscos` y el TOTAL de peso se explican en el `CLAUDE.md` del repo.
- `src/materiales.js`: piel con glow muscular (emisivo, estrías, fresnel y pulso), líneas neón y sombras de contacto.
- `src/cuerpo.js` y `src/ejercicios.js`: el maniquí procedural y los 3 clips del piloto antiguo. Solo se usan cuando el avatar nuevo está apagado (ver más abajo). `cuerpo.js` también exporta `baseQ`, `ik2` y `ejeEstable`, que usa `rig.js`.
- `avatar/`: cómo se genera el avatar (ver `avatar/README.md`).
- `preview/`: herramientas de revisión (ver más abajo).

## Cómo se escribe un ejercicio (spec)

Cada spec es un objeto en `SPECS.<clip>` dentro de `src/familias/<grupo>.js`. `p` va de 0 (estirado) a 1 (contraído).

- `cuerpo(p, M)`: pelvis, `pitch` (inclinación), `curva` de la espalda, `giro`, `cabeza`.
  - El tronco del avatar viene ~2,4° girado: los ejercicios simétricos tumbados o boca abajo usan `giro: -2.4` para que los dos hombros queden a la misma altura.
- `manos(p, A, M)`: agarres (`mano(grip, dedos, palma, polo, cierre)`).
- `piernas(p, A, M)`: pies y polo de las rodillas.
- `tempo`, `equipo`, `barra`, `props` (muebles), `partes` (piezas móviles: cojines, mangos), `cables` / `puntoCable` (poleas), `rom` (rangos esperados) y `vistas`.

Para añadir un ejercicio del catálogo que ya tiene clip basta con una línea en `src/registro.js`. Si es un movimiento nuevo, añade su spec en la familia que toque y después su línea en el registro.

## Activación en la app

En `index.html`, `avatarNuevo()` decide qué se ve:

- con el avatar nuevo (interruptor de administrador o `publico3d`), la app usa `registro3d()` de este módulo para los 174 ejercicios;
- sin él, sigue el piloto antiguo: `REGISTRO_3D` de `index.html` (3 ejercicios) con el maniquí procedural.

Si cambia el 3D, sube `VERSION_3D` en `index.html`: es el parámetro de caché de `ejercicio3d.js` y del avatar.

## Revisión y vistas previas

Necesitan la app servida en `URL` (por defecto `http://localhost:8765`), Playwright con Chromium y, para grabar, ffmpeg.

- `node 3d/preview/revisar.cjs salida.json` (con `SOLO=clip1,clip2` o `GRUPO=pecho`): revisión automática de agarres, rangos articulares, colisiones con equipo y muebles, barra por la cara, cables que atraviesan el cuerpo, discos y saltos de un fotograma. Córrela después de cada cambio en animaciones.
- `node 3d/preview/grabar.cjs <carpeta> 12 1`: graba un MP4 2×2 por ejercicio con las 4 vistas, una repetición con su tempo real y el peso de ejemplo del registro.
- `preview/carga.cjs`: el peso de ejemplo de cada ejercicio convertido en la carga que recibe el motor (igual que `calcularCarga` de `index.html`).
