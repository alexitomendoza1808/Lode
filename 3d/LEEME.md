# Vista 3D de los ejercicios

El código fuente está en `src/`. Se compila a `../ejercicio3d-v2.js`, que la app carga con `import()` solo al abrir un ejercicio que tenga vista 3D (la carga inicial no cambia) y solo para el creador (`nuevo3d()` en `index.html`). El resto de usuarios usa `../ejercicio3d.js`, el motor de la v254 con los pesos exactos de la v262: el motor nuevo solo enciende los músculos de los avatares nuevos.

```bash
cd 3d && npm install && npm run build
```

En el contenedor de Claude, si `npm install` dentro del repo está bloqueado, instala `esbuild`, `three` y `postprocessing` en otra carpeta y compila con el mismo comando de esbuild añadiendo `NODE_PATH=<carpeta>/node_modules`.

### Recompilar el motor de todos (`../ejercicio3d.js`)

Sale de las fuentes del commit `cf1a073` más `v254/pesos.patch`, con las mismas versiones (three 0.187.0, postprocessing 6.39.6, esbuild 0.25.12); el resultado es idéntico byte a byte:

```bash
mkdir /tmp/m254 && git archive cf1a073 3d | tar x -C /tmp/m254 && cd /tmp/m254 && patch -p0 < <repo>/3d/v254/pesos.patch
cd 3d && npx esbuild src/main.js --bundle --format=esm --minify --target=es2020 --legal-comments=none --outfile=<repo>/ejercicio3d.js
```

## Archivos

- `src/main.js`: el motor (`crearMotor`).
  - Un único `WebGLRenderer` y un único lienzo, reutilizados.
  - Estudio, bloom con umbral, viñeta y ACES en una sola pasada.
  - Cámara cinematográfica con 4 vistas (lado, frente, atrás y arriba), selector de enfoque y etiqueta 3D.
  - Calidad adaptativa (primero baja el bloom y luego la resolución) y liberación de memoria.
  - Hornea cada spec en un `AnimationClip` con al menos 40 poses por segundo.
- `src/pesos.js` (v254): cambiar el peso tocando el equipo: qué pieza se toca, acercamiento de cámara y pila con placas numeradas (la placa a medida, clara, lleva el total y lo que añade). API en `motor.peso` (`tocar`, `ancla`, `placa`, `paso`, `enfocar`, `soltar`).
- `src/viaje.js` (v260, v261): la caminata entre ejercicios. Planea la ruta (salir del equipo, girar, andar, llegar y acomodarse) y la entrada a cada postura. Si se pide otro ejercicio a mitad de camino, el plan nuevo sigue desde donde va el avatar (`op.sigue`): se da la vuelta sin parar. `main.js` lo mueve con `empezarViaje`, `pasoViaje` y `terminarViaje`; se activa con `crearMotor(…, { viaje: true })`.
- `src/marcha.js` (v261): el paso. Curvas de marcha sacadas de captura de movimiento real (CMU), pisadas a cadencia natural con los pies clavados en el suelo, aceleración, giro del tronco y braceo; elige dónde pisar para no pasar el pie por encima de máquinas y discos.
- `src/gimnasio.js` (v260–v262): el gimnasio. `MAQUINAS` = más de 30 equipos distintos hechos con cajas y tubos de una sola malla; `REPARTO` = cuál va en cada sitio de las cuatro paredes (el pasillo central queda libre para caminar). Desde la v261 es el entorno de siempre: se ve en los ejercicios y en la caminata.
- `src/correctivos.js` (v261): formas correctivas de hombros, codos, cadera y glúteos según la postura (`assets/3d/avatar_*.corr.bin`), más la sombra propia por vértice (`luz`). **El archivo depende del orden de los vértices del GLB**: si se rehace la malla, hay que volver a hornearlo. Si no llega, el avatar se ve sin ellas.
- `src/diseno.js` (v260): materiales y piezas comunes del equipo rediseñado. `src/agarres.js`: barras y manerales de polea, cuerda, asas y tobillera (`suelta: true` = pieza que el avatar deja al irse; `anilla()` = de dónde sale el cable).
- `src/giro.js`: hueso auxiliar que reparte el giro del brazo y del muslo. `src/apoyo.js`: la barra no atraviesa el cuerpo (mide la piel ya posada). `src/dqs.js`: piel con cuaterniones duales. `src/manos.js`: forma de la mano en cada agarre.
- `src/rig.js`: carga el avatar (`assets/3d/avatar_prueba.glb` o `avatar_mujer.glb`, meshopt) y aplica las poses a cualquier rig de Mixamo.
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
- `src/materiales.js`: piel, líneas neón y sombras de contacto. Desde la v261 los avatares nuevos llevan una pintura anatómica propia dentro del GLB (hueco emisivo) y la máscara de músculos en el alfa del mapa normal (`(id+1)·10`): `encendido()` enciende las cabezas de cada músculo trabajado y el resto del cuerpo queda liso, con sombra según la forma (`luz`: oclusión, surcos y relieve por vértice), sin dibujar divisiones.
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

Si cambia el motor nuevo, sube su sufijo (`m261`) en `cargarModulo3d()`; si cambian los GLB nuevos o sus `.corr.bin`, `VERSION_AVATARES`. `VERSION_3D` es la caché del motor y el avatar de siempre.

## Revisión y vistas previas

Necesitan la app servida en `URL` (por defecto `http://localhost:8765`), Playwright con Chromium y, para grabar, ffmpeg.

- `node 3d/preview/revisar.cjs salida.json` (con `SOLO=clip1,clip2` o `GRUPO=pecho`): revisión automática de agarres, rangos articulares, colisiones con equipo y muebles, barra por la cara, cables que atraviesan el cuerpo, discos y saltos de un fotograma. Córrela después de cada cambio en animaciones.
- `node 3d/preview/grabar.cjs <carpeta> 12 1`: graba un MP4 2×2 por ejercicio con las 4 vistas, una repetición con su tempo real y el peso de ejemplo del registro.
- `preview/carga.cjs`: el peso de ejemplo de cada ejercicio convertido en la carga que recibe el motor (igual que `calcularCarga` de `index.html`).
- Variables de `revisar.cjs`: `AVATAR=../../assets/3d/avatar_mujer.glb` elige el avatar y `PARTE=0/2` reparte los 174 clips entre varios procesos. Hay que pasarla con los dos avatares.
- Piezas para la revisión: `userData.adorno` = la revisión la ignora; `userData.oculto` + `layers.set(1)` = pieza invisible que solo existe para la revisión.
- Caminata, app y rendimiento: `viaje.cjs`, `interr.cjs`, `app.cjs` y `perf.cjs` en `avatar/v251/tools/` (uso en `avatar/v251/TRASPASO.md`).
