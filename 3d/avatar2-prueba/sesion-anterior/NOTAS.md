# Sesión anterior: primer intento de la prueba (archivo histórico)

> **Ojo:** el trabajo principal y más avanzado está en la carpeta de arriba (`3d/avatar2-prueba/NOTAS.md`, `rehacer2.sh`). Lo de esta carpeta es un primer intento paralelo de otra sesión. Se guarda por si sirve:
> - `za_mus.npz` ya tiene extraídos los músculos y los puntos del esqueleto, así no hay que abrir `Startup.blend`, de 306 MB;
> - `transfer.py` propone otra manera de ajustar los músculos (sin probar).
>
> Las rutas de abajo son relativas a esta subcarpeta.

Estado al 16 dic 2026. **Es una prueba**: nada de esto está conectado a la app, no se compiló `ejercicio3d.js` y no se publicó nada.

## Objetivo (lo que pidió Alejandro)

- Avatar masculino nuevo y gratis, con este aspecto:
  - cuerpo blanco tipo maniquí;
  - cabeza lisa;
  - short negro;
  - músculos rojos con fibras visibles al trabajarlos.
- Primero una **prueba en 3 ejercicios**: remo con polea, press de banca y face pull.
- Mandar un **MP4 comparando el avatar actual con el nuevo** antes de seguir.
- Las 174 animaciones no se rehacen: son procedurales (`3d/src/rig.js`) y sirven para cualquier rig de Mixamo.

## Fuentes y licencias

**Cuerpo: MakeHuman / MPFB2**
- Licencia CC0. Los assets están en `LICENSE.ASSETS.md` del repo `makehumancommunity/mpfb2`.
- Rig «mixamo» incluido, con huesos `mixamorig:*`.

**Músculos: Z-Anatomy**
- Licencia CC BY-SA 4.0; deriva de BodyParts3D (CC BY-SA 2.1 JP).
- Solo se usan los músculos.
- **No usar el oído interno ni el riñón**: son NC.
- El avatar derivado queda CC BY-SA y hay que acreditarlo en `avatar.config.json` → `credito`.

## Cómo regenerar lo que no está en el repo (`dl/`, ~590 MB)

```bash
# entorno: Python 3.13 con bpy (Blender 5.x como módulo) + numpy + scipy
python3.13 -m venv bpyenv && bpyenv/bin/pip install bpy scipy
mkdir dl && cd dl
git clone https://github.com/makehumancommunity/mpfb2.git
# MPFB como extensión de Blender (el import como paquete falla):
mkdir -p ~/.config/blender/5.3/extensions/user_default
ln -s "$PWD/mpfb2/src/mpfb" ~/.config/blender/5.3/extensions/user_default/mpfb
# Z-Anatomy (la API de GitHub da 403 por el proxy; git normal sí funciona):
git clone --filter=blob:none --no-checkout https://github.com/Z-Anatomy/Models-of-human-anatomy.git za
cd za && git checkout HEAD -- Z-Anatomy.zip License.txt && unzip Z-Anatomy.zip   # -> Z-Anatomy/Startup.blend (306 MB)
```

Los scripts esperan que `dl/` esté junto a ellos y se corren desde esta carpeta, por ejemplo `../bpyenv/bin/python paso1.py`. Algunas rutas absolutas de `lista_mus.py` y `lista_za.py` apuntan al scratchpad viejo: hay que cambiarlas.

## Archivos

| Archivo | Qué es |
|---|---|
| `crear.py` | Primera versión del humano (`humano.blend`, músculo 0.9). |
| `humano.blend` | Humano MPFB + rig mixamo, sin limpiar, con helpers. |
| `ver.py` | Render Cycles CPU (frente, espalda y lado) → `prev/h1-*.png`. Workbench y EEVEE fallan sin EGL. Uso: `python ver.py -- humano.blend $(pwd)/prev/h1` |
| `prev/h1*.png` | Render de `humano.blend`: cuerpo liso, delgado y en pose A. Por eso se subió el músculo en `paso1.py`. |
| `insp.py` | Lista objetos, grupos y huesos de `humano.blend`. |
| `lista_za.py`, `lista_mus.py` | Exploración de `Startup.blend`. |
| `za_musculos.json` | Los 789 objetos de «4: Muscular system» con sus polígonos. |
| `lista_hueso.py` | Cajas de huesos de Z-Anatomy (escala en metros, frente hacia −Y, igual que MakeHuman). |
| `extraer_za.py` | Extrae los músculos superficiales mapeados a los ids LODE (tabla `MAPA`, con prioridad) y los puntos de referencia del esqueleto → `za_mus.npz` + `za_info.json`. |
| `za_mus.npz` | 337 objetos, 536 000 vértices y 1,07 M triángulos (`V`, `F`, `M`) más `L_*`: hombro, codo, muñeca, cadera, rodilla y tobillo (l/r), yugular, cráneo y sacro. Ya regenerado: no hace falta volver a abrir `Startup.blend`. |
| `paso1.py` | Ver abajo; produce `h2.blend` y `mh_ref.json`. |
| `h2.blend` | Resultado de `paso1.py`: cuerpo limpio (objeto `Cuerpo`) con rig. |
| `mh_ref.json` | Centros de articulación de MakeHuman: grupos `joint-*`, tomados antes de borrar los helpers. |
| `transfer.py` | Módulo **escrito pero sin probar**: ajusta los músculos de Z-Anatomy al cuerpo y asigna `_MUSCULO`/`_FIBRA`. |

