# Avatar LODE desde «Male Anatomy»

Base: «Male Anatomy» de **leofinearts** (Sketchfab), licencia **CC BY 4.0**
(https://creativecommons.org/licenses/by/4.0/). Modelo: https://sketchfab.com/3d-models/male-anatomy-f894fbc990374e49bf0c055989779b6a
Perfil del autor: https://sketchfab.com/leofinearts

Cambios hechos para LODE: orientación y escala (1.85 m, frente a −Y), cabeza lisa sin rostro, retopología con QuadriFlow
(19.4k quads = 38.8k triángulos), UV nuevas, mapa normal 2048 horneado desde la malla original de 1.07M triángulos,
y brazos pasados de A-pose a T-pose para el auto-rig de Mixamo.

- `LodeAvatar_Tpose.fbx`: malla en T-pose con el mapa normal incrustado, lista para subir a Mixamo.
- `LodeAvatar_normal.png`: el mapa normal (espacio tangente, OpenGL/+Y).
- `LodeAvatar_Tpose.glb`: la misma malla para vistas previas (meshopt + WebP).
- `scripts/`: prep.py (orientar + cabeza lisa) → retopo.py → hornear.py → tpose.py → fbx.py. Corren con bpy (Blender 5.x por pip).
