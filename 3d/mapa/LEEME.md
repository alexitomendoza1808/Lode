# Cuerpos 3D del mapa corporal

Los dos cuerpos del mapa corporal (Gráficas y perfil público). **No son los del entreno en vivo**: aquellos están en `3d/avatar` y `3d/src`, y no se tocan desde aquí.

| En la app | Qué es |
|---|---|
| `mapa3d.js` | Visor WebGL propio, sin librerías (30 KB). `LodeMapa3D.cargar(url)` y `LodeMapa3D.crear(canvas, cuerpo, { pesos, color, … })`. |
| `assets/3d/mapa_hombre.bin`, `mapa_mujer.bin` | Malla (30 000 triángulos), relieve, sombras y los 21 músculos en un solo archivo (~700 KB). |
| `mapa-hombre.webp`, `mapa-mujer.webp` | El cuerpo apagado: se ve mientras llega el 3D. |
| `assets/3d/mapa_*_luz3.webp`, `mapa_*_zonas.png` | Mapa en 2D para teléfonos sin WebGL o sin conexión. `_luz3.webp` trae tres imágenes, una encima de otra: la luz que recibe cada punto, el cuerpo en grafito y cuánto de ese cuerpo se sigue viendo bajo la luz. |

## Cambiar algo sin rehacer el cuerpo

`hombre.fuente.xz` y `mujer.fuente.xz` guardan la malla completa, los músculos, la tela y el relieve (hechos con `fuente.py guarda`), **antes** de corregir la postura.

```bash
python fuente.py abre mujer.fuente.xz /tmp/m1.npz      # crea m1.npz y m1d.npz
python forma.py /tmp/m1.npz forma_m                    # postura y forma (hombre: forma_h)
python ropa.py /tmp/m1.npz /tmp/m1d.npz                # bordes, grosor y dobladillo de la ropa
python hornea.py /tmp/m1.npz ../../assets/3d/mapa_mujer.bin 30000
node fotos.cjs mujer                                   # rehace las imágenes de reposo y el mapa en 2D
node ver.cjs /tmp/ver.png mapa_mujer "1:1,2:1,18:.8" 255,45,61 0 45 90   # comprobar a varios giros
```

Tarda unos 25 s por cuerpo. Hace falta: `numpy scipy opencv-python pillow embreex xatlas pyfqmr` y Playwright.
Después, subir `VERSION_MAPA` en `index.html` para que los teléfonos bajen los archivos nuevos.
Si solo cambia la luz o el color de los músculos (`mapa3d.js`), basta con `fotos.cjs` y `VERSION_MAPA`.

La malla tiene costuras en el desplegado (una cruza el pecho): el borde suave de lo encendido no se puede hacer solo en la textura. Lo calcula `bordes()` en `mapa3d.js`, por vértice, con los vecinos de `vec`/`ini`.

Los músculos van numerados en el orden de `ORDEN_MUSCULOS` (1 = pecho superior … 21 = pantorrillas).

## Cómo se hicieron

1. **Forma:** cada imagen de referencia que dio Alejandro (frente y espalda) → malla con TripoSG (código y pesos MIT, VAST-AI-Research) en CPU: `mascara.py`, `genera.py`, `malla.py`.
2. **Un solo cuerpo:** `funde.py` une la mitad de delante y la de atrás; cara lisa.
3. **Músculos y ropa:** `pinta.py` con los contornos de `zonas_h.py` / `zonas_m.py` (en % de la altura, repartidos por la superficie, no por proyección).
4. **Relieve fino:** `detalle.py` pasa venas, fibras y pliegues de la referencia a la superficie. `CASA` son los puntos emparejados a mano; `FOTO`, las cajas donde el borde de la tela se toma de la imagen.
5. **Postura y forma:** `forma.py` deforma el cuerpo ya pintado con curvas suaves por altura; los valores están en `forma_h.py` (cabeza y cuello atrás, espalda alta plana, brazos hacia atrás) y `forma_m.py` (cintura, caderas, glúteos, pecho, piernas y brazos más finos, cuello más largo). Guarda la posición original en `v0`, así los músculos y el relieve de la foto siguen en su sitio. Para cambiar la figura se tocan esos números, no la malla.
6. **Ropa:** `ropa.py` vuelve a trazar cintura, bajos, escote y tirantes como curvas limpias y simétricas, alisa la tela y le da grosor y dobladillo.
7. **Archivo de la app:** `hornea.py`.

`__S__` es la carpeta de trabajo. **Las imágenes de referencia no van al repo** (llevan el logo de otra marca): la ropa de los cuerpos es negra y lisa, sin ningún logo.
