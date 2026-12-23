# Avatares LODE · traspaso (22 dic 2026)

Rama: `claude/avatar4-prueba`. Desde la **v266** estos avatares, su motor (`ejercicio3d-v2.js`) y el gimnasio son los de todos los usuarios; el avatar
anterior se retiró. Lo que sigue se escribió mientras estaban en prueba.
Reglas del proyecto: `CLAUDE.md`. Responder siempre en español; enviar vistas previas (PNG/MP4) a Alejandro.

## Qué pidió Alejandro
- Que los dos avatares queden **igual que sus 2 imágenes de referencia** (hombre y mujer, de pie con la barra, frente 3/4 y
  espalda). Las imágenes no están en el repo (es público): hay que pedirle que las adjunte otra vez.
- Excepción: **la cara completamente lisa** en los dos, sin ojos, nariz ni boca.
- Cuerpo como el de un humano real. Primero terminar el avatar; **después** corregir las animaciones.
- Hombre: short negro holgado, cinturilla elástica fruncida, termina en el tercio alto del muslo, abertura lateral.
- Mujer: top con escote redondo, tirantes finos y espalda deportiva; short ciclista de talle alto; atlética, reloj de arena.
- Cuádriceps rojo-naranja con sus cabezas marcadas (recto, vasto externo, «lágrima» del interno), fibras, orilla dorada
  y resplandor. La tela nunca brilla ni se tiñe, tampoco cuando tapa el músculo trabajado (hip thrust, pecho de la mujer): lo
  confirmó Alejandro el 22 dic 2026. Prioriza el rendimiento en iPhone.

## Hecho (v252: la lista «Falta» anterior, puntos 1 a 6)
1. **Mujer, ropa**: borde del top limpio en la axila, escote de espalda en «U» con tirantes diagonales, cinturas sin mella. La ropa
   es una malla aparte (`av4/ropa_cenida.py`, `av4/ropa.py`); los pesos se suavizan en el borde y en la cintura (`preparar2.py`).
2. **Cuádriceps** (hasta la v260; en la v261 lo sustituye la pintura de cuerpo entero): ilustración anatómica propia (`cuad/cuadriceps.py` → `assets/3d/cuadriceps.webp`, 54 KB) proyectada sobre el
   muslo: cabezas redondeadas, lágrima grande, tendón y rótula claros, sin líneas punteadas, halo naranja en la silueta.
   Los demás músculos llevan ya el mismo acabado y contornos lisos (`suave2.py`: las etiquetas se difunden sobre puntos repartidos
   por igual, `ANCHO=28`; la fascia lumbar es un rombo continuo).
3. **Short del hombre**: malla nueva y suelta (`av4/short_suelto.py`), sin V en la entrepierna, abertura lateral.
   Los pesos van por pernera (por distancia al centro, el bajo se quedaba atrás en forma de mordisco al sentarse) y la piel de
   la cara interna se corta casi en el bajo (`solapeDentro`).
4. **Caras**: cabeza lisa construida como una sola superficie cosida al cuello (`av4/cabeza.py`, `cabeza.json`), con orejas.
5. **Hombro**: el giro del brazo (y del muslo) se reparte con un hueso auxiliar (`3d/src/giro.js`): sin pliegue delante. Axila
   limpia con los brazos arriba (`av4/limpiar.py`).
6. **Espalda, cadera, suelo y luz**: relieve muscular por zonas (`av4/relieve.py` + `relieve.json` de cada avatar), muslos más
   llenos, suelo y luz más claros (`3d/src/main.js`).

### Animaciones tocadas al revisar los 174 con los cuerpos nuevos
- Los huesos auxiliares se llaman `…SinGiro`: cualquier filtro por nombre debe aceptarlos (`apoyo.js`; sin eso las mancuernas
  atravesaban el muslo en búlgara y zancada).
- `biblioteca.js` · `frentePierna`: corte exacto del muslo a cada altura (antes saltaba 5 cm con muslos gruesos: sumo).
- `rig.js`: la cabeza descansa en el banco (`M.cabezaTumbado` se calcula para cada avatar) y `estira` (últimos mm del brazo
  extendido sin tirones: hip thrust).
- Banco declinado: es el banco plano girado con el cuerpo (antes quedaban en el aire la cadera o los hombros).
- Todos los brazos: los últimos 10 mm antes del brazo recto se acercan de forma suave (`brazo()` en `rig.js`).
- `biblioteca.js` · `noAtravesarCadera`: la ventana de altura tiene bordes suaves (el corte seco movía la mano 6 mm de golpe:
  curl con cuerda e inverso en polea).
