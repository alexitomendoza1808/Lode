# Prueba: avatar 4 (no publicado)

Modelo base: «Anatomy study 2.0 Basemesh Human Male Body» de varvarwork (Sketchfab, CC BY 4.0, uid c3f13a4baa2f4ea5a0a88d29e7fa1779). Hay que darle crédito si se usa.

Proceso (Blender 5.3 bpy): p1.py (unir y limpiar, 152 mil vértices) → rig.py (huesos Mixamo, pose T con la palma abajo,
malla baja de 36 mil triángulos, mapa normal 2048) → seg.py (21 músculos, bordes que siguen los surcos de la escultura)
→ tr.py (etiquetas a la malla baja y mapa de ids en UV) → preparar2.py (shorts y agarre) → alfa.py (id del músculo en el
alfa del mapa normal) → gltf-transform optimize (meshopt + webp) = avatar_nuevo.glb (513 KB).

shader_y_preview.patch: opciones `piel.mascara` (borde nítido desde la textura) y `piel.estilo: "fibra"` (rojo con fibras),
y la variable AVATAR en grabar.cjs y revisar.cjs. No está aplicado a la app.

Pendiente: revisar.cjs falla en press de banca (espalda dentro del banco) y face pull (la cuerda toca la cabeza al final).

## Look premium (2.ª vuelta)
- limpia.py (islas pequeñas) → redondea.py (mayoría gaussiana 6 mm) → suave.py (SIG=4: voto gaussiano por texel y
  distancia al borde en mm) → alfa.py: id en el alfa del mapa normal como (id+1)·11 (WebP borra el color donde alfa = 0)
  y la distancia en una textura gris 1024 sin pérdida en el hueco emissiveTexture.
- Compresión: resize → webp (normal, con pérdida) → webp --lossless (distancia) → optimize meshopt (en ese orden; webp
  después de meshopt quita la compresión de la malla). GLB 672 KB.
- Shader `piel.estilo: "premium"`: filo luminoso que entra al bloom, halo y resplandor desde el borde, fibras finas
  calculadas en el shader con la posición de reposo y la dirección de cada músculo (la `_FIBRA` por vértice salta en el
  borde y hacía zigzag), onda animada suave, costuras tenues en todo el cuerpo.
- cerca.cjs: primeros planos con la cámara apuntando a un hueso (HUESO=Spine1).

## Pendiente
- Manos que no tocan el agarre cerrado (remo), espalda dentro del banco (press), cuerda en la cabeza (face pull).
- Avatar mujer: opciones en candidatos (Sketchfab, CC BY).
