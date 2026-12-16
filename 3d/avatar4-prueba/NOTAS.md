# Prueba: avatar 4 (no publicado)

Modelo base: «Anatomy study 2.0 Basemesh Human Male Body» de varvarwork (Sketchfab, CC BY 4.0, uid c3f13a4baa2f4ea5a0a88d29e7fa1779). Hay que darle crédito si se usa.

Proceso (Blender 5.3 bpy): p1.py (unir y limpiar, 152 mil vértices) → rig.py (huesos Mixamo, pose T con la palma abajo,
malla baja de 36 mil triángulos, mapa normal 2048) → seg.py (21 músculos, bordes que siguen los surcos de la escultura)
→ tr.py (etiquetas a la malla baja y mapa de ids en UV) → preparar2.py (shorts y agarre) → alfa.py (id del músculo en el
alfa del mapa normal) → gltf-transform optimize (meshopt + webp) = avatar_nuevo.glb (513 KB).

shader_y_preview.patch: opciones `piel.mascara` (borde nítido desde la textura) y `piel.estilo: "fibra"` (rojo con fibras),
y la variable AVATAR en grabar.cjs y revisar.cjs. No está aplicado a la app.

Pendiente: revisar.cjs falla en press de banca (espalda dentro del banco) y face pull (la cuerda toca la cabeza al final).
