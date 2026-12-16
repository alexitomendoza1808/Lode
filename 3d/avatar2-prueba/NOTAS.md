# Prueba: avatar masculino libre con músculos anatómicos

**Estado:** prueba local. No está publicada, no cambia lo que ven los usuarios y no toca `main` ni `gh-pages`.
El avatar publicado sigue siendo `assets/3d/avatar.glb`.

## Qué es
Un avatar masculino hecho solo con material libre, que entra en el mismo flujo de `3d/avatar/` (rig de Mixamo,
atributos `_MUSCULO`, `_FIBRA`, `_SHORT`, formas de agarre y mapa normal):

| Parte | Origen | Licencia |
|---|---|---|
| Cuerpo, malla y rig `mixamorig:` (52 huesos) | MakeHuman por MPFB2 | CC0 |
| Contorno de las 21 zonas, dirección de las fibras y relieve | Z-Anatomy (MuscularSystem100.fbx, SkeletalSystem100.fbx) | **CC BY-SA 4.0** |
| Scripts | este repo | los del repo |

Resultado: `avatar.glb` (≈325 KB, 26 756 triángulos, mapa normal WebP de 1024). El actual pesa 478 KB.

## Cómo se hace (`rehacer2.sh`)
1. `humano.py`: humano masculino de MakeHuman (músculo al máximo, más espalda, pecho, brazos y piernas), rig de
   Mixamo, brazos a T-pose aplicada como reposo y cara alisada (Taubin).
2. `za_importar.py` + `mapear.py`: los ~270 músculos de Z-Anatomy (sin fascias, bursas, vainas ni músculos profundos)
   se clasifican en los 21 ids de la app y se llevan al cuerpo de MakeHuman: brazos, antebrazos, muslos y piernas por
   tramo de hueso (hombro, codo, muñeca, cadera, rodilla, tobillo del esqueleto de Z-Anatomy contra los huesos del
   rig); el torso por bandas de altura (ancho y profundidad). Cada músculo guarda su eje principal como dirección de fibra.
3. `asignar.py` (`etiquetas.py`): cada vértice toma el músculo más cercano. Reglas extra: el recto abdominal gana a
   la aponeurosis del oblicuo, el vasto lateral a la cintilla iliotibial, los romboides salen bajo el trapecio medio,
   el pectoral baja hasta la línea del pezón y se reparte en superior, medio e inferior por altura; abdomen inferior
   = el tercio del recto bajo el ombligo.
4. `hornear.py`: copia subdividida (214 000 vértices) que se abomba en el centro de cada músculo y se hunde en los
   bordes (surcos, línea alba y tres intersecciones del recto). Se hornea en Cycles a un mapa normal de 2048.
5. `preparar2.py`: copia de `3d/avatar/preparar.py` que respeta `_MUSCULO`/`_FIBRA` si ya vienen en la malla; añade
   `_SHORT`, las formas `agarre_L/R` y el centro del puño (salió con cierre 0,65 y 1,6 cm libres alrededor del mango).
6. `materiales.js`: `materialPielAvatar` acepta `piel.fibraRoja` (define `FIBRA_ROJA`): estrías rojas más finas
   sobre rojo oscuro, sin halo rosado. No está conectado: la app sigue leyendo `3d/avatar/avatar.config.json`.

## Qué se probó
- Compila con esbuild (a un archivo aparte; `ejercicio3d.js` no se tocó).
- **No se probó dentro de la app**: este entorno no tiene navegador (la descarga de Chromium está bloqueada), así que
  `revisar.cjs` y `grabar.cjs` no se corrieron. El video para Alejandro se hizo en Blender (`comparar_blender.py`)
  con poses clave simplificadas de remo en polea, press de banca y face pull, no con las specs, el IK ni el equipo de la app.

## Qué cambiaría antes de una versión real
1. Correr `revisar.cjs` y `grabar.cjs` con este avatar en una sesión con navegador: agarres, rangos, pies en el suelo
   (MakeHuman tiene la postura más abierta de piernas) y colisiones con bancos y poleas.
2. Licencia: las zonas y el relieve derivan de Z-Anatomy (CC BY-SA 4.0). Se puede usar en una app comercial, pero el
   modelo (no el código de la app) tendría que compartirse con la misma licencia y con crédito. Si eso no conviene,
   hay que pintar las zonas y esculpir el relieve sin Z-Anatomy.
3. Cabeza: se alisó la cara pero se notan ojos, nariz y orejas; para el look maniquí habría que cambiar la cabeza.
4. Zonas sin brillo: infraespinoso y redondo menor (espalda alta), serrato, sartorio, tibial anterior y lumbares.
   Hay que decidir si se suman a alguna de las 21 zonas.
5. El dorsal de Z-Anatomy incluye su lámina lumbar y se enciende casi toda la espalda baja; recortarlo.
6. El relieve es procedural (abombado y surcos), no esculpido; subir el mapa a 2048 en pecho y espalda si se ve blando
   en iPhone, y medir el rendimiento con `lode.fps3d`.
7. El giro del antebrazo (palmas abajo en T-pose contra palmas al frente en Z-Anatomy) no se corrige: solo afecta a
   los surcos del antebrazo, porque todo es «antebrazo» en la app.

## Opción 1: músculos como piezas aparte (prueba del 16 dic, solo remo)
Alejandro no quedó convencido con los músculos pintados sobre la piel y eligió probar piezas aparte, como su imagen
de referencia (maniquí gris liso y músculos rojos con fibras finas encima).
- `piezas.py`: cada músculo trabajado de Z-Anatomy (dorsal, redondos, infraespinoso, las 3 partes del trapecio y del
  deltoides, 3 cabezas del tríceps) se vuelve una pieza: su huella sobre el cuerpo subdividido, abombada hasta
  1,7 cm y con surco en los bordes. Lleva los pesos del cuerpo (mismo rig). Bordes suavizados por difusión, huecos de la
  espalda rellenados con la pieza vecina y un anillo exterior que se funde con el gris. Atributos: `_FC` (estrías:
  ángulo alrededor de la inserción de cada músculo, así las fibras convergen como en la anatomía), `_TEND`
  (tendones blancos: rombo del trapecio, aponeurosis lumbar, tendón del tríceps), `_VALLE`, `_FUNDE`.
- `render_piezas.py`: render en Cycles del remo inclinado con polea en vista trasera 3/4 (poses simplificadas).
- Peso para la app: solo estas 20 piezas de espalda y brazos, a la calidad del render, son 32 000 triángulos y
  463 KB (meshopt). Todo el cuerpo rondaría 1 MB y 80 000 triángulos; una versión ligera (subdivisión 1) unos
  300 KB y 20 000 triángulos, con piezas menos redondas. Las fibras son del shader: sin textura extra.
- Qué falta para parecerse a la referencia: volumen real de cada músculo (aquí es un abombado genérico), fibras con
  haces y brillos, pose con los codos atrás, y probarlo en la app (no hay navegador en este entorno).
