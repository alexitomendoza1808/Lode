# Guía de revisión de LODE

Escribe toda la revisión (resumen y comentarios) **en español latinoamericano**, claro y directo. El dueño de LODE no es programador: en cada comentario di primero qué le pasaría a la persona que usa la app y después cómo arreglarlo.

## Qué es LODE

- App web instalable (PWA) de entrenamiento y nutrición, en español, pensada para iPhone con Safari instalada en la pantalla de inicio. Se usa en el gimnasio, a menudo con mala señal.
- JavaScript puro, sin framework, sin bundler y sin TypeScript. Casi toda la app vive en `index.html` (HTML, CSS y JS en línea). Es una decisión del proyecto: **no sugieras** cambiar a React, TypeScript, un bundler ni partir `index.html`.
- Se publica con GitHub Pages desde la rama `gh-pages` (y una copia en `lode-fit.github.io`). No hay paso de compilación en la publicación.
- `sw.js` es el service worker: caché por versión y modo sin conexión.
- El 3D usa Three.js y `postprocessing` **solo** dentro del módulo 3D (`3d/src/`), que se compila a `ejercicio3d-v2.js` y se carga con `import()` al abrir un ejercicio. El compilado no se edita a mano ni se revisa.
- `servidor/worker.js` es un Cloudflare Worker con base de datos D1 (perfiles públicos, búsqueda, seguir, avisos push, estadísticas).

## Qué sí revisar (en este orden)

1. **Datos de la persona.** Rutinas, historial, récords y el entreno en curso viven en `localStorage`. Señala cualquier cambio que pueda borrarlos, sobrescribirlos o dejarlos en un formato que la versión anterior no lea. Si cambia un formato o se fusionan ejercicios, tiene que haber migración (`FUSIONADOS`, `migrarFusiones`).
2. **No romper un entreno en curso** (`vivo`): nada debe recargar la página, cerrar la vista ni perder series mientras alguien entrena.
3. **Seguridad.**
   - El código de recuperación del perfil nunca se muestra, se registra en consola ni se manda a otro sitio que no sea el worker.
   - Ninguna clave, token ni secreto en el repo (VAPID, `CLAVE_CREADOR`, Cloudflare).
   - Texto que escribe un usuario (nombres, bio, @usuario, comentarios) nunca entra con `innerHTML`; se usa `textContent` o el ayudante `el()`.
   - En el worker: validar y limitar cada dato que llega, comprobar el `Authorization: Bearer` en las rutas que cambian algo, y no devolver datos privados de otros perfiles.
   - Si se agrega un dominio nuevo, revisar que la Content-Security-Policy de `index.html` siga siendo estricta.
4. **Errores reales.** Excepciones sin atrapar, `await` sin manejo de error en peticiones, condiciones de carrera, valores `undefined`/`NaN` que llegan a la pantalla o al servidor, peticiones de red sin límite de espera.
5. **Rendimiento en iPhone.** Que la carga inicial no crezca (nada pesado fuera del `import()` del 3D), un solo `WebGLRenderer` reutilizado, liberar geometrías y texturas (`dispose`), pausar el bucle de dibujo fuera de pantalla, no hacer trabajo pesado en cada cuadro ni en cada `scroll`.
6. **Publicación coherente.**
   - `VERSION_APP` en `index.html` y `APP` en `sw.js` suben juntos y deben coincidir.
   - Si cambia el 3D, sube `VERSION_3D`.
   - Un archivo nuevo que la app necesite sin conexión tiene que estar en las listas de caché de `sw.js`; un archivo de esas listas que no exista rompe la instalación del service worker.

## Qué no comentar

- Formato, espacios, líneas largas, punto y coma, orden de imports o gustos de estilo.
- Nombres de variables o funciones en español, o comentarios con etiquetas de versión como `// v277:`. Así es el proyecto.
- El tamaño de `index.html` o que todo esté en un archivo.
- Archivos compilados, binarios, videos, imágenes y `CLAUDE.md`.
- Sugerencias de librerías nuevas, salvo que arreglen un error real o de seguridad.

## Cómo escribir cada comentario

- Una idea por comentario, con la línea exacta y, si se puede, el código corregido.
- Marca la gravedad según el impacto real: **CRITICAL** si se pierden datos o hay un hueco de seguridad; **HIGH** si se rompe una función o un entreno; **MEDIUM** si es un error probable o un problema de rendimiento en iPhone; **LOW** para lo demás.
- Si no estás seguro de que sea un error, dilo y explica qué habría que comprobar.