- Extensión de tríceps con barra: el codo va algo por delante del costado y la barra acaba delante de los muslos por sí sola.
- Curl invertido: el ángulo inicial del antebrazo se calcula para cada cuerpo (barra delante de los muslos). Curl inclinado: las
  mancuernas pasan un poco más por fuera. Elevación lateral en polea: abajo la mano pasa por delante del muslo. Pantorrilla
  sentado: cadera 6 mm más alta.
- Leñador: rehecho. Las dos manos en el mismo maneral y los brazos casi rectos en todo el arco.
- Sentadilla: rodillas al frente de pie. Pullover: pasa más alto sobre la cabeza. Pull through y lumbar en máquina: holguras.

## Hecho en la v260
- **Equipo rediseñado**: barra, discos, mancuernas, kettlebell, bancos, racks, Smith, prensas, máquinas, poleas y cada maneral
  (`3d/src/diseno.js`, `equipo.js`, `agarres.js`). Las piezas que toca el cuerpo conservan sus medidas.
- **Caminata de ~5 s** entre ejercicios dentro de un gimnasio (`3d/src/viaje.js`, `gimnasio.js`): 173 cambios medidos con cada avatar,
  mediana 5,20 s (4,3 a 6,8 s), ningún salto; 200 cadenas de cambios interrumpidos al azar, sin errores.
- **Tobillera de verdad** en patada, abducción y aducción en polea; remo invertido con los brazos rectos abajo; swing con las piernas más
  abiertas; zancada caminando sin que las mancuernas atraviesen los muslos.
- **En la app**: ⚙ → Avatar Hombre/Mujer, interruptor en Perfil → Administrador, vistas previas del catálogo con el avatar elegido.
- Durante el camino no salen las vistas en miniatura ni el aviso «Toca la barra».

### Motor y archivos
- `3d/src` se compila a `ejercicio3d-v2.js`. `ejercicio3d.js` es solo un puente para páginas de la v265 abiertas.
- v266, rendimiento: `tools/cambio.cjs` (qué tarda un cambio de ejercicio con la CPU ×4), `tools/ritmo2.cjs` (cuadro por nivel de calidad), `tools/nivel.cjs`
  (calidad automática con reloj simulado), `tools/niveles.cjs` (el mismo cuadro en cada calidad), `tools/igual.cjs` + `igualcmp.cjs` (compara dos versiones del
  motor hueso por hueso en los 173 clips y sus caminatas) y `tools/saltogiro.cjs` (saltos de un cuadro al siguiente). Leen `__S__/cmp/<versión>/` en el puerto 8771;
  `bc.sh <versión>` compila ahí sin minificar.

### Estado de la revisión (22 dic 2026)
- `revisar.cjs`, 173 animaciones de los 174 ejercicios («dominadas» sirve para dos) con cada avatar: **hombre 173/173**; **mujer 168/173 a la primera** y los 5 fallos
  (bulgara, bulgaraSmith, jalonCerrado, dominadasAsistidas, crunchDisco) corregidos y vueltos a pasar con los dos avatares.
- Con la compilación final se repitieron esos 5 y todos los de mancuerna (cambió el número de la tapa, que ahora sale derecho): 42/42 en los dos avatares.
- La revisión completa se hizo con la compilación anterior a esos retoques; los demás clips no cambiaron.
- Caminata: 173 viajes seguidos por avatar (mediana 5.20 s) y cadenas de cambios interrumpidos al azar, sin errores.
- App (iPhone y computadora, worker simulado): creador, no creador, movimiento reducido, sin conexión y actualización v259 → v260, sin errores.

## Hecho en la v261
Pedido de Alejandro (22 dic 2026): caminata más natural, hombros que no se encojan al levantar los brazos, glúteos en la sentadilla, cuerpo con
menos brillo y más definición, gimnasio siempre de fondo, media vuelta si se cambia de ejercicio en pleno camino y cada músculo iluminado con
sus divisiones anatómicas, como su imagen de los dos cuerpos encendidos (pedírsela otra vez: no está en el repo).
- **Caminata** (`3d/src/marcha.js`): curvas medias de varias capturas de la CMU (cadera, tronco, brazos, pies). La velocidad sale de un cuerpo que
  acelera, frena y gira; los pies pisan a la cadencia natural y buscan un hueco libre (`mira`, `vuelo1`) para no pasar por encima de las máquinas.
  `estado(t)` y `op.sigue`: otra caminata sigue desde ese instante. La pierna que baja de una plataforma elige entre mezclar articulaciones o la
  posición del pie, lo que dé el camino más corto (`linea` en `viaje.js`).
