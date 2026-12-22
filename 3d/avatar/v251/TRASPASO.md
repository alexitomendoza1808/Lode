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

## Hecho
- Cuádriceps en todo el frente del muslo (`suave2.py` pasa la parte interna de aductores a cuádriceps), cabezas con relieve
  y surcos (`3d/src/materiales.js`: `uMuslo`, `uMuslo2`, `erf/evl/evm/evs`), orilla que activa el bloom.
- Short del hombre: más corto, abertura lateral, cinturilla fruncida (`tela.json` → define `FRUNCIDO`).
- Mujer: escote redondo, tirantes continuos, muslos más finos (`ADELG_X=0.12`; con `ADELG_Y` > 0 fallaban
  hipThrustMaquina, curlInvertido y tricepsPolea).
- Revisión completa de esta versión: 174/174 en los dos avatares.

## Falta (comparado con las referencias)
1. **Mujer, top: el borde de la axila sale roto** (delante y detrás) y hay una mella en la cintura del short. Apareció al
   quitar el alisado Taubin en `ropa.py`; antes de ese cambio, con Taubin en todo el borde (`suaveBorde: 14`), salía limpio.
   En el hombre fue al revés: Taubin dentaba la cintura, por eso ahora solo se usa en el bajo (`bordeTaubin`).
2. Cuádriceps: las cabezas se leen como tiras verticales; en la referencia son formas redondeadas, con la «lágrima» grande
   sobre la rodilla y la rótula clara. Hay líneas finas punteadas en los surcos y el borde de la rodilla (mujer) es irregular.
   Color algo más naranja y con menos resplandor que la referencia.
3. Short del hombre: queda la V en la entrepierna y el hueco entre las piernas; cae menos suelto que en la referencia.
4. Caras: escalón bajo la barbilla (hombre) y borde visible de la máscara (mujer). El método `cilindro` de `liso.py` no
   llegó a quedar limpio; el que se usa en la mujer es `mascara`.
5. Hombro del hombre: pliegue delante al llevar los brazos a la barra. En reposo está bien: es de la deformación
   (pesos/DQS), se ve en la misma pose de la referencia.
6. Espalda del hombre con menos definición, mujer con cadera algo ancha, suelo y luz más oscuros que en la referencia.
7. Después: animaciones, y texto y márgenes del HUD.

## Cómo seguir
```bash
bash 3d/avatar/v251/montar.sh /ruta/de/trabajo     # instala Blender (pip) y herramientas; define S = esa ruta
(cd $S/srv && nohup python3 -m http.server 8766 >/dev/null 2>&1 &)
bash $S/b.sh              # compila 3d/src → $S/srv/ejercicio3d.js (copiarlo a ejercicio3d.js antes del commit)
bash $S/hombre_cara.sh    # rehace assets/3d/avatar_prueba.glb (~35 s)
bash $S/mujer_cara.sh     # rehace assets/3d/avatar_mujer.glb
bash $S/zoomq.sh          # primer plano de los muslos → $S/tmp/g.png
bash $S/comparar.sh tag   # referencia arriba, avatar abajo → $S/ref/cmp_*_tag.png (necesita $S/ref/ref_h.jpg y ref_m.jpg)
bash $S/full2.sh "avatar_prueba:x avatar_mujer:x" 3   # revisión completa, 25-45 min, en segundo plano
```
- Ropa: `av4/ropa.json` (hombre) y `mujw/ropa.json` (mujer). Construcción en `av4/ropa.py`.
- No recompilar ni rehacer los GLB mientras corre la revisión.
- `dbgq.sh` pinta las cabezas del cuádriceps por colores si se pone `#define DBGQ true` en `materiales.js`.
- Si cambia el mapa de músculos, volver a correr `suave2.py` (SIG=4) en `av4` y `mujw`. `musculos_entrada.npz` sustituye a
  `seg.blend`: etiquetas de la escultura y malla con UV.

Modelos (CC BY 4.0, dar crédito): hombre de varvarwork y mujer de ren752 (Sketchfab).
