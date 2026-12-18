# Avatares v248 (rama de prueba)

Scripts con los que se generan `assets/3d/avatar_prueba.glb` (hombre) y `assets/3d/avatar_mujer.glb` (mujer).
Corren con Blender headless (`bpy`) y `@gltf-transform/cli`; las rutas absolutas apuntan al scratchpad de la sesión
de Claude donde se hicieron y hay que ajustarlas para usarlos en otro sitio.

- `preparar2.py`: pesos (cadera, pesos sueltos), músculos, extras «lode» y exportación. Si hay `ropa.json`, ejecuta `ropa.py`.
- `ropa.py`: la ropa es una malla propia («Ropa») hecha con las caras del cuerpo, cortada en un contorno liso (indicador
  difundido por la malla, nivel 0,5), alisada con el borde fijo, separada de la piel, con dobladillo y pesos suavizados.
  El cuerpo recibe `_ROPA` (distancia hacia dentro de la zona cubierta) y el shader no lo pinta bajo la tela.
- `hombre/ropa.json`: short holgado con pretina. `mujer/ropa.json`: short corto y top deportivo con espalda «racerback».
- `forma.py` / `todo.sh`: figura de reloj de arena de la mujer (cadera, cintura, glúteos, muslos).
- `final.sh`: preparar2 → alfa → texturas WebP → meshopt con `--quantization-volume scene` (la piel es compartida por
  cuerpo y ropa: cuantizar por malla rompía la escala de la tela).