- **Ritmo del hombro** (`biblioteca.js`): `spec.alza(q)` = metros que sube el hombro; `prepara()` da dos pasadas porque el cuerpo depende de ella.
- **Formas correctivas** (`corr/`): se simula la piel del hombro, codo y cadera en unas posturas clave y se guarda la diferencia con el esqueleto.
  `tools/expo.cjs <avatar> corr/<h|m>.json` → `hombro_sim.py` y `cadera_sim.py` (`ronda.sh`, `rondac.sh`, `todo_m.sh`) → `hornear.py`,
  `hornear_c.py`, `codo.py`, `luz.py`, `relieve.py` → `empacar.py <h|m> <salida>.corr.bin`. **Depende del orden de los vértices del GLB.**
- **Pintura muscular** (`mus/`): `cabezas.py` describe cada cabeza muscular con un trazo desde el origen hasta la inserción; `partir.py` reparte la
  superficie por crecimiento geodésico frenado en los surcos esculpidos; `pintar.py` dibuja fibras, tendones y separaciones; `alglb.py` lo mete en el
  GLB de `base/` (los de la v260) sin tocar la geometría. Necesita `tools/uv.cjs <avatar> mus/uv_<h|m>.json` y `corr/<h|m>_luz.npz`. Comprobar con
  `verpint.py` (sin motor) y `TODO=1 NEUTRO= bash defs.sh <nombre> Ltodo` (con motor).
- **Vistas**: `defs.sh <nombre> <lista de listas/>` hace una hoja con los dos avatares (`NEUTRO=` = con la iluminación del ejercicio, `TODO=1` = todo el
  cuerpo encendido; quinto campo de la lista = músculos sueltos). `tools/altos.cjs`: pasos que se levantan demasiado; `tools/mapa.cjs "a>b"`: planta del
  camino; `tools/pie1.cjs "a>b" hueso t0 t1`: trayectoria de un hueso.
- **Salir y llegar** (`viaje.js`, `main.js`): el final de la repetición dura según lo que se mueva el cuerpo (`brio`; `salidas` en una spec = puntos
  del recorrido desde los que se puede ir, como en los burpees); las rodillas giran poco a poco al dar el primer paso (`apuntar`); una pierna que baja
  de un banco no arrastra la punta.
- **Cuerpo que no se trabaja** (corrección de Alejandro, 22 dic 2026): el gris le gusta, pero las divisiones dibujadas en gris le parecían venas o
  grietas. Ahora la pintura anatómica solo sale en el músculo encendido y el resto se lee por volumen: `corr/relieve.py <h|m>` guarda en el 4.º canal de
  `luz` cuánto sobresale cada punto respecto de la redondez de su zona (después, `empacar.py`), y el sombreador oscurece un poco los costados.
- `corr/lunares.py <h|m> [vértices]`: puntos oscuros sueltos de la sombra propia (había uno bajo cada codo del hombre).
- **Medidas finales** (`todo_final.sh`): 174 de 174 ejercicios sin fallos con los dos avatares; 346 caminatas y 100 cadenas de cambios a mitad de
  camino sin errores ni saltos (nada pasa de 8 m/s; duran 5,4 s de media, 8 s como máximo); app a tamaño iPhone y actualización v260 → v261, también sin
  conexión, sin `pageerror`. Pintar un cuadro cuesta lo mismo que en la v260 (`tools/ritmo.cjs`).
- `revisar.cjs` ya no pinta mientras mide (5 veces más rápido; `PINTAR=1` = como antes). `fullR.sh`: la revisión entera con una copia congelada.

## Hecho en la v262
Pedido de Alejandro (22 dic 2026): gimnasio con más variedad de máquinas (al girar se repetían poleas o press de banca), fuera la barra roja de
«peso no posible» y que cualquier peso se pueda poner y se vea exacto (53 lb = 5 placas de 10 y una de 3; igual en barras y mancuernas).
- **Sala**: `sala.cjs` y `ronda.sh <nombre> "ángulos" z…` = la sala alrededor del avatar desde cada ángulo; `cat.sh` + `catalogo.cjs` = lámina con cada
  máquina; `tri.sh` = triángulos, máquinas que se pisan, paredes y pasillo.
- **Pesos**: `Pila.poner(sel, extra, paso)`, `yPlaca(i)`, `yExtra()`, `tenir(on)` en `equipo.js`; marcas en `pesos.js`. `tools/calc.mjs [salto]` prueba `calcularCarga` con cientos de pesos.
- `gira.sh <nombre> <clip> <z>`: vídeo dando la vuelta entera al avatar. `tools/arranca.cjs <url>`: ms en crear la escena.
- **Medidas**: 174 de 174 ejercicios sin fallos con los dos avatares, 346 caminatas y 100 cadenas de cambios a mitad de camino sin errores, calculadora
  sin fallos (kg y lb, con decimales), actualización v261 → v262 y uso sin conexión correctos. Pintar un cuadro cuesta lo mismo que en la v261.