### Qué hace `paso1.py`

- Humano MPFB2 con estos valores: masculino, músculo 1.0, peso 0.58, proporciones 0.85, altura 0.58, más el rig mixamo.
- Fija las shape keys y borra los helpers: solo queda el grupo `body`.
- Cabeza lisa de maniquí con suavizado Taubin, pesado por el hueso Head.
- Resultado: 13 380 vértices y 26 756 triángulos, unos 1,85 m de alto.
- La malla es cerrada: no quedan agujeros que rellenar.

### Cómo funciona `transfer.py` (sin probar)

- **Tronco:** alturas por tramos usando los puntos de referencia. La anchura (x), el fondo (y) y el centro en y se miden por bandas, comparando músculos del tronco de Z-Anatomy con vértices del tronco de MakeHuman.
- **Brazos y piernas:** `Limb` es rotación + escala a lo largo del hueso (hombro→codo, codo→muñeca, cadera→rodilla, rodilla→tobillo), con mezcla por músculo:
  - deltoides, bíceps y tríceps siguen al brazo;
  - pecho y dorsal siguen al brazo solo cerca de la inserción;
  - el antebrazo sigue al antebrazo.
- Z-Anatomy está en pose anatómica, con los brazos colgando. MakeHuman está en pose A con los codos hacia delante. La transferencia se hace en la pose A de MakeHuman, antes de pasar a pose T.
- **`asignar()`:** busca el triángulo de músculo más cercano (BVH, 6 cm como máximo), filtrado por la región del vértice (`CLASES`: brazo, antebrazo, tronco, muslo o pierna, según el hueso dominante del vértice). Los romboides ganan al trapecio medio o al dorsal si están a menos de 2,5 cm más.
- **Cortes por altura:**
  - abs: la mitad de arriba es `abs_sup` y el resto `abs_inf`;
  - porción esternocostal del pecho: el 30 % de abajo es `pecho_inf`.
- **Fibra:** eje PCA de cada músculo; `_FIBRA = p · normalize(eje × normal)`.

## Pasos pendientes

1. **`paso2.py`**:
   - abre `h2.blend` y carga `za_mus.npz`, `za_info.json` y `mh_ref.json`;
   - define la máscara del tronco: vértices cuyo hueso dominante es Hips, Spine*, Neck o Shoulder;
   - llama a `transfer.preparar` → `ejes` → `asignar`, con la clase de cada vértice según su hueso dominante (Arm → brazo, ForeArm → antebrazo, UpLeg → muslo, Leg → pierna, tronco → tronco, Hand/Foot/Head → sin músculo);
   - guarda los atributos `_MUSCULO` y `_FIBRA`;
   - hace un render coloreado por músculo para revisar el ajuste. Puede que haya que afinar la mezcla de los hombros y los umbrales.
2. **Relieve:**
   - copiar el cuerpo con subdivisión ×2 y asignar ids a esos vértices con la misma función;
   - desplazar por la normal: surco de ~2,5 mm en los bordes entre músculos (distancia al borde con KD-tree), abultado suave en el centro y estrías finas a lo largo de la fibra (~8 mm);
   - hornear el normal map (Cycles, selected-to-active, OpenGL +Y) sobre el cuerpo bajo, usando las UV de MakeHuman;
   - probar 2048 px y bajar a 1024 si pesa mucho.
3. **Pose T** (la que espera `preparar.py`):
   - brazos horizontales en ±X, antebrazo y mano rectos, palma hacia −Z, pulgar hacia delante (−Y) y dedos rectos;
   - aplicar el modificador armature a la malla y luego `pose.armature_apply`;
   - después, volver a poner el modificador.
4. **Exportar un GLB fuente** con skin. Correr una copia de `3d/avatar/preparar.py` que **no repinte `_MUSCULO`/`_FIBRA` si ya existen**, pero que sí haga `_SHORT`, el agarre (`agarre_L`/`agarre_R` + extras `lode`) y la exportación.
   - Ojo: la detección del pulgar en `preparar.py` está afinada para la malla vieja y puede fallar.
   - Luego `gltf-transform optimize` como en `rehacer.sh`, con la salida a un archivo de prueba y **no** sobre `assets/3d/avatar.glb`.
5. **Shader de prueba** con el aspecto de la referencia: el músculo activo en rojo opaco con las fibras del normal map, en lugar del brillo rosa emisivo de `materialPielAvatar` (`3d/src/materiales.js`). Debe ir detrás de una opción local o de administrador.
6. **Video comparativo:**
   - `3d/preview/grabar.cjs` ya acepta `avatar:` en `window.preparar`;
   - grabar remo con polea, press de banca y face pull con el avatar actual y con el nuevo;
   - unirlos lado a lado con ffmpeg y mandar el MP4 a Alejandro;
   - correr `revisar.cjs` en esos 3 clips.
7. Solo si Alejandro lo aprueba:
   - avatar completo;
   - actualizar `avatar.config.json` (fuente y crédito CC BY-SA) y `CLAUDE.md`;
   - después, el avatar femenino con su selector.
