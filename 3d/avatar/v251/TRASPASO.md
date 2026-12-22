# Avatares LODE · traspaso (22 dic 2026)

Rama: `claude/avatar4-prueba`. **Nada de esto está publicado** en `gh-pages` ni en la app.
Reglas del proyecto: `CLAUDE.md`. Responder siempre en español; enviar vistas previas (PNG/MP4) a Alejandro.

## Qué pidió Alejandro
- Que los dos avatares queden **igual que sus 2 imágenes de referencia** (hombre y mujer, de pie con la barra, frente 3/4 y
  espalda). Las imágenes no están en el repo (es público): hay que pedirle que las adjunte otra vez.
- Excepción: **la cara completamente lisa** en los dos, sin ojos, nariz ni boca.
- Cuerpo como el de un humano real. Primero terminar el avatar; **después** corregir las animaciones.
- Hombre: short negro holgado, cinturilla elástica fruncida, termina en el tercio alto del muslo, abertura lateral.
- Mujer: top con escote redondo, tirantes finos y espalda deportiva; short ciclista de talle alto; atlética, reloj de arena.
- Cuádriceps rojo-naranja con sus cabezas marcadas (recto, vasto externo, «lágrima» del interno), fibras, orilla dorada
  y resplandor. La tela nunca brilla. Prioriza el rendimiento en iPhone.

## Hecho (v252: la lista «Falta» anterior, puntos 1 a 6)
1. **Mujer, ropa**: borde del top limpio en la axila, escote de espalda en «U» con tirantes diagonales, cinturas sin mella. La ropa
   es una malla aparte (`av4/ropa_cenida.py`, `av4/ropa.py`); los pesos se suavizan en el borde y en la cintura (`preparar2.py`).
2. **Cuádriceps**: ilustración anatómica propia (`cuad/cuadriceps.py` → `assets/3d/cuadriceps.webp`, 54 KB) proyectada sobre el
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

### Estado de la revisión (22 dic 2026)
- `avatar_prueba` y `avatar_mujer`: todos los clips en ✓ (revisión completa y, después, los cambiados otra vez con la compilación final).
- `avatar.glb` (el que usa hoy la app): solo falla `tricepsNucaPolea` (la cuerda roza la cabeza), que ya fallaba antes de esta rama.

### Antes de publicar
- **El `ejercicio3d.js` de esta rama solo enciende los músculos de los avatares nuevos**: con `avatar.glb` salen sin iluminar. Hay que
  publicar a la vez los avatares nuevos y el cambio en `index.html` (que hoy carga `avatar.glb` en el entreno y en las vistas previas).
- `gh-pages` avanzó hasta v254 (cambios en `3d/src/main.js` y `3d/src/pesos.js`): al unir, el único conflicto es `ejercicio3d.js`, que se
  resuelve recompilando. Después hay que repetir la revisión.

## Falta
1. Animaciones: repaso visual de los 174 con estos cuerpos (la revisión automática no ve la naturalidad).
2. Texto y márgenes del HUD, como en las referencias.
3. Medir el rendimiento en un iPhone real.
4. Detalles menores: dientes muy finos en el borde del top a corta distancia; el hombre tumbado queda con la nuca a ~4 cm del
   banco (cuello adelantado del modelo).
5. Decisión de Alejandro: la tela nunca se tiñe (como en las referencias), así que en los ejercicios de glúteo (hip thrust, patadas,
   abducción) y en el pecho de la mujer el músculo trabajado queda tapado por la ropa.

## Cómo seguir
```bash
bash 3d/avatar/v251/montar.sh /ruta/de/trabajo     # instala Blender (pip) y herramientas; define S = esa ruta
(cd $S/srv && nohup python3 -m http.server 8766 >/dev/null 2>&1 &)
bash $S/b.sh              # compila 3d/src → $S/srv/ejercicio3d.js (copiarlo a ejercicio3d.js antes del commit)
export DEST=$S/glb          # carpeta de salida (copiar a assets/3d antes del commit)
bash $S/hombre_cara.sh    # rehace avatar_prueba.glb (~15 s)
bash $S/mujer_cara.sh     # rehace avatar_mujer.glb (la primera vez crea mujw/cabeza_base.npz, que también usa el hombre)
bash $S/solo_ropa.sh av4 avatar_prueba   # solo pesos y ropa
bash $S/zoomq.sh          # primer plano de los muslos → $S/tmp/g.png
bash $S/comparar.sh tag   # referencia arriba, avatar abajo → $S/ref/cmp_*_tag.png (necesita $S/ref/ref_h.jpg y ref_m.jpg)
bash $S/full2.sh "avatar_prueba:x avatar_mujer:x" 3   # revisión completa, 25-45 min, en segundo plano
```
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