## Falta
1. Que Alejandro lo pruebe en su iPhone y diga qué cambiar; después, abrirlo a todos.
2. Medir el rendimiento en un iPhone real (⚙ → Medidor de rendimiento).
3. Detalles menores: dientes muy finos en el borde del top a corta distancia; el hombre tumbado queda con la nuca a ~4 cm del
   banco (cuello adelantado del modelo).

4. Picos de velocidad sueltos en cambios de ejercicio poco comunes (iguales en la v261 publicada): p. ej. la mano derecha de la mujer, 14,5 m/s un
   instante en `planchaLateral>extensionLumbarMaquina` (t = 0,70). Las 346 caminatas seguidas no pasan de 8 m/s. Se ven con `tools/interr.cjs 2 25 avatar_mujer`.

## Cómo seguir
```bash
bash 3d/avatar/v251/montar.sh /ruta/de/trabajo     # instala Blender (pip) y herramientas; define S = esa ruta
(cd $S/srv && nohup python3 -m http.server 8766 >/dev/null 2>&1 &)
bash $S/b.sh              # compila 3d/src → $S/srv/ejercicio3d.js (copiarlo a ejercicio3d-v2.js antes del commit)
export DEST=$S/glb          # carpeta de salida (copiar a assets/3d antes del commit)
bash $S/hombre_cara.sh    # rehace avatar_prueba.glb (~15 s)
bash $S/mujer_cara.sh     # rehace avatar_mujer.glb (la primera vez crea mujw/cabeza_base.npz, que también usa el hombre)
bash $S/solo_ropa.sh av4 avatar_prueba   # solo pesos y ropa
bash $S/zoomq.sh          # primer plano de los muslos → $S/tmp/g.png
bash $S/comparar.sh tag   # referencia arriba, avatar abajo → $S/ref/cmp_*_tag.png (necesita $S/ref/ref_h.jpg y ref_m.jpg)
bash $S/full2.sh "avatar_prueba:x avatar_mujer:x" 3   # revisión completa, 25-45 min, en segundo plano
```
- `re.sh <avatar> <clip,clip…> <n>`: revisión solo de esos clips. `multi.sh <nombre> <avatar> "clip:fase:hueso:az,el,dist …"`: fotos sueltas en una hoja.
- `tools/viaje.cjs <carpeta> "a>b c>d"`: la caminata (`MODO=hoja|video|medir`). `mv.sh <avatar> 4` mide los 173 cambios y `res.py` los resume.
  `tools/interr.cjs <semilla> <n> [avatar]`: cambios al azar en plena caminata. `tools/int1.cjs`: lo mismo cuadro a cuadro.
- `URL=http://localhost:PUERTO/index.html tools/app.cjs <nombre> "reanudar foto:1 sig espera:2 foto:2 …"`: la app a tamaño iPhone con el servidor
  simulado (`CREADOR=0` = usuario normal, `SEXO=m`, `REDUCIDO=1`). Hay que servir la raíz del repo. `tools/perf.cjs`: llamadas de dibujo y triángulos.
- `ver.sh`, `rejilla.sh`, `caras.sh`, `espalda.sh`, `cmpv.sh`: vistas rápidas (uso en la primera línea de cada uno).
- `tools/salto.cjs <clip>`: curva de la mano y el codo cuadro a cuadro, para localizar tirones.
- `tools/difspec.cjs` (A y B = dos compilaciones servidas): lista los clips cuyos agarres cambian entre ellas, para repetir la revisión
  solo con esos (`SOLO=…`). `tools/agarre.cjs` y `tools/hombros.cjs`: agarre y hombros por fase de un clip.
- `tools/foto.cjs` admite `OCULTA=<regex>` para esconder mallas; `tools/salto.cjs`, `LADO=Left|Right`.
- Ropa: `av4/ropa.json` (hombre) y `mujw/ropa.json` (mujer). Construcción en `av4/ropa.py`.
- No recompilar ni rehacer los GLB mientras corre la revisión.
- `dbgq.sh` pinta las cabezas del cuádriceps por colores si se pone `#define DBGQ true` en `materiales.js`.
- Si cambia el mapa de músculos, volver a correr `suave2.py` en `av4` y `mujw`. `musculos_entrada.npz` sustituye a
  `seg.blend`: etiquetas de la escultura y malla con UV.

Modelos (CC BY 4.0, dar crédito): hombre de varvarwork y mujer de ren752 (Sketchfab).
