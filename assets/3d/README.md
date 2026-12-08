# Avatar 3D de LODE

- `mixamo/`: archivos FBX originales de Mixamo (avatar con skin en T-pose y animaciones sin skin, 30 fps).
- `avatar-lode.glb`: avatar listo para la web, con todas las animaciones como clips del mismo esqueleto (una sola malla).
  - Compresión meshopt (`EXT_meshopt_compression`) y texturas WebP a 2048 px.
  - En three.js hay que registrar el decodificador: `new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)`.
  - El nodo raíz `Avatar` tiene escala 0.01 (convención de Mixamo); el personaje mide ~1.9 m en la escena.
  - Mira hacia +Z en glTF (hacia la cámara por defecto de three.js).

## Clips

| Clip | Origen | Duración |
|---|---|---|
| avatar inactivo | Mixamo | 9.97 s |
| BicepCurl | Mixamo | 5.90 s |
| Crunch circle | Mixamo | 2.37 s |
| estiramiento de brazos | Mixamo | 8.90 s |
| jump | Mixamo | 2.97 s |
| Lifting Object | Mixamo | 12.57 s |
| Overhead Squat | Mixamo | 5.83 s |
| PickingUp | Mixamo | 10.30 s |
| plancha | Mixamo | 3.03 s |
| Push Up | Mixamo | 1.57 s |
| sentadilla con barra | Mixamo | 2.30 s |
| sentadilla sin peso | Mixamo | 1.90 s |
| sentado manos arriba | Mixamo | 2.03 s |
| Sumo Pull | Mixamo | 4.03 s |
| Press de hombros | Generado (IK) | 2.53 s, 1 repetición en bucle |
| Dominada | Generado (IK) | 3.03 s, 1 repetición en bucle |
| Remo inclinado | Generado (IK) | 2.23 s, 1 repetición en bucle |
| Triceps | Generado (solo codos) | 2.43 s, 1 repetición en bucle |

Los clips generados empiezan y terminan en la misma pose, así que se repiten sin saltos (`LoopRepeat`).
La dominada sube el cuerpo ~0.45 m, con la barra delante de la cara y espera una barra a la altura de las manos; la app debe dibujar la barra si la quiere ver.

## Cómo se generó

`scripts/` contiene los scripts de Blender 5.3 (módulo `bpy`) usados: `merge.py` junta los FBX, `gen2.py` (con `lib.py`) crea las 4 animaciones nuevas
(poses base de Mixamo + IK horneado a keyframes; la muñeca se ajusta hasta que el centro del puño cae en la barra, el codo del tríceps gira sobre la bisagra real medida en BicepCurl y un detector comprueba que la barra no atraviese la malla), `export.py` exporta el GLB y `render.py` hace las vistas previas.
Después: `gltf-transform optimize avatar_raw.glb avatar-lode.glb --compress meshopt --texture-compress webp --texture-size 2048 --simplify false`.
