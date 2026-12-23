# Avatar de la vista 3D

Todo lo que depende del avatar está en esta carpeta. Para cambiarlo:

1. Pon el modelo nuevo (GLB o FBX con el rig estándar de Mixamo) en el repo y escribe su ruta en `avatar.config.json` → `fuente`.
2. Si hace falta, ajusta en `avatar.config.json`: el centro del puño (`mano`), el borde del short (`short`) y el color de la piel (`piel`).
3. Corre `3d/avatar/rehacer.sh` (Blender 5 por `pip install bpy` en `$PY` y `@gltf-transform/cli` en `$GT`). Genera:
   - `assets/3d/avatar_otro.glb` (lo que diga `salida`): la malla con las zonas de músculo pintadas, sin animaciones (meshopt + WebP).
   - `assets/3d/clips.glb`: las animaciones de Mixamo sin malla, con el mismo esqueleto.
4. Compila el 3D y corre `node 3d/preview/grabar.cjs <salida>` para rehacer las vistas previas (MP4, GIF y hoja de contacto de cada ejercicio en sus 4 vistas).

Lo demás se adapta solo:

- **Animaciones**: las specs de `3d/src/familias/*.js` escriben cada ejercicio en coordenadas del cuerpo (pelvis, pecho, agarres, pies) usando las medidas del esqueleto, `3d/src/registro.js` asigna cada ejercicio del catálogo a su spec, y `3d/src/rig.js` las pone en cualquier rig de Mixamo con IK de dos huesos (ver `3d/LEEME.md`).
- **Equipo**: las manos van con IK al agarre de la barra, la mancuerna o el maneral en cada cuadro, y los dedos se cierran alrededor.
- **Músculos**: `musculos.config.json` describe cada zona en coordenadas del cuerpo (no en metros). `preparar.py` la vuelve a pintar sobre cualquier malla.
- **Cámaras**: las 4 vistas (lado, frente, atrás y arriba) solo fijan el ángulo. La distancia y el centro se calculan con el tamaño del avatar y del equipo.

Avatares actuales (v260–v266): hombre a partir de «Anatomy study 2.0 Basemesh Human Male Body» de varvarwork y mujer a partir de un modelo de ren752 (Sketchfab, CC BY 4.0). Se hacen con las herramientas de `v251/` (ver `v251/TRASPASO.md`), no con `rehacer.sh`. El avatar anterior se retiró en la v266; está en el historial de git (hasta la v265).
