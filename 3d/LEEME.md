# Vista 3D de los ejercicios

El código fuente está en `src/`. Se compila a `../ejercicio3d.js`, que la app carga con `import()` solo al abrir un ejercicio que tenga vista 3D. La carga inicial de la app no cambia.

```bash
cd 3d && npm install && npm run build
```

- `src/main.js`: el motor.
  - Un único `WebGLRenderer` y un único lienzo.
  - Estudio, bloom con umbral, viñeta y ACES en una sola pasada.
  - Cámara cinematográfica, selector de enfoque y etiqueta 3D.
  - Calidad adaptativa y liberación de memoria.
- `src/cuerpo.js`: el maniquí procedural.
  - Esqueleto con nombres tipo Mixamo y máscara de músculos con los 21 ids de `MUSCULOS`.
  - IK analítico de dos huesos.
- `src/materiales.js`:
  - Piel con glow muscular (emisivo, estrías, fresnel y pulso).
  - Líneas neón y sombras de contacto.
- `src/equipo.js`: barra, mancuerna, pila de placas, cable, banco y rack. Todo procedural, con los discos en `InstancedMesh`.
- `src/ejercicios.js`: los clips.
  - Cada clip tiene su pose por fase, la trayectoria del equipo, los agarres, los planos de cámara y el tempo.
  - La pose se "hornea" en un `AnimationClip`.

**El registro** (qué ejercicio usa qué clip, sus músculos foco con color, el tempo y las cámaras opcionales) está en `index.html`, en `REGISTRO_3D`. Añadir un ejercicio que ya tiene clip es añadir una línea.

**Avatar definitivo:** cuando haya un GLB con rig compatible y sus clips, `crearCuerpo` se sustituye por el cargador del GLB (meshopt) y los clips horneados por los de mocap. El IK de manos, el equipo, el glow y la cámara no cambian.
