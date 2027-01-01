# LODE · contexto para Claude

Lee esto entero antes de tocar nada. Responde siempre en español.

## 1. Qué es Lode

PWA de entrenamiento de fuerza y nutrición en español, creada por Alejandro Mendoza (usuario `alejandro_mendoza`, el «creador»). Está pensada para quien entrena en el gimnasio y la usa sobre todo en iPhone, instalada en la pantalla de inicio.

**Funciones principales**
- Rutinas y entreno en vivo: series, repeticiones, peso, descanso, récords y gemas (plata, oro y diamante).
- Catálogo de 174 ejercicios con técnica resumida (`tecnica.js`), mapa corporal de músculos y ejercicios propios con foto.
- Unidades por ejercicio (kg o lb), con inventario de discos configurable.
- Vista 3D del ejercicio con el peso real: barra con discos, mancuernas o pila con pin (sección 3).
- Nutrición, academia (`academia.js`) y el juego de preguntas entre descansos (`juego.js`).
- Perfil público con usuario y código de recuperación: búsqueda de atletas, seguir, likes, reportes y videos cortos.
- Avisos diarios por notificación push.
- Panel de estadísticas y sección Administrador, solo para el creador.

## 2. Stack y arquitectura

**Stack.** JavaScript puro, sin framework ni bundler en la app. `three` y `postprocessing` solo se usan dentro del módulo 3D.

**Ramas y publicación.**
- `gh-pages` es la rama real: contiene la app entera, GitHub Pages publica desde ella (https://alexitomendoza1808.github.io/Lode) y es la base de todos los PR.
- `main` solo tiene el README y esta copia de CLAUDE.md.

### Dónde vive cada cosa

| Ruta | Qué contiene |
|---|---|
| `index.html` | La app completa: HTML, CSS y JS en línea, ~12 000 líneas. Ahí están el catálogo (`CATALOGO_TXT`), las fusiones (`FUSIONADOS`, `migrarFusiones`), el calculador de carga, la sección Administrador y `VERSION_APP`. |
| `sw.js` | Service worker: caché por versión (`APP = 'lode-app-vNNN'`) y notificaciones. |
| `secciones-lux.js/.css`, `secciones-datos.js`, `pulido.js/.css`, `estilo-glass.css`, `boton-liquido*.js`, `fondo-*.js`, `adn-*.js`, `inicio-hero.js` | Secciones y efectos visuales. |
| `tecnica.js` | Técnica de cada ejercicio, con alias. |
| `ejercicio3d.js` | Puente de pocas líneas hacia `ejercicio3d-v2.js` para páginas de la v265 que sigan abiertas. Se puede borrar cuando nadie la use. |
| `ejercicio3d-v2.js` | **Compilado** de `3d/src`: el motor 3D de todos (desde la v266). No se edita a mano. |
| `3d/` | Fuente del 3D: `src/`, `avatar/` y `preview/` (sección 3). |
| `assets/3d/` | `avatar_prueba.glb` (hombre), `avatar_mujer.glb`, sus formas correctivas (`avatar_*.corr.bin`) y `clips.glb` (Mixamo, de reserva). `mapa_*`: cuerpos del mapa corporal. |
| `mapa3d.js` | Visor 3D del mapa corporal (Gráficas y perfil público). Independiente del motor del entreno en vivo. Cómo se hacen los cuerpos: `3d/mapa/LEEME.md`. |
| `servidor/worker.js` | Cloudflare Worker `lode-avisos` con base de datos D1. |

**Rutas del worker.** `https://lode-avisos.alexitomendoza1808.workers.dev`, con estas rutas:
- avisos: `/suscribir`, `/baja`, `/prueba`;
- configuración: `/config`, que incluye `publico3d`;
- estadísticas: `/uso`, `/uso/resumen`;
- perfil: `/perfil/crear`, `yo`, `guardar`, `buscar`, `seguir`, `like`, `social`, `push`, `renombrar`, `borrar`, `reportar`, `moderar`, `medio`.

### Versiones
Cada publicación sube **a la vez**:
- **Lode Premium** (la app va en la v287, **solo para el perfil de Alejandro**: él lo pidió así el 31 dic 2026 y lo tiene encendido de entrada; el worker de esta rama está **sin desplegar**, así que sin IA ni pagos todavía. El servidor en marcha sigue siendo el de la v276 con los avisos ajustables. Para los demás: Alejandro lo abre hacia el 1 de febrero de 2027, cuando él lo diga; 31 dic 2026). 69 pesos al mes o 599 al año. `PREMIUM_PARA_TODOS = false` en `index.html`: solo lo ve el creador (Perfil → «Lode Premium», botones `.prem-ent` en Gráficas, Nutrición y el coach en vivo). **Nada de lo que hoy es gratis se cierra** (colores del perfil y del mapa incluidos) hasta que él lo pida.
  - `premium.js` (pantalla en su shadow root, temas de toda la app, fondos animados del perfil, insignia) y `premium-calculo.js` (fuerza estimada, series contra meta, meses, resumen, ajuste de rutina, platos, contexto del coach). Se bajan al usarlos; `premiumApi()` es el puente. Preferencias en `ajustes.premium` `{ tema, fondo, sello, auto, autoSem, iaOk }`; estado en `lode.premium.v1` y copia para deshacer en `lode.premiumAntes.v1` (los dos, solo en el teléfono).
  - **Temas**: `ponerTema` recorre las hojas de estilo una vez (~50 ms) y pasa el azul y el verde de la marca al color principal y el rojo al secundario; `NO_TOCAR` son los selectores que no cambian (peligro, macros, gemas, rangos, mapa, perfil público). Si añades colores de marca en reglas nuevas, cambian solos.
  - **Servidor** (`worker.js`): `POST /premium/ia` (coach y foto; clave solo como secreto `CLAVE_IA`; Claude Haiku 5.5; topes `IA_COACH_DIA` 20, `IA_FOTO_DIA` 10 e `IA_TOTAL_DIA` 500), `deco` en los datos públicos (lo quita `/perfil/u` si no hay suscripción vigente) y `limite()` corregido: la limpieza de contadores borraba también los topes de una hora y de un día.
  - Para probar pagos e IA de verdad faltan: cuenta de Stripe, secretos `STRIPE_SECRETA`, `STRIPE_FIRMA` y `CLAVE_IA`, variables `STRIPE_PRECIO_MES` y `STRIPE_PRECIO_ANUAL`, migración `0002_premium.sql` y desplegar el worker. Antes de abrirlo a la gente: `legal.html` debe hablar de la IA y del cobro.
  - **Revisión aparte del 31 dic 2026, aplicada**: alergias (`evitar`: «sin alergias» solo con la frase completa; más sinónimos; con algo que no se entiende **no se propone nada** hasta que la persona lo aclare o pida ver los platos), un solo cliente de Stripe por persona y modo (`cliente` / `cliente_prueba`), una sola página de pago abierta (`pagando`), consulta a Stripe antes de cobrar y al volver de pagar (`sincronizarPagos`), solo el 404 de Stripe se ignora, cobro fallido con salida a «Cambiar la tarjeta», fotos rotas no agotan el tope de todos, y el ajuste de rutina guarda en `ajustes.premium.aj` cuándo se ajustó cada una (sin entrenos nuevos no vuelve a cambiar). Si cambia lo que se manda a la IA, actualiza `contexto()`, el texto de `permisoIA` y sube el número de `iaOk` (ahora 2).
  - **Correcciones de Alejandro tras probarlo (31 dic 2026)**: el coach con IA recibe la misma revisión que enseña Rutinas (`musculosSinRutina`, `semanaPlaneada`, `revisarRutina`, líneas «REVISIÓN DE LA APP» de `contexto()`), con los ceros incluidos; antes decía que no faltaba nada. El tema tiñe también el gimnasio 3D desde fuera del motor (`sala()` en `premium.js`, `premiumSala()` en `index.html`): reconoce cada pieza por su color de fábrica (`PIEZAS`, `PLANOS`), así que si cambian los tonos de `gimnasio.js` o `main.js` hay que cambiarlos ahí. El disco de Premium sale también en la pestaña Perfil (`premiumSello`).
  - Pruebas: `premium.pruebas.mjs` y `premium-calculo.pruebas.mjs` en `servidor/pruebas/`. Versión de prueba con datos inventados: artifact privado «Lode: prueba del premium».
  - Idea aceptada para cuando salga: invitar a un amigo da un mes de Premium a los dos.
- Tarjetas para compartir (publicadas en la v284; pedido de Alejandro, 31 dic 2026: la de cada entreno y la del mes tienen que ser distintas). `compartir.js` se baja al usarlo. `entreno()`: una lámina negra con una barra por serie (récords en el color de la persona). `mes()`: hasta 5 láminas a color (portada con el avatar 3D haciendo su ejercicio del mes, discos apilados con lo que movió, días, músculos y mejor avance). JPEG de 1080 × 1920 dibujado en el teléfono; comparte con `navigator.share` o guarda. Sin peso corporal, comidas, usuario ni código. Es gratis y para todos. Un solo dibujo a la vez (`turno`) y topes de tiempo: una descarga colgada no bloquea las siguientes. Botones: resumen al terminar, Perfil → Registro de entrenos y Gráficas → «Compartir mi mes».
- v289 (rama `claude/mejoras-lanzamiento`, 1 ene 2027, lista de 17 mejoras de Alejandro para el lanzamiento): fuera «¿Ya usabas LODE?», «Crear rutina/plan de nutrición personalizado» (con su WhatsApp) y el botón «Pegar rutina» (en iPhone, la rutina de un amigo se pega desde «+ Nueva rutina» → «Pégala aquí», `#btnRutinaLinkPegar`, solo iOS); fuera el juego entre series (`juego.js`, `academia.js`). **Rutinas borradas que volvían**: `ctaPerdidos` tomaba «faltan todas» como pérdida; ahora los borrados a mano van en `lode.borrados.v1` (`marcarBorrada`, claves `b:` en la cuenta, se suman) y no cuentan como pérdida. Convertidor kg/lb en la barra lateral (`#latConv`, `#hojaConv`). Botón «Comenzar rutina de hoy» chico y discreto. Discos y collarín sin rebote (`equipo.js`: una sola curva continua, `suaveIO`/`llegar`; motor `m289`). Animaciones al asomar (`alEntrar` arranca con 18 % o 120 px visibles; `barrasAlEntrar` mira las barras). «Tus últimos días» de Nutrición con el diseño de Volumen semanal; plato de «Hoy has comido» animado (`animarPlato`); Días por semana animado también en teléfono; Frecuencia por músculo rediseñada (veces/semana contra la zona útil 2-3, `.fm-*`). Resumen al terminar más chico (`.fin-card`, detalle plegable) y debajo la imagen para publicar (`LODE_COMPARTIR.incrustar`): PNG **sin fondo** 1080 × 1920 con el mapa corporal (`dibujarEntrenoSinFondo`; sin WebGL usa `api.mapa2d`). Crear rutina y crear ejercicio en cristal líquido (`.lg-form`, `.lg-hoja`, `.lg-panel`). **Ejercicios propios**: ya no toman la animación «parecida»; `vitrinaDe` monta el aparato solo (motor: `cfg.vitrina` = fase de descanso, avatar oculto, cámara sobre el aparato que va y viene). `VITRINA_PARA_TODOS = false`: por ahora solo el creador la ve; los demás, el dibujo del equipo. **Worker**: `POST /ejercicio/nuevo` (anónimo: nombre, equipo, músculo; tabla `ejercicios_nuevos`, migración 0003 opcional) avisa por push al perfil del creador la primera vez que aparece un nombre; `legal.html` lo dice. Falta desplegar el worker.
- v288 (rama `claude/aviso-coach-288`, **publicada** el 1 ene 2027 en las dos direcciones con el permiso de Alejandro): **balance del coach al terminar el entreno** (pedido suyo: «Sí, ármalos en las notificaciones»). `balanceEntreno(hechos)` (junto a `mostrarResumenVivo`) da hasta 2 cosas bien (récord nuevo, más peso o más reps que la sesión anterior de ese ejercicio, 3+ días entrenados en la semana) y 2 que mejorar (descanso corto con caída de reps, contando solo guardados con 45 s o más de diferencia; todas las series fuera de la zona útil del objetivo; una serie más pesada que la anterior salvo tras drop set o serie al fallo). Sale en el resumen («Tu coach», `.coach-balance`) y, con los avisos de LODE encendidos (`confAvisos().on`) y permiso, `avisarBalance` manda una notificación (`tag: lode-coach`) cuando la persona sale de la app en los 15 min siguientes (no encima del resumen). Revisión aparte hecha (9 de 10; falta ver en un iPhone que iOS muestre el aviso). Se hizo sobre la v283 en `claude/aviso-coach` y se pasó encima de la v287.
- v287 (rama `claude/pegar-rutina`, **publicada** el 31 dic 2026 en las dos direcciones a petición de Alejandro; trae también Lode Premium, visible solo para él; al copiar a la dirección nueva van también `premium.js` y `premium-calculo.js`. **Ojo:** el `worker.js` de `gh-pages` ya tiene Premium pero no está desplegado, y desplegarlo pide antes la migración `0002_premium.sql`; pedido de Alejandro, 31 dic 2026: copiar y pegar en vez de una lista de pasos): en iPhone, `rutina.html` copia el link al tocar «Agregar a mi Lode» y solo dice «Abre Lode y en Entrenar toca «Pegar rutina»». En la app, «Agregar con un link» se llama **«Pegar rutina»** y de un toque lee lo copiado y la agrega, sin ventana; si no hay permiso, no hay nada copiado o no es una rutina, sale el recuadro para pegarla a mano. Lo copiado se lee dentro del toque (iPhone lo exige). iOS no deja que un link abra una app instalada (comprobado hasta iOS 27): no hay forma de saltar directo.
- v286 (rama `claude/compartir-rutina`, **publicada** el 31 dic 2026 en las dos direcciones con el permiso de Alejandro; «Compartir» va chico y en la misma fila que Entrenar, Editar y Borrar, como él lo pidió): **compartir una rutina por link** y la tarjeta del entreno al terminar (pedidos suyos, 31 dic 2026).
  - **Rutina por link**: cada rutina tiene «Compartir»; el link es `https://lode-fit.github.io/rutina.html#CÓDIGO` y la rutina entera va en el código, después del `#` (sin servidor: nadie más la recibe y no caduca). `rutina-link.js` la escribe, la lee (con topes y control: un link cortado no abre) y pinta las hojas «Agregar con un link» y la vista previa. `rutina.html` la enseña a quien no tiene Lode. En Android y computadora «Agregar a mi Lode» abre la app (`#rutina=CÓDIGO`); en iPhone Safari guarda aparte de la app instalada, así que copia el link y explica dónde pegarlo (Entrenar → «Agregar con un link» → «Pegar y agregar», de un toque). Viajan nombre, días, ejercicios, series, reps y superseries, y los ejercicios propios sin foto; nunca pesos ni historial. `agregarRutinaRecibida`: nunca reemplaza nada, respeta 20 rutinas y no quita el día a otra. El formato lleva versión (`1…`): si cambia, sube el número y sigue leyendo el anterior.
  - Lo que llega en un link es de un desconocido: `MUSCULOS` no hereda nombres (`__proto__: null`), solo entran los ejercicios propios que la rutina usa, y la dirección se limpia al enseñar la rutina, no antes (una recarga por versión nueva no la pierde). Con Lode abierto en dos ventanas, `storage` vuelve a leer rutinas y ejercicios propios.
  - `sw.js` sirve `rutina.html` como página propia. Con una versión anterior guardada, el primer link abre la app o deja esa página en el sitio de la app: `rutina.html` lo detecta por la dirección y lo arregla sola.
  - **Tarjeta al terminar**: `ofrecerTarjeta` la abre una sola vez, justo al terminar el entreno, con «Omitir»; espera a que acabe el festejo de récord, no sale sin series ni si ya se cerró el resumen, y sin conexión no dice nada. `compartir.js` se guarda ahora al instalar.
- v285 (rama `claude/insignia-perfil`, **publicada** el 31 dic 2026 en las dos direcciones; Alejandro pidió corregirlo y publicarlo): «Creador de Lode» sale también en su pestaña Perfil (`#pfCreador`), porque solo estaba en el perfil público y no la encontraba. Los demás usuarios no la ven.
- v284 (rama `claude/lanzamiento`, **publicada** el 31 dic 2026 en las dos direcciones con el permiso de Alejandro, junto con la página de presentación): en el perfil público de `alejandro_mendoza`, junto al rango, un texto pequeño y gris «Creador de Lode» (`.pl-creador`), visible para todos. Pedido suyo (31 dic 2026): poco llamativo y solo en su perfil. Sale por el @usuario (`CREADOR`), que el servidor tiene reservado (`RESERVADOS`); no cambia el worker. Trae también:
  - **Nutrición** (pedido suyo, 31 dic 2026): `platoHoy` (el borde del plato es la meta y cada comida ocupa su parte), `pintarDiasNutri` (7 o 30 días contra la meta con 10 % de margen; un día sin anotar sale vacío, nunca como cero, y hoy no entra en el promedio) y «Tus metas diarias» sin barras repetidas. Colores validados para daltonismo; pasarse de la meta nunca sale en rojo ni pide compensar.
  - **Inicio**: el nombre se forma en ~1,3 s (antes 2,6): sonido y letras se preparan durante la bienvenida y el ADN se pausa al entrar (`pausar()`).
  - **«Mi gimnasio»** explicado en pasos para quien entrena, para el entrenador y para el alta; `lode.entrenador.guia` recuerda que ya vio la guía. Quien entrena a otros y no tiene gimnasio pide su panel por WhatsApp a Alejandro.
  - **Tarjetas para compartir** para todos (`COMPARTIR_PARA_TODOS = true`).
- v283 (rama `claude/coach-gratis`, **publicada** el 30 dic 2026 en las dos direcciones con el permiso de Alejandro): **coach en vivo que te conoce** (gratis, sin IA). `coachSabe()` (junto a `coachVivo`, `index.html`) suma mensajes con datos que ya guarda la app: récord de peso o de reps antes de hacer la serie (mismas reglas que `recalcPR`: solo series efectivas y con una anterior; nunca en calentamiento), descanso real entre series (la diferencia de `fecha` entre series guardadas menos ~30 s de la propia serie) con caída de reps, 2+ series al fallo en básicos pesados, series del grupo muscular en los últimos 7 días o días sin entrenarlo (no si ya se entrenó hoy), y la tendencia de la fuerza estimada (Epley) en las últimas sesiones de 90 días. Orden en pantalla: «Hoy:», aviso de serie ascendente, hasta 2 de `coachSabe`, y lo de `analizar`; 5 como mucho. `variar()` elige la frase con una huella de sesión y ejercicio (no parpadea al repintar). Revisión aparte hecha (11 de 12 arreglos; quedó sin cachear `todos` por ejercicio: aceptable con miles de series). Probado con un arnés en node; falta verlo en un iPhone.
- v282 (rama `claude/arreglos-revision`, **sin publicar**: espera el permiso de Alejandro): **arreglos de la revisión aparte** de v276–v281 (dos subagentes revisores sin contexto, 30 dic 2026; Gemini gratis ya no existe: Google lo cerró el 17 jul 2026, y la regla de Alejandro es una revisión aparte antes de cada publicación).
  - **Cambiar el código con la respuesta perdida**: el nuevo se guarda antes en `pp.codigoPend`. `resolverCodigoPend()` devuelve `si` (el nuevo sirve: se adopta y `K_CTA` pasa a la huella nueva), `no` (el nuevo no sirve y el viejo sí), `ninguno` o `duda` (sin señal, 429, 5xx: no toca nada). `cambiarCodigo` no genera otro mientras haya uno pendiente; solo un «no» claro del servidor (JSON con `error` que no sea «código no válido») olvida el pendiente. `sincronizarPerfil` solo suelta el perfil con «código no válido» si el código no cambió mientras tanto y `resolverCodigoPend` dice `ninguno` (o no hay pendiente). Se comprueba al abrir. La petición espera 90 s.
  - **Respaldo encendido solo (v278)**: sin base, en `pp:publico`, `pp:mapa` y `pp:records` gana lo más privado (`false`); lo demás sigue como antes (manda la cuenta). `multiAuto`: 1 = encendido solo y falta la primera comprobación (si la cuenta ya tenía datos y este teléfono nunca tuvo base, se apaga otra vez: lo había apagado antes de v278), 2 = comprobado, 3 = nació encendido (perfil nuevo o traído de copia).
  - **Tercera revisión**: `apiPerfil` pone `err.status`; solo un 4xx distinto de 401 cuenta como rechazo del cambio de código. El pendiente se resuelve también tras un 401 en `ctaSincronizar`, con `online` y al volver a la app, y viaja en la copia en archivo (`perfilPublico.codigoPend`, que se prueba primero al restaurar). Encender a mano o la Mudanza pasan `multiAuto` 1 → 2. «Lo más privado gana» también cuando la clave no estaba en la base. Si la combinación cambia la privacidad, se vuelve a publicar el perfil; al restaurar, el perfil se publica después de combinar. El resumen del entreno ya no bloquea el respaldo (`entrenando()`), y al terminar se respalda.
  - **Menos descargas**: `ctaSincronizar` no pide nada durante un entreno (sincroniza al tocar «Volver»), ni durante 30 min si los datos no cabían (`CTA.noCabe`, se borra al cambiar algo); `ctaT` vuelve a 0; los GET de `/perfil/datos` y `/perfil/crear` esperan 90 s; `tocaCopia` vuelve a recordar la copia si el respaldo falla o lleva 14 días sin subir.
  - **Service worker**: tras fallar la descarga completa de un video no se reintenta en 10 min (`falloVideo`); `enMemoria` se borra si falla.
  - **Términos**: el marco de `legal.html` va con `sandbox` sin scripts y sin el enlace «← Volver a LODE» (abría otra app dentro del marco).
  - **Fallos**: `err_boot` si el código principal empezó (`window.__lodeMain`) pero se rompió antes de contar fallos (respeta `lode.uso.no`); se ignoran «señal muy débil» y «Algo falló (NNN)».
  - Pendientes que no se tocaron (decisión de Alejandro u otro hilo): la llave del respaldo sale del mismo código que se manda en cada petición (S1), los apuntes de entrenadores escritos antes de v276 ahora los ve el miembro (S2), apagar el respaldo no borra la copia del servidor (S3), textos de legal.html que prometen de más (respaldo «solo en tu teléfono», «el servidor no puede leer»), falta el interruptor `usoActivo` en el HTML.
- v281 (rama `claude/fallos`, **publicada** el 30 dic 2026 en las dos direcciones con el permiso de Alejandro, encima de la v280): **enterarte de los fallos** (mejora 6). Un `<script>` antes del principal recoge `error` (no los de imágenes o videos) y `unhandledrejection` en `window.__lodeFallos`; `anotarFallo` (tras `usoEv`) los cuenta en las estadísticas anónimas como evento `err_<versión>_<archivo><línea>` (i = página, e = ejercicio3d, m = mapa3d, o = otro, 3 letras para otros .js; promesas: `err_<v>_q_<huella>`), una vez por apertura y 8 como mucho, ignorando los de red y los de reproducción (`FALLO_IGNORAR`). **No cambia el worker**: `/uso` ya acepta esos nombres. El texto del error solo se guarda en el teléfono (`lode.fallos.v1`, 15). A la persona le sale una vez «Algo no salió bien…» (no para promesas). Administrador → «Fallos en los teléfonos» (veces · teléfonos · código) y los textos de este teléfono; los `err_` no se mezclan con «Uso de funciones». Con el código, Claude encuentra la línea exacta de esa versión. Probado en jsdom.
  - **Medida de la apertura** (primer paso de la mejora 3): al terminar el script principal se mandan `abre_vista_NN` (desde que se toca el icono hasta el primer cuadro de Inicio, en cuartos de segundo) y `abre_js_NN` (lo que tarda el script principal, en décimas), solo en aperturas de verdad (`navigate`/`reload`, con la app a la vista). Administrador → «¿Cuánto tarda en abrir?» da la mediana y el 90 % por iPhone y por el resto. El contenedor de Claude no puede bajar el Chromium de Playwright (`PLAYWRIGHT_DOWNLOAD_HOST` bloqueado), así que la mejora 3 se decide con estas medidas de los teléfonos reales.
- v280 (rama `claude/terminos-privacidad`, **publicada** el 30 dic 2026 con el permiso de Alejandro): **términos y aviso de privacidad**. `legal.html` (los dos documentos, con espacios entre corchetes para el correo, el domicilio y la fecha que llena Alejandro) y `legal-aceptar.js`: la primera vez que se abre la app, también para quien ya la usaba, sale «Antes de empezar» con los dos enlaces y «Aceptar y continuar»; se guarda en `lode.legal.v1` con `VERSION_LEGAL` y no vuelve a salir. Si los textos cambian de forma importante, sube `VERSION_LEGAL` y se pide otra vez. Los enlaces abren `legal.html` en un marco dentro de la app (con «← Volver»), y también desde Perfil → «Términos y privacidad», junto a la versión. `sw.js` guarda `legal.html` y la sirve aunque no haya internet (sin la excepción, la app se abría dentro del marco). Decisión de Alejandro (30 dic 2026): sin opciones aparte; aceptar cubre estadísticas y datos de salud. Si el aviso cambia lo que la app guarda, actualiza `legal.html`.
- v279 (rama `claude/primera-apertura`, **publicada** el 30 dic 2026 en las dos direcciones con el permiso de Alejandro): **primera apertura más ligera** (mejora 2). Al instalar ya no se bajan `./` (era la misma página que `./index.html`, 308 KB gzip de más) ni los 6 videos de récord (1,6 MB; se guardan la primera vez que salen y mientras se ve su póster). Los videos `pieVideo` y `liqVideo` (~2,7 MB) van con `preload="none"` y sin `src` hasta que están a 400 px de verse (`cargarVideo`). En el service worker, un video sin copia se baja **una sola vez** completo y los trozos se sirven desde ella (`bajandoVideo`); antes se pedía por trozos y, a la vez, entero. En la primera apertura, `prepararAvatares` espera a que el service worker termine de guardar la app antes de bajar el 3D. Probado: service worker en `vm` (dos peticiones de trozos a la vez → una descarga) y app en jsdom (videos sin `src` hasta verse, sin errores).
- v278 (rama `claude/respaldo-automatico`, **publicada** el 30 dic 2026 en las dos direcciones con el permiso de Alejandro): **respaldo automático** (mejora 1 de la lista para lanzar; Alejandro dijo que sí a encenderlo por defecto el 30 dic 2026). Es la misma «cuenta en varios dispositivos» de la v253 (`pp.multi`, cifrada con el código), ahora encendida sola: al crear el perfil y al traerlo de un archivo (`multi: true, multiAuto: 1`), y una vez al abrir en los perfiles que ya existían (`!pp.multiNo && !pp.multiAuto && !pp.espera`). Si la persona la apaga a mano queda `pp.multiNo` y no se vuelve a encender sola. Perfil público y la caja «Copia de seguridad» (`#copiaExplica`, `#copiaUltima`) dicen «se respaldan solos · último respaldo hace…» y se repintan al terminar cada `ctaSincronizar`. El aviso de copia tras los entrenos, para quien no tiene perfil, añade «Crear mi cuenta» (`irCrearCuenta`). No cambia el worker. Probado en jsdom con servidor simulado: perfil viejo se enciende y sube, apagado a mano no, perfil nuevo nace encendido y sube.
- v277 (rama `claude/mejoras-chicas-2`, **sin publicar**: espera el permiso de Alejandro): mejoras 4, 5 y 8 de la lista para lanzar. **No se recarga mientras se edita**: si llega una versión nueva y hay un campo con el foco o algo abierto (`ABIERTOS`: rutina, comida, editar perfil, hojas, teclado…), sale «Hay una versión nueva · Actualizar» y si no se toca entra al salir de la app (nunca con entreno en curso). **Señal débil**: `apiPerfil` corta a los 20 s (40 s con cuerpo; `opc.espera`, 90 s en `/perfil/datos`), el error lleva `red: true` y búsqueda, perfiles y seguidores muestran «Reintentar»; «Perfil guardado ✓» ya no sale si `sincronizarPerfil` falló (devuelve `true`/`false`). **Dirección de siempre sin archivos de trabajo**: se quitó `.nojekyll` y `_config.yml` excluye `CLAUDE.md`, `README.md`, `3d/`, `servidor/`, `undefined/` y el vcf (siguen en el repo; ningún archivo tiene cabecera `---` ni empieza por `_`, así que Jekyll los copia igual; comprobado con `jekyll build --safe`). Si se añade un archivo que empiece por `_` o con cabecera `---`, Jekyll lo trataría distinto. La dirección nueva no necesita `_config.yml`.
- v276: **arreglos de seguridad** tras la revisión del 30 dic 2026 (Alejandro aprobó los riesgos 1, 2, 4 y 5; el 3, perfil público de entrada y búsqueda por nombre, se queda como está por decisión suya). La app está en `gh-pages`; **el worker se desplegó el 30 dic 2026 junto con los parches de la auditoría** (ver «Servidor»).
  - **Cambiar el código** (Perfil público → Código de recuperación → «Cambiar mi código»): ruta `POST /perfil/codigo` `{ nuevo, datos?, base? }`. El código nuevo se crea en el teléfono para cifrar con él la cuenta (`ctaLlaveDeCodigo`); el worker cambia `token` y `cuentas` en un solo lote condicionado (los dos o ninguno). Sin fila en `cuentas` solo cambia el token. Con fila y sin `datos` responde `cuenta: true` (la app pide encender «Usar mi cuenta en otros dispositivos»). Los otros dispositivos reciben 401 y dejan la sesión con un aviso.
  - **Creador**: `POST /config`, `GET` y `POST /perfil/moderar` piden además `X-Clave-Creador` (`sinClaveCreador`). La app la manda desde `claveAdm()`; sin clave, el catálogo queda pendiente y se publica al escribirla en Administrador. `/perfil/u` del creador ya no abre perfiles privados (solo ocultos que sean públicos).
  - **Perfil privado**: la app no sube foto grande, portada, cifras ni medios; el worker además los guarda vacíos si `publico === false` (se quedan nombre y foto pequeña, para su gimnasio y sus avisos). Al volver a público se marca `portadaPend`.
  - **Gimnasios**: `/gym/mio` devuelve `nota` y «Mi gimnasio» la muestra al usuario («Apuntes del equipo sobre ti»); a un dueño no lo quita nadie desde el panel.
  - Menores: `texto()` quita invisibles y caracteres que voltean el texto; cuerpos leídos con su tamaño real; `nosniff` en los medios.
  - Pruebas: worker con `node:sqlite` como D1 (35/35) y app en jsdom (cambiar código con cuenta en varios dispositivos y perfil privado, 10/10). Sin navegador real en el contenedor.
  - **Orden al publicar**: desplegar el worker y publicar la app juntos (la app vieja del creador no manda la clave: su catálogo quedaría pendiente hasta actualizar).
- v275 (en la rama, **sin publicar**: espera el permiso de Alejandro): **candado de seguridad (CSP)**, tras una auditoría pedida por Alejandro. No cambia nada visible ni el comportamiento.
  - Auditoría completa (worker, app y service worker): sin agujeros graves. SQL parametrizado, auth con hash en tiempo constante, el código de recuperación solo como SHA-256, todo el pintado con `textContent`, sin `eval`, CORS con lista blanca, el SW solo responde al propio origen, enlaces con `noopener`, el código solo viaja al worker, IA apagada y sin claves embebidas.
  - **CSP**: `<meta http-equiv="Content-Security-Policy">` al inicio de `<head>` en `index.html`. Permite lo que la app necesita (`'unsafe-inline'`/`'unsafe-eval'`/`'wasm-unsafe-eval'` porque el JS va en línea y el 3D usa WebAssembly; `blob:`/`data:` para fotos, videos y workers del 3D). El valor está en `connect-src` (solo el worker de LODE y `api.anthropic.com`), `object-src 'none'`, `base-uri 'self'` y `form-action 'self'`: aunque se colara un texto malicioso, no podría exfiltrar datos ni inyectar `<base>`/plugins. Como usa `'self'` y hosts absolutos iguales, sirve igual en las dos direcciones.
  - Comprobado (navegador simulado, computadora y teléfono): cero violaciones de CSP, cero `pageerror`, y el 3D del entreno en vivo (meshopt/WASM), el mapa corporal 3D, los videos y las 5 pestañas funcionan idénticos a la v274. `clickjacking` no se puede blindar en GitHub Pages (no deja cabeceras ni `frame-ancestors` en meta); riesgo bajo porque la app no tiene acciones de un clic sensibles.
  - Pendiente opcional (necesita desplegar el worker, con permiso): filtrar en `texto()` del worker los caracteres invisibles/bidi de nombres y bio (spoofing visual), y leer el cuerpo con tamaño real en vez de fiarse de Content-Length.
- v274 (publicada con permiso de Alejandro el 30 dic 2026 en las dos direcciones): **animaciones de la computadora**.
  - Recuadro que brincaba: en `pulido.js` la entrada movía el bloque fuera del borde, el observador lo daba por «salido» y la repetía sin fin. Ahora un bloque solo vuelve a entrar si salió DEL TODO (`ioSale`, con margen) y nunca mientras se anima (`_entrando`). En computadora la entrada es la del teléfono (subir y aparecer) y lo que espera lleva `.por-entrar` (invisible).
  - Gráficas: `alEntrar(nodo, T, entra, sale)` en `index.html` sustituye a los observadores sueltos (ola, neón, volumen, frecuencia, rango): arranca al verse la parte T y solo se reinicia al salir del todo. Úsalo para cualquier animación nueva que dependa del desplazamiento.
  - Mientras se desliza (`html.desplazando`), en computadora solo se detienen los adornos sin fin; en teléfono sigue parándose todo.
  - El metal de Inicio ondula con el ratón como con el dedo; `escritorio.js` limpia también las hojas de estilo que se añaden después cuando Windows pide menos movimiento.
- v273 (publicada con permiso de Alejandro el 30 dic 2026 en las dos direcciones): **computadora ordenada y más fluidez**.
  - Computadora: bloque «ORDEN (v273…)» al final de `escritorio.css`, que manda sobre las composiciones asimétricas de v253. Regla: todo dentro del mismo margen, nada encima de nada, lo que va junto mide igual y lo que se lee seguido va en fila. Si cambian las posiciones de `#progTiles`, hay que cambiar también `CAJAS`/`W0`/`H0` de `seisLuces` en `index.html`. `#editarPerfil .panel` ya no es `sticky` (se montaba encima del siguiente).
  - Fluidez: el «vigía» de `pulido.js` pausa videos y animaciones que no se ven (clase `lejos`, aviso `lode-vista`); lo que se dibuja con canvas espera mientras existe `html.desplazando`; los avatares de Inicio se preparan por partes y solo sin dedos en pantalla (`turno3d`); el mapa se monta sin desplazamiento; Gráficas solo se rehace si cambia el **ancho** de la ventana. No midas (`getBoundingClientRect`, `getTotalLength`) en cada cuadro ni en `scroll`.
  - `mapa3d.js` se pide con `VERSION_MAPA + 'b'`: cámbiale la letra si editas ese archivo, así no se vuelven a bajar los `.bin`.
- v272 (publicada con permiso de Alejandro el 30 dic 2026 en las dos direcciones): **«Mi gimnasio» para todos** (`GYM_PARA_TODOS = true`). El enlace o QR `?gym=CÓDIGO` abre la pantalla después de la bienvenida; sin cuenta, explica cómo crearla y recuerda el código (`lode.gym-pendiente`).
- v271 (rama `claude/avatar4-prueba`, publicada con permiso de Alejandro el 30 dic 2026 en las dos direcciones; worker desplegado ese mismo día con su permiso; EN PRUEBA, solo el creador): **gimnasios y entrenadores** (pedido de Alejandro). `entrenador.js` (se carga al abrirlo; vive en su propio shadow root) tiene tres pantallas: `abrir` (panel del dueño o entrenador: Hoy, Usuarios, Asistencia, Informe y la ficha de cada persona), `miembro` («Mi gimnasio»: qué se comparte, aceptar, salir) y `admin` (alta de gimnasios). Se entra por Perfil → Administrador → «Gimnasios y entrenadores»; los dos «Ejemplo» usan personas inventadas y no llaman al servidor.
  - Interruptor: `GYM_PARA_TODOS` en `index.html` (`true` desde la v272). Con `true`, «Mi gimnasio» aparece en el Perfil de todos y funcionan los enlaces `?gym=CÓDIGO`. Las rutas `/gym/*` ya están en el servidor, con sus 3 tablas (`gimnasios`, `gym_equipo`, `gym_miembros`). Primer gimnasio: «Gimnasio de prueba», con `alejandro_mendoza` como dueño (creado por la API de D1 a petición suya).
  - Privacidad: sin aceptar no se envía nada. `datosGym()` manda solo entrenos de 180 días, rutinas y objetivo; nunca peso corporal, comidas, fotos ni el código de recuperación. Al salir o borrar el perfil se borra todo, notas incluidas. Cada petición del panel comprueba que quien pregunta es del equipo de ESE gimnasio; el creador tampoco ve los datos.
  - Estados (`analizar`): ausente (10 días o más), bajó el ritmo (últimos 14 días ≤ 60 % de los 28 anteriores), sin progreso (2 ejercicios o más sin subir en 4 semanas, y más que los que mejoran), viene poco (< 60 % de su meta), nuevo, al día. La meta son los días asignados en sus rutinas (3 si no hay).
- v270 (rama `claude/avatar4-prueba`, publicada con permiso de Alejandro el 29 dic 2026 en las dos direcciones): el avatar del entreno en vivo aparece casi al instante (pedido de Alejandro: tardaba demasiado). Antes no se bajaba ni se montaba nada hasta tocar «Comenzar rutina de hoy». Ahora `prepararAvatares()` (`index.html`), al terminar de cargar la app, guarda en la caché de medios el motor, el avatar de la persona, su `.corr.bin` y su mapa corporal; y con Inicio quieto y sin gestos, `montarPremotor3d()` deja la escena montada en `#e3dEscenario`, oculta (1×1 px) y **en pausa** (`premotor3d`), con el primer ejercicio de la rutina de hoy y los sombreadores compilados sin parar la pantalla. `pintar3d()` la toma con `tomarPremotor3d()` si es la del avatar elegido. Al volver a Inicio sin entreno en curso se prepara otra vez. No se adelanta nada con ahorro de datos o 2G; con 2 GB de memoria o menos, solo los archivos. En `sw.js`, `modelo3d()` baja una sola vez lo que se pide dos veces a la vez. El motor, los avatares y las animaciones no cambian. Medido sin tarjeta gráfica, a tamaño iPhone y 8 Mbps: del toque al avatar a la vista, de ~4,5 s a ~1,2 s (0,26 s son la espera del botón y 0,45 s el fundido). Con mala señal la primera vez sigue dependiendo de la descarga (~2,7 MB). Falta medirlo en un iPhone real.
- **Página de descarga con capturas** (publicada con permiso de Alejandro el 27 dic 2026 en las dos direcciones; no sube la versión de la app: `instalar.html` va siempre por internet). En iPhone con Safari, «Instalar LODE» abre 4 pasos con las capturas que tomó Alejandro (`assets/instalar/iphone-1…4.webp`, 780 × 1109, recortadas del espacio vacío y sin metadatos). Se pasan de lado porque al bajar la página Safari encoge su barra y se esconde el botón del paso 1. Lista `FOTOS` en `instalar.html`: texto, descripción y nota opcional; `conFotos` dice cuál usar. En Android con Chrome, otros 4 pasos con las capturas que tomó él (`android-1…4.webp`), solo si el navegador no ofrece la instalación de un toque (`beforeinstallprompt`), que sigue teniendo prioridad. iPad, Chrome de iPhone, Samsung Internet, Firefox, navegadores dentro de otras apps y computadora siguen con los pasos escritos. Al publicar, copiar también `assets/instalar/` a la dirección nueva.
- v269 (rama `claude/avatar4-prueba`, publicada con permiso de Alejandro el 27 dic 2026 en las dos direcciones): el aviso de mudanza solo se cierra con la X, y su botón «Descargar la LODE nueva» lleva siempre (teléfono y computadora) a la página de descarga `instalar.html?app`, nunca a la app en el navegador (pedido de Alejandro: desorienta). Lo que fallaba: en iPhone, lo que se abre desde una app instalada también dice `navigator.standalone` (WebKit 268643), así que `instalar.html` creía estar instalada y saltaba a la app. Ahora no salta si se llegó por un enlace (`?app` o `document.referrer` de otra dirección); en esa ventana de iPhone la guía pide primero abrir Safari con la brújula. En el teléfono ya no existe el enlace «Abrir LODE en el navegador»; en computadora sí («Usar LODE en este navegador»), porque algunos navegadores no instalan. Falta verlo en un iPhone real.
- v268 (rama `claude/avatar4-prueba`, publicada con permiso de Alejandro: el 24 dic 2026 en la dirección de siempre y el 27 dic 2026 en la nueva): recuadro de pesos discreto y transparente en computadora, número de peso siempre completo, y aviso de mudanza a la dirección nueva (ver «v268» en la sección 4).
- v267 (rama `claude/avatar4-prueba`, publicada el 23 dic 2026 con permiso de Alejandro): mapa corporal con color propio, elegido en Gráficas, y con lo trabajado bien separado de lo que no (ver «v267» en la sección 4).
- v266 (publicada el 23 dic 2026 con permiso de Alejandro; rama `claude/avatar4-prueba`): avatares nuevos, gimnasio y caminata **para todos** (pedido de Alejandro). Fuera el avatar anterior, su motor, su crédito y el interruptor de administrador. Motor más ligero. Además, fotos y videos públicos que no se veían (ver «Medios del perfil público» en la sección 4) y mapa corporal con cuerpos 3D nuevos (ver «Mapa corporal 3D»). Ver «v266» en la sección 4.
- v265 (publicada; rama `claude/portada-negra`): en el perfil público, la foto o el video de fondo se funde a negro desde donde empieza la foto de perfil (`--pl-fundido`), sin los brillos de color que dejaban un corte recto.
- v264 (publicada el 23 dic 2026 con permiso de Alejandro): «Nombre y apellido» (`#uNombre`, editar perfil) sale vacío, sin nombre de ejemplo (pedido de Alejandro). En «Editar perfil», el recuadro «Perfil público» va justo debajo del registro (nombre, usuario y Guardar); género, objetivo, descanso y avisos pasan a su propio recuadro, después. En computadora son dos columnas (`.ep-col`). «Acerca de» pasa a ser una línea plegada, «Créditos» (`.ep-creditos`).
- v263 (publicada): peso y ⚙ de la animación mucho más pequeños y discretos; la técnica sin fondo oscuro; «Toca las placas» sale una sola vez por equipo.
- v262 (publicada): gimnasio con más de 30 máquinas distintas (solo el creador), **cualquier peso es posible** (placa o disco a medida), botón «Peso personalizado» y sin el aviso rojo (para todos). Ver «v262» en la sección 4.
- v261 (publicada): caminata natural (captura de movimiento), media vuelta al cambiar de ejercicio en pleno camino, hombros, codos y glúteos sin deformarse, cuerpo con sus músculos definidos y cada cabeza muscular iluminada, y el gimnasio siempre de fondo. **Solo para el creador** (ver «v261» en la sección 4).
- v260 (rama `claude/avatar4-prueba`): avatares nuevos (hombre y mujer), gimnasio 3D con caminata entre ejercicios y equipo rediseñado, **solo para el creador** (ver «v260» en la sección 4).
- v259 (rama `claude/segundo-almacen`): lo que no cabe en localStorage va a IndexedDB (`RESP`, base `lode-respaldo`) y se recupera al abrir, antes de sincronizar.
- v258 (rama `claude/proteger-entrenos`): freno en la sincronización (`ctaPerdidos`): si a un dispositivo le faltan de golpe todos los datos de un tipo, o más del 30 % (10 o más), no se propaga como borrado; se recupera del otro lado.
- v257: los tres recuadros de Inicio vuelven a ser iguales y alineados en teléfono y computadora (se conserva el título legible).
- v256 (rama `claude/pc-vistas`): en computadora las 4 vistas previas (`.e3d-tira`) van centradas bajo la píldora del descanso; `margenes3d()` baja el avatar.
- v255 (rama `claude/telefono-1`): diseño de teléfono aprobado por Alejandro (`telefono.css`, condición contraria a la de `escritorio.css`): menos cajas, un solo estilo de título, azul y plata en Gráficas. `pulido.js`: el conteo de cifras lee números en español.
- v254 (rama `claude/peso-3d`): el peso del entreno en vivo se cambia tocando el equipo en la animación («EL PESO SE CAMBIA EN LA ANIMACIÓN» en `index.html`: `abrirPeso`, `cerrarPeso`, `cambiarPeso`, `px`; capa `#pesoVivo`; clase `body.peso3d`). La cámara y la pila numerada están en `3d/src/pesos.js` (API `motor3d.peso`). Barra, mancuernas y discos: recuadro flotante con el teclado propio; polea y máquinas: se elige la placa. Las filas ya no tienen campo de peso (`.serie-peso` es texto). Al fusionar la rama del avatar hay que recompilar `ejercicio3d.js` con `pesos.js` incluido.
- v253 (rama `claude/escritorio-2`): computadora por escenas (`escritorio.css`), `escritorio.js` nuevo (en `<head>`: mantiene las animaciones aunque Windows pida «reducir movimiento», con botón para quitarlas al pie de Perfil; barras de píldoras que se deslizan con rueda, arrastre y flechas) e inicio de sesión con usuario y código de recuperación. La cuenta se sincroniza entre dispositivos (sección «CUENTA EN VARIOS DISPOSITIVOS» de `index.html`): bloque cifrado en el dispositivo con una llave derivada del código, combinación de tres vías y ruta `/perfil/datos` (tabla `cuentas`) en el worker. Worker desplegado el 22 dic 2026. Se enciende en el teléfono en Editar perfil → «Usar mi cuenta en otros dispositivos».
- `VERSION_APP` en `index.html` (ahora `'v289'`);
- `APP` en `sw.js` (`'lode-app-v289'`).

Si cambia el motor 3D, sube el sufijo de `cargarModulo3d()` en `index.html` (ahora `m289`; también en `ejercicio3d.js`, y en `K_NIVEL3D` si cambia el rendimiento). Si cambian los GLB o los `.corr.bin`, sube `VERSION_AVATARES` (ahora `'261'`). Si cambian `mapa3d.js` o los cuerpos del mapa, sube `VERSION_MAPA` (ahora `'267'`). Con el mismo `?v=`, el teléfono no vuelve a bajarlos.

### Flujo de trabajo
1. `git fetch` y comprobar `HEAD..origin/gh-pages` antes de hacer commit: otra sesión puede haber publicado.
2. Rama `claude/<tema>` desde `gh-pages`, PR contra `gh-pages`.
3. **El PR solo se fusiona con permiso explícito de Alejandro.**

### Compilar el 3D
```bash
cd 3d && npm install && npm run build
```
Eso escribe `../ejercicio3d-v2.js` con esbuild (`ejercicio3d.js` es un puente escrito a mano: no se compila). En el contenedor de Claude, `npm i` dentro del repo puede estar bloqueado: instala las dependencias en el scratchpad y compila con el mismo comando de esbuild desde `3d/`, con `NODE_PATH=<scratchpad>/node_modules`.

### Pruebas
- **Herramienta:** Playwright con el Chromium preinstalado.
- **Servidor local:** se sirve el repo con un servidor local o con un `route` de Playwright que sirva los archivos.
- **Nunca se tocan datos reales del servidor:** en las pruebas, `https://lode-avisos.alexitomendoza1808.workers.dev/**` se simula siempre con `route`.
- **Qué comprobar:**
  - cero `pageerror`;
  - capturas a tamaño iPhone;
  - que la carga inicial no crezca.

### Servidor
El despliegue es con Wrangler y lo autoriza Alejandro explícitamente.

| Secreto | Dónde vive |
|---|---|
| Token de Cloudflare | Solo en el secreto de red del entorno |
| Clave privada VAPID | Solo como secreto del worker; nunca en el repo |
| `CLAVE_CREADOR` | Secreto del worker; la usa el panel de estadísticas |

## 3. Sistema 3D

Lee también `3d/LEEME.md` y `3d/avatar/README.md`.

**Avatares** (para todos desde la v266)
- Hombre: a partir de «Anatomy study 2.0 Basemesh Human Male Body» de varvarwork. Mujer: a partir de un modelo de ren752 (Sketchfab, CC BY 4.0). Cómo se hacen: `3d/avatar/v251/TRASPASO.md`.
- El avatar anterior («Male Anatomy» de leofinearts) se retiró en la v266; está en el historial de git.

**Cambiar de avatar**
1. Pon un GLB o FBX con rig estándar de Mixamo y escribe su ruta en `3d/avatar/avatar.config.json` → `fuente`. Ese archivo también define:
   - el nombre de cada hueso;
   - el centro del puño y el cierre de los dedos (`mano`);
   - el short y la piel;
   - el límite de triángulos y de textura;
   - el crédito.
2. Corre `3d/avatar/rehacer.sh`. Usa Blender headless (`bpy`) y `@gltf-transform/cli`, y genera:
   - el GLB que diga `salida`: la malla con los músculos pintados, comprimida con meshopt y texturas WebP;
   - `clips.glb`.
3. Las zonas de músculo se describen en `3d/avatar/musculos.config.json` en coordenadas del cuerpo, no en metros. Son los 21 ids de `MUSCULOS`. `3d/avatar/preparar.py` las vuelve a pintar sobre cualquier malla.

**Animaciones (procedurales)**
- No salen de mocap: cada ejercicio es una «spec» en `3d/src/familias/*.js` (piernas, pecho, espalda, hombros, brazos y abdomen).
- Cada spec define:
  - `cuerpo(p)`: pelvis, inclinación y curva de la espalda;
  - `manos(p)`: agarres;
  - `piernas(p)`: pies y polo de rodilla (con `pie.punta` se doblan los dedos del pie);
  - `tempo`, `props`, `partes`, `rom` y `vistas`.
- `p` va de 0 a 1 en el recorrido.
- `3d/src/biblioteca.js` tiene las herramientas comunes: `brazoFK`, `brazoHacia`, `claves`, `caderaRod`, `noAtravesarMuslos`, `conPila`…
- `3d/src/rig.js` lo aplica a cualquier rig de Mixamo con IK analítico de dos huesos y `ejeEstable`, que evita giros bruscos cuando el polo se alinea con el hueso.
- El tronco del avatar viene ~2,4° girado: los ejercicios simétricos tumbados o boca abajo llevan `giro: -2.4` en `cuerpo(p)` para nivelar los hombros.
- `main.js` hornea cada clip en un `AnimationClip` con al menos 40 poses por segundo.
- `3d/src/registro.js` asigna a cada ejercicio del catálogo su clip, su código de equipo y su peso de demostración.
- Los clips de Mixamo de `clips.glb` quedan como reserva.

**Equipo procedural y peso real** (`3d/src/equipo.js` + `calcularCarga` en `index.html`)
- El número de la fila es siempre el TOTAL:

| Equipo | Qué significa el total |
|---|---|
| Barra | Barra incluida: 20 kg, o 45 lb en libras |
| Smith | Solo discos |
| Mancuernas | La suma de las dos; a una mano, la de esa mancuerna |
| Pila | Lo que marca el pin |
| Corporal | Lastre |

- **Ningún peso es imposible (v262, pedido de Alejandro).** Se carga con lo de siempre y lo que falta va en una pieza a medida; no hay avisos de «no cuadra»:
  - barra, Smith y máquinas de discos: `mejoresDiscos` busca la combinación por lado más cercana sin pasarse y con menos discos, y se añade un disco de acero con el resto. Menos que la barra = «Barra de 30 lb»;
  - pila: las placas enteras se encienden y la siguiente es una placa clara más fina con el resto (53 lb con placas de 10 = 5 placas y una de 3). Si el peso no cabe en 20 placas, cada placa sube a la medida siguiente (`pasoDe`);
  - mancuernas: si no es un múltiplo de 2,5 lb o 0,5 kg por mano, un disco pequeño en cada punta;
  - disco suelto y kettlebell: del peso exacto.
- **Inventario por defecto:**
  - kg: 25, 20, 15, 10, 5, 2,5 y 1,25;
  - lb: 45, 35, 25, 10, 5 y 2,5.
- **Discos personalizados:** hasta 8 por unidad, de 0,1 a 100.
- **Ajustes de discos:** estilo negro, IWF o goma.
- **Pila:** paso de placa configurable y pin en la placa correcta.
- **Mancuernas:** el tamaño es proporcional al peso.
- **Poleas:** el cable se recalcula en cada cuadro desde la roldana hasta el maneral.
- Los discos van en `InstancedMesh` y entran o salen con una animación.

**Revisión automática** (`3d/preview/revisar.cjs`; córrela después de cada cambio en animaciones)
- Uso: `node 3d/preview/revisar.cjs salida.json`, con `SOLO=clip1,clip2` o `GRUPO=pecho`. Necesita la app servida en `URL` (por defecto `http://localhost:8765`).
- Comprueba:
  - agarres;
  - rangos articulares (`rom`);
  - colisiones y penetración de equipo y muebles;
  - barra por la cara;
  - pies en el suelo;
  - cable que atraviesa el cuerpo;
  - saltos de un fotograma, en 360 muestras. Hay tres tipos: ida y vuelta, paso imposible (más de 8 m/s) y pico. Las partes con `userData.periodico` se ignoran.

**Vistas previas para Alejandro**
- `node 3d/preview/grabar.cjs <carpeta> 12 1` graba MP4, GIF y hoja de contacto de cada ejercicio en 4 vistas: lado, frente, atrás y arriba.
- La galería de revisión es un artifact privado de Claude: «Revisión 3D LODE · ronda 4» (https://claude.ai/artifact/Y9DjpvT5DekW1mTpGifBKX), con numeración 1–174 y una nota por ejercicio corregido.

**Créditos** (en la app: Editar perfil → «Créditos», línea plegada al final; obligatorios mientras se usen esos modelos): hombre de varvarwork y mujer de ren752 (Sketchfab), CC BY 4.0, modificados. El crédito está en `avatar.config.json` → `credito`.

## 4. Estado actual (v268, 24 dic 2026)

**v268 (`claude/avatar4-prueba`): recuadro de pesos y aviso de mudanza.** **Publicada con permiso de Alejandro: el 24 dic 2026 en la dirección de siempre y el 27 dic 2026 en la nueva.**
- **Recuadro de pesos en computadora** (`escritorio.css`, bloque v268; pedido de Alejandro): más pequeño (252 px), pegado a la esquina inferior derecha, cristal transparente **sin difuminar** (`backdrop-filter: brightness() saturate()`, nunca `blur`). El teclado usa el mismo cristal y queda justo debajo.
- **Número completo** (computadora y teléfono): el campo tenía un ancho fijo y cortaba «52,62» o «102,62». Ahora mide lo que mide su número: una copia invisible (`#pvCopia`, `.pv-copia`) da el ancho y el campo se pone encima. La copia se actualiza en `detallePeso()`.
- **Mudanza** (`index.html`, «MUDANZA A LA DIRECCIÓN NUEVA»): el mismo código sirve en las dos direcciones y decide por el dominio (`esDireccionVieja()`, `esDireccionNueva()`).
  - **En la de siempre:** ventana `#mudanza` al entrar (nunca con un entreno en curso). Desde la v269 **solo se cierra con la X** (pedido de Alejandro: la quitaba sin querer al tocar la pantalla), sin «Ahora no», sin tocar fuera y sin Escape; vuelve a los 3 días y tarjeta fija en Perfil (`#mudTarjeta`). Pasos: guardar los datos en la cuenta (enciende `pp.multi` y no da el paso por bueno hasta que `ctaSincronizar()` confirma), copiar el código y abrir la nueva. Quien no tiene perfil público guarda una copia en archivo. No se puede abrir la nueva sin haber guardado antes. «Ya veo mis datos en la nueva» apaga las notificaciones de esta y no borra nada. Estado en `lode.mudanza`.
  - **En la nueva:** tarjeta «¿Ya usabas LODE?» en Inicio (`#yaUsaba`, solo sin perfil, sin registros y sin entreno en curso) → ventana de ingreso, que ahora también restaura una copia.
  - Ensayado de punta a punta con servidor simulado: con cuenta, sin cuenta, sin red a la mitad, teléfono y computadora. Alejandro hizo la mudanza en su iPhone el 27 dic 2026 y funcionó.


**v267 (`claude/avatar4-prueba`): color propio del mapa corporal y músculos que se distinguen.** **Publicada el 23 dic 2026 con permiso de Alejandro.**
- **Qué pasaba** (Alejandro, con celeste): no se veía qué estaba trabajado. La luz se sumaba al gris del cuerpo, y además cada músculo alumbraba a sus vecinos: uno sin trabajar llegaba a cambiar tanto como uno trabajado pocos días.
- **Ahora** (`mapa3d.js`): en lo trabajado, la luz del estudio también toma su color (`tono`), así no se mezcla con el gris; lo no trabajado se queda gris, sin recibir nada. El cuerpo es algo más oscuro cuando hay músculos encendidos (`piel`). Los días se notan en la intensidad, pero lo trabajado un solo día ya se ve encendido (`si`).
- **Bordes:** `bordes()` los suaviza por vértice, porque el desplegado tiene una costura en mitad del pecho y ahí salía un corte ondulado.
- La ropa deja ver algo más de luz (`uTe` 0,055; 0,12 al tocar): si no, unos glúteos trabajados no se notaban bajo el short.
- **Color propio:** botón «Color del avatar» (`#mapaColor`, `controlColorMapa()`) debajo del mapa de Gráficas: 12 muestras, uno libre y «Usar el color de mi perfil». Se guarda en `ajustes.mapaColor` (viaja con la cuenta). **No toca los colores del perfil público** (`pp.tema`), y cambiar esos ya no cambia el mapa si se eligió uno. Sin elegir, sigue el color principal del perfil.
- En el perfil público viaja como `musculos.color_r/g/b` (`colorMapaDe()`): el servidor ya lo admite, sin desplegar nada, y las apps anteriores lo ignoran.
- `mapa_*_luz3.webp` (mapa en 2D) trae tres imágenes y sustituye a `_luz.webp`, que traía dos; `mapa2d` hace el mismo ajuste. **Estas imágenes van en la caché de medios sin `?v=`: si cambia su formato, hay que cambiarles el nombre**, porque el teléfono conserva la anterior. Si se cambia la luz en `mapa3d.js`, correr `fotos.cjs`.
- Medido (diferencia de color ΔE, 14 colores): turquesa con pocos días, de 11 a 19; luz colada a un músculo apagado, de 10 a 1 (de 7–19 a 0,6–1,3 según el color). Tocar un músculo con la CPU 4 veces más lenta: de 221 a 14 ms.
- Comprobado: iPhone 390 y 320, computadora 1366, hombre y mujer, sin WebGL, sin conexión, con «reducir movimiento», sin perfil público, y el color pasando por `limpiarDatos` del worker. Sin medir en un iPhone de verdad.

**v266 (`claude/avatar4-prueba`): los avatares nuevos, para todos.** **Publicada el 23 dic 2026 con permiso de Alejandro.**
- `avatar3d()` = lo elegido en ⚙ (`ajustes.v3d.avatar`) o, sin elegir, el género del perfil (`tratoUsuario()`: femenino → mujer; lo demás → hombre). Si cambia el género, `revisarAvatar3d()` monta el otro y repinta las vistas previas. Ya no existe `nuevo3d()` ni su interruptor.
- **Cambio de ejercicio sin tirones:** con la CPU 4 veces más lenta tardaba 0,6–1,3 s y ahora 0,2–0,45 s. `rig.js` pone al día cada hueso una vez (antes recorría el esqueleto entero por cada hueso), `viaje.js` solo mide el suelo por donde busca el camino y `main.js` hornea la animación nueva a pedazos durante la caminata (`horno`, `accionDe`). Las poses guardan la última fase pedida: tras hornear hay que volver a pedir la de reposo.
- **Calidad automática** (`medir` en `main.js`): los 3 peores cuadros de cada ventana no cuentan; baja más rápido; nivel 6 nuevo (resolución 0,55); si sube y no aguanta, tarda más en volver a probar. El nivel se guarda en `lode.nivel3d` (`op.nivel`, `op.alNivel`).
- **`sw.js`**: el 3D va en la caché de medios con su `?v=`: actualizar la app ya no obliga a bajarlo otra vez.
- **Vistas previas del catálogo**: esperan a que el gimnasio esté puesto (la primera salía con el fondo punteado) y se descartan si se cambia de avatar a medio pintar; carpeta `261b-<avatar>` (`carpetaPrevias`).
- Comprobado: 173/173 animaciones con cada avatar, poses iguales a las de la v265 (1,3 mm como mucho), app como usuario normal y como creador, y paso de la v265 a la v266 con y sin conexión. Sin medir en teléfonos antiguos de verdad.
- Primera descarga del 3D: ~1,9 MB (antes ~0,75 MB), una sola vez.

**v263 (`claude/avatar4-prueba`): interfaz más limpia sobre el avatar.** **Publicada el 23 dic 2026 con permiso de Alejandro.**
- **Peso (`.e3d-etiqueta`) y ⚙ (`.e3d-aj-btn`)**: 20 y 24 px de alto (antes 38), letra gris pequeña y fondo tenue, sin cristal ni borde. La zona que se toca es mayor de lo que se ve: un borde transparente de 10 px (`background: … padding-box`). Por eso `margenes3d()` descuenta `clientTop`.
- **Técnica (`.e3d-tecnica`)**: solo el texto flotante, sin el degradado negro de detrás. No volver a ponerlo.
- **«Toca las placas / la barra / los discos / el disco / la mancuerna»** (`#pesoPista`, `moverPista`, `guardarPista` en `index.html`): sale **una sola vez por tipo de equipo**. Se quita para siempre al abrir el peso, de cualquier forma. Si no se toca, se queda en ese ejercicio de ese entreno y no sale en los siguientes. Se guarda en `lode.pistaPeso` (`1` = usada; `sesión|ejercicio` = dónde salió, tras 2,5 s a la vista). Quien ya la había usado tres veces (`lode.pesoTocado`, hasta la v262) no la vuelve a ver.
- Los motores 3D no cambiaron.


**v262 (`claude/avatar4-prueba`): gimnasio variado y pesos exactos.** **Publicada el 23 dic 2026 con permiso de Alejandro.**
- **Gimnasio** (`3d/src/gimnasio.js`, solo con los avatares nuevos): 29 máquinas nuevas (Smith, prensa, hack, extensión y curl de piernas, abductora, aductora, predicador, contractora, remos, glúteo, escaladora, bici…) repartidas por las cuatro paredes (`REPARTO`), para que desde cualquier vista se vean equipos distintos. Mismo estilo oscuro y mismo coste (53.500 triángulos).
- **Pesos exactos** (para todos): `calcularCarga` devuelve `extra` (lo que va en la pieza a medida) y `paso` (peso de cada placa). Regla completa en la sección 3.
- **«Peso personalizado»** (`#pvOtro`, `pesoPersonalizado()`): solo sale al cambiar el peso. En poleas y máquinas abre el teclado («Elegir en las placas» vuelve); en lo demás el teclado ya está y empieza de cero. Vale coma o punto y dos decimales.
- **Fuera el aviso rojo** (`#e3dAviso`), en todas partes.
- Lo anotado en libras vuelve tal cual al historial (`aLibras`): antes se redondeaba a media libra.

**v266 · Medios del perfil público** (fotos difuminadas en «Atletas», fotos de mala calidad y video de fondo que se quedaba en el primer fotograma)
- **Causa:** D1 devuelve los BLOB como un array de números y `new Response(array)` los manda como texto («255,216,255…»). Ningún medio subido (`foto`, `tarjeta`, `video`) se podía abrir desde la v211: quien tenía fondo propio salía con la mini difuminada; quien no, con la foto de 420 px del perfil; y el video no arrancaba. Las pruebas con `route` devolvían archivos buenos y no lo veían.
- **Servidor** (`leerMedio` en `servidor/worker.js`): pide el BLOB en hexadecimal por trozos de 400 000 bytes y responde los bytes de verdad. **Desplegado el 23 dic 2026 con permiso de Alejandro.**
- **App** (`bytesDeMedio`, `bajarMedio`, `fotoLux`): recompone lo que llega como texto, así que funciona con el servidor viejo y con el nuevo (desplegado el 23 dic 2026). Si no hay manera de bajar la foto, la mini sale sin difuminar.
- El video se pinta una sola vez (antes podían quedar dos), arranca con el primer toque si el iPhone no deja que empiece solo (ahorro de batería) y, si quedó sin subir porque se cerró la app, se sube a los 15 s de volver a abrirla. Un video que no se pudo preparar no se reintenta en 6 h (`pp.medVF`).
- Las fotos elegidas antes de la v226 están guardadas a 480 px: en Editar perfil, `#fotoPequena` avisa a su dueño para que la elija otra vez.
- **Cómo probarlo:** el worker de verdad en local con `miniflare@4` (D1 incluido) y perfiles inventados; el `route` de Playwright reenvía ahí las peticiones. Simular a mano las respuestas de medios no detecta este fallo.
- Comprobado con el servidor viejo y el nuevo: iPhone 390 y 320, computadora 1366, sin permiso de reproducción automática, sin red para los medios, y el recorrido completo (elegir foto y video, cerrar a medias, reabrir, verlo desde otra cuenta). Sin probar en un iPhone de verdad.

**v266 · Mapa corporal 3D** (pedido de Alejandro con dos imágenes de referencia: hombre y mujer)
- Solo en dos sitios: Gráficas y perfil público. **Los avatares y animaciones del entreno en vivo no se tocan** (lo pidió así).
- `mapaCorporal(cont, datos, maxDias, { cuerpo, color, propio })` en `index.html`; el dibujo, en `mapa3d.js` (WebGL propio, sin three). Detalle y cómo rehacer los cuerpos: `3d/mapa/LEEME.md`.
- **Cuerpo:** en Gráficas, el mismo género que el avatar (`avatar3d()`); en el perfil público, el de su dueño (`musculos.cuerpo_m = 1` si es mujer; quien no haya actualizado sale como hombre). Ropa negra lisa, sin el logo de la referencia.
- **Postura y forma** (corrección de Alejandro): los dos de pie y rectos, con la cabeza sobre los hombros, **nunca encorvados**; la mujer con cintura, caderas, pecho y piernas de mujer. Se ajusta en `3d/mapa/forma_h.py` y `forma_m.py`; los bordes de la ropa, en `ropa.py`.
- **Luz, no pintura** (corrección de Alejandro): el volumen, las sombras y los surcos del músculo siempre se ven; el color es luz, más fuerte en los cantos y en las crestas, nunca una mancha plana. La ropa casi no toma color (`uTe`). Desde la v267, además, tiene que distinguirse de un vistazo lo trabajado de lo que no.
- **Color:** cada músculo se enciende según los días y suelta un halo pequeño, en el color elegido para el mapa o, si no, el principal del perfil (`colorUsuario()`; en el perfil público, el de su dueño). Sin color elegido, el rojo de LODE. Con blanco o gris el cuerpo se oscurece más, si no no se distingue. La leyenda «Menos / Más días» y el título en computadora también usan ese color (antes, verde).
- Se gira con el dedo (en horizontal; en vertical la página sigue deslizándose). Al tocar un músculo se destaca y sale su etiqueta (`.mapa-rot`).
- **Carga:** nada al abrir la app. Al acercarse al mapa se bajan ~700 KB, una sola vez; mientras, se ve la imagen del cuerpo. Sin WebGL o sin conexión, el mismo mapa en 2D (`mapa2d`). Ya no existe la figura vectorial antigua.
- 30 imágenes por segundo en reposo; se para fuera de pantalla o con la app oculta.
- `mapa-base2.webp`, `mapa-verde3.webp` y `mapa-zonas3.png` solo quedan para versiones guardadas (v265 o anterior).
- Comprobado: iPhone 390 y 320, computadora 1366, hombre y mujer, diez colores (también blanco, amarillo y morado muy oscuro), sin WebGL, sin conexión y con «reducir movimiento». Sin medir en un iPhone de verdad.

**v261 (`claude/avatar4-prueba`): cuerpo, músculos y caminata de los avatares nuevos** (solo para el creador hasta la v266). Detalle en `3d/avatar/v251/TRASPASO.md`.
- **Caminata** (`3d/src/marcha.js`): el paso sale de capturas de movimiento reales (CMU, crédito en «Créditos»). Si se cambia de ejercicio mientras camina, el avatar se da la vuelta y va a la máquina nueva desde donde está, las veces que haga falta.
- **Articulaciones** (`3d/src/correctivos.js` + `assets/3d/avatar_*.corr.bin`): formas correctivas de hombros, codos, cadera y glúteos según la postura; el hombro sube con el brazo (`biblioteca.js`, `alza`).
- **Músculos** (`3d/src/materiales.js`): pintura anatómica propia dentro de cada GLB. El músculo trabajado se enciende con sus cabezas, fibras y tendones; el resto del cuerpo queda en gris liso: **nunca se dibujan ahí las divisiones** (Alejandro: parecían venas o grietas), la musculatura se lee solo por su forma con sombra suave. La tela sigue negra.
- **Gimnasio** siempre visible, también durante el ejercicio.
- El avatar de siempre (`ejercicio3d.js`, los demás usuarios) no cambia.
- Comprobado: 174/174 con los dos avatares, 346 caminatas y 100 cambios a mitad de camino sin errores. **Publicada el 22 dic 2026 con permiso de Alejandro** (solo la ve el creador).

**v260 (`claude/avatar4-prueba`): avatares nuevos y gimnasio 3D, en prueba para el creador.** Detalle y herramientas en `3d/avatar/v251/TRASPASO.md`.
- Hasta la v265 solo los veía el creador, con un interruptor; desde la v266 son para todos.
- Avatar: ⚙ de la vista 3D → «Avatar: Hombre / Mujer» (`ajustes.v3d.avatar`; por defecto, el sexo del perfil). También cambia las vistas previas del catálogo (`carpetaPrevias()`).
- **Caminata** (`3d/src/viaje.js`, `3d/src/gimnasio.js`; opción `viaje: true` del motor): al cambiar de ejercicio en el entreno en vivo, el avatar suelta el equipo, se levanta, camina por un gimnasio equipado y se acomoda en la máquina nueva en unos 5 s (entre 4,3 y 6,8 s según la distancia). Se puede interrumpir con otro cambio, y tocar el peso durante el camino la termina al momento. Sin caminata si el sistema pide «reducir movimiento».
- **Equipo rediseñado** (`equipo.js`, `diseno.js`, `agarres.js`): barra, discos, mancuernas, bancos, racks, prensas, poleas y cada maneral.

**v252 (`claude/escritorio`): diseño de computadora.** (v247–v251 son números usados por la rama del avatar, `claude/avatar4-prueba`.)
- `escritorio.css` se carga solo con `(min-width: 960px) and (hover: hover) and (pointer: fine)`; la misma condición es `PC` en `index.html`. El celular no cambia.
- Sin `color-mix`, anidado ni `:has` en esa hoja: Windows 7 se queda en Chrome 109. Al final hay un `@supports not` con los colores de rango sin mezclar; si cambian en `index.html` o `estilo-glass.css`, hay que actualizarlo ahí.
- Entreno en vivo: escena a pantalla completa y las series pasan por encima al bajar (`--k`, como en el celular); teclado numérico a la derecha y también teclado físico.
- Entreno, Gráficas y Nutrición: el líquido va delante del título y las píldoras a todo el ancho, una por fila.
- `inter-pc.woff2`: letra Inter para Windows, que no tiene SF Pro.
- Corregido también en el celular: «Crear rutina» y «Crear ejercicio» se abrían aplastadas (`.desliza` del botón pisaba a `.hoja-caja.desliza`).


**v246 (mismo PR que v245, `claude/ajustes-bajo-series`): final del estudio y kg / lb**
- Orden bajo las series: Ajustes de ejercicio → Coach en vivo → Historial → la nota «Toca el número de una serie…» (Alejandro lo eligió así). En `montarEstudio`, `estHistorial` se añade a `#estInfo` después del coach.
- Se ocultan «Siguiente →» y la flecha ← (`#estInfo .vivo-nav`): se cambia de ejercicio con la lista de arriba y se termina con «Fin». Los botones siguen en el DOM.
- «Cargar la rutina recomendada…» solo sale sin rutinas guardadas: `textoBtnEjemplos()` (llamada en cada `renderRutinas`) pone `hidden` con `rutinas.length > 0`; si las borra todas, vuelve. Se quitó del aviso «Si cambias de objetivo… puedes cargar la de ese objetivo».
- Inicio: se eliminó la sección «Planes personalizados» (contacto de Alejandro: WhatsApp, Llamar, Guardar contacto). `alejandro-mendoza.vcf` sigue en el repo sin enlace.
- Nuevo `.pers` (estilos al final de `estilo-glass.css`, lógica junto a los botones `.cp-btn`): botón chico y discreto (píldora con borde punteado) «Crear rutina personalizada» bajo «Mis rutinas» (`#persRutina`, donde estaba la rutina recomendada) y «Crear plan de nutrición personalizado» en Nutrición (`#persNutri`, al final de `.nutri-layout`). Al tocarlo aparece debajo «Contactar» en verde WhatsApp con el mismo enlace `wa.me/526591028510` y el mensaje de siempre («vengo de la app LODE…»).
- Perfil público: el fondo (foto o video) se funde de verdad a negro: `-webkit-mask-image` en `.pl-media` sobre sus últimos 64 px (curva de 6 paradas, sin escalón) y fondo transparente sobre el negro de `.pl`. Se quitaron el reflejo (`-webkit-box-reflect`), el desenfoque `.pl-difu` y el oscurecido de abajo de `.pl-velo` de v244: en el iPhone se notaba el corte.
- Inicio: «Comenzar rutina de hoy» (`#btnInicioHoy`) se oculta si hoy ya hay alguna serie guardada (`registros` con `diaClave(fecha)` de hoy, la misma regla que las frases «hecho» de `frasePara`).
- Progreso → Frecuencia por músculo en 3D (referencia de Alejandro; bloque «v246 · Frecuencia por músculo en 3D» al final de `estilo-glass.css`): nuevo marcado `.f3-fila` (nombre + muestra de color | eje | `.f3-barra`) y eje de abajo `.f3-eje` (10 marcas, 0 · mitad · máximo en días). Cápsulas pegadas una sobre otra, punta redonda con brillo, luz arriba y sombra abajo; color por fila: azul arriba → rojo abajo, interpolado en OKLCH (`colorDe(idx / (n − 1))`, paleta `PAL` de 9 paradas que pasa por violeta y magenta). Vacía: bola del color de su fila en el eje. El ancho lo anima el mismo bucle `llenar` (`--p`) al entrar en pantalla. Título: «FRECUENCIA» solo contorno blanco y «POR MÚSCULO» blanco (`.f3-tit`). Ya no hay línea de referencia (2 veces por semana); sigue en el tooltip.
- kg / lb: cada texto centrado en su mitad (estaban pegados a la derecha): botones `flex` centrados, `padding: 0`, `text-indent: .08em` para compensar el `letter-spacing`.

**v245 (PR `claude/ajustes-bajo-series`): «Ajustes de ejercicio» bajo las series**
- En `montarEstudio`, `#vivoAjustes` (el botón que despliega Reemplazar, Superserie, Quitar ejercicio y Descartar entreno) se mueve a `#estRegistro`, justo debajo de las series y de «+ Serie / − Serie / + Ejercicio» (antes iba en `#estInfo`).
- Se quitó el recuadro «Siguiente» (`#estSiguiente`) del estudio: ya no se mueve a `#estInfo` y en CSS va `display: none`.
- Con la animación 3D visible se ocultan `.como-fila` / `.vista-previa` del slot (ficha antigua que podía asomar).
- Ojo en pruebas: si el servidor local muere, el 3D no carga y se ve la ficha antigua; no es un fallo de la app.

**v244 (PR `claude/juego-azul`): perfil público, entreno en vivo y juego**
- Juego: el botón «Empezar» de la invitación es azul (`.jg-inv .jg-b.pri` en `juego.js`). Los demás botones principales del juego siguen verdes.
- Perfil público (`.pl-media`, `.pl-velo`, `.pl-difu`): la foto o el video de fondo se ve completo en su franja 16:9 y se funde en negro por debajo de ella, en 66 px detrás de la foto de perfil y las cifras (que no se movieron). Debajo de la franja va un reflejo de la imagen (`-webkit-box-reflect`, sirve también para video) difuminado con `backdrop-filter`, así no se ve el corte. Los brillos de color del tema van en `.pl-velo::after`.
- Entreno en vivo (bloque «v244» al final de `estilo-glass.css`):
  - El lienzo 3D llega hasta el final de la pantalla (`--ext` = `100lvh` menos el alto de la escena; `.est-slot { bottom: -ext }`) y se quitó el difuminado oscuro (`.est-velo`): el piso sigue detrás de la lista y las series. La etiqueta del peso, ⚙ y la técnica suben `--ext` para quedarse en su sitio, y `margenes3d` mide el margen de abajo desde el final del lienzo, así el avatar queda igual. Con el teclado `--ext` es 0. Fondo de la página `#121316`, el mismo del ambiente 3D.
  - Motor (`3d/src/main.js`): la niebla sigue a la cámara (`fog.near = max(5.5, r + 2.2)`, `far = max(12, r + 8.7)`); con el lienzo más alto la cámara se aleja y el avatar se oscurecía. `ejercicio3d.js` recompilado; import con sufijo `m244`.
  - La lista de ejercicios (`#vivoChips`) va justo encima de las series (dentro de `#estRegistro`), con el nombre completo. Se desliza con imán al centro: al soltarla, el ejercicio que queda en el centro pasa a ser el actual (`chipsDeslizables`, solo si lo movió el dedo). Tocar uno también lo abre.
  - Se quitaron arriba el nombre del ejercicio, las flechas (`#estAnt`, `#estSig`) y los botones de lista y reemplazar (`#estLista`, `#estCambiar`; reemplazar sigue en «Ajustes de ejercicio»). Solo queda el contador «1 / 6» en la esquina.
  - kg / lb en horizontal: píldora azul (`.unidad-sel::before`) que se desliza con rebote (`:has(#uniLb[aria-pressed=true])`). Cuenta como margen de arriba en `margenes3d`, no de la derecha.
  - ⚙ abre los ajustes de la vista 3D a pantalla completa (`abrirPanel3d`/`cerrarPanel3d`): el panel pasa a `<body>` mientras está abierto (fuera de las capas del estudio), recuadro flotante de cristal que se desliza por dentro, ✕ arriba a la izquierda (también Escape), y la página no se mueve detrás (`html.panel3d-abierto`).
  - `margenes3d`: `ve()` usa `getClientRects()` porque la barra es `fixed` (no tiene `offsetParent`).


**v243 (PR `claude/barra-vivo-v243`): barra del entreno en vivo y vistas del avatar** (captura de Alejandro; estilos al final de `estilo-glass.css`)
- Sin la palabra «Entreno»: solo el tiempo total a la izquierda (`.crono-total`). «Descanso» va encima de su cronómetro, en rojo oscuro (`#c8202f`) mientras corre. Al terminar dice **«Descanso terminado»** (antes «¡Ya!») en rojo neón (`#ff1f3d`, brillo que late) y se oculta la etiqueta.
- −15 / +15 cuadrados de bordes redondeados (40 × 36, radio 11); ✕ redonda de 28 px; «Fin» píldora pequeña de 28 px con el mismo rojo.
- Todo lo de la barra centrado en la misma línea (`align-items: center`, botones con `place-items: center`).
- Las 4 vistas (`.e3d-mini`): 80 × 72, muy redondeadas y con todo el contorno difuminado: máscara PNG hecha una vez con la sombra de un canvas (`mascaraVistas()` → variable `--mask-vista`; `ctx.filter` no existe en Safari viejo). La elegida brilla en blanco (`::before`). La tira mide 78 px: nombre y botones bajan a `env + 148px`, técnica a `env + 196px`.
- **Todo flota en el ambiente del avatar** (bloque «v243 · ENTRENO EN VIVO» al final de `estilo-glass.css`): la escena es `sticky` (top 0) y series, botones e información pasan por encima (`z-index: 8`). Al bajar, `estScroll()` pone `--k` (0 → 1 en media escena): la escena se atenúa (`.est-slot::after`) y técnica, vistas, nombre y botones de la escena se desvanecen con `filter: opacity()` (no `opacity`, para que `margenes3d` no los dé por ocultos y el avatar no se reencuadre); con `est-cubierta` dejan de recibir toques. La barra (`#estArriba`) salió de la escena (la escena sticky es su propio contexto de apilado) y es `position: fixed`; con `est-bajado` un velo fijo detrás de ella desvanece lo que sube. Con el teclado abierto la escena va encima (`z-index: 9`) sin atenuar. En el estudio no se ve el video de las ondas del pie (`.inicio-pie`).
- **Cristal líquido** en todos los botones y recuadros del entreno en vivo y del teclado (número de serie, reps, peso, ✓, ✕, + Serie, − Serie, + Ejercicio, Siguiente, lista de ejercicios, kg/lb, iconos, cajas, coach): degradado casi transparente y cantos iluminados, como las letras de la bienvenida. `backdrop-filter` solo en los pocos que van sobre la escena (iconos, kg/lb, ⚙, etiqueta del peso); en las series no, por rendimiento.
- Colores: el verde y el amarillo pasan a azul (`--v-azul: 77,140,255`; ✓, «Hecha», «+ Ejercicio», «Siguiente», ejercicio activo, kg/lb, técnica, pasos del teclado) y rojo (`--v-rojo`; ✕, aviso de discos).


**v242 (PR `claude/estudio-avatar-completo`): en el entreno en vivo el avatar se ve siempre completo** (Alejandro: cabeza bajo la barra en los ejercicios de pie, banca recortada)
- Motor 3D (`3d/src/main.js`): `margenes(arriba, abajo, der)` en px. El encuadre automático usa solo el rectángulo libre (`altoLibre`, `aspectoLibre`; `encuadre(v, aspecto, out, fh)` con margen 0,9) y `setViewOffset` centra la escena en ese hueco (izquierda: técnica con `reservar`; derecha: botones). `ejercicio3d.js` recompilado; import con sufijo `m242`.
- `index.html`: `margenes3d()` mide lo que tapa la interfaz dentro de `#estEscena`: barra, vistas y nombre arriba; etiqueta del peso y ⚙ abajo; `#estLado` a la derecha; el teclado si está abierto. Se llama con `reservar3d()` (sustituye a `motor3d.reservar`), con un ResizeObserver de la escena y al cambiar el tamaño de la ventana.
- Orden nuevo: la escena empieza en el borde de arriba de la pantalla (`margin-top: -env(safe-area-inset-top)`, `body.estudio .wrap { padding-top: 0 }`), alto `env + 64svh` (mín. 470 px). Barra en `env + 4px`, las 4 vistas (`.e3d-tira`) en `env + 62px`, nombre y botones en `env + 130px`, técnica desde `env + 178px`. Con el teclado abierto (`tc-abierto`): se ocultan vistas, nombre y ⚙, y la escena mide `min(env + 44svh, 100svh − 400px)`.
- Barra (`estilo-glass.css`, al final): cristal líquido transparente como el nombre «Lode» de la bienvenida. Degradado casi transparente, `backdrop-filter: brightness(1.45) contrast(1.12) saturate(1.3)` sin desenfoque, canto superior iluminado (1,6 px) y canto inferior tenue (1,3 px), píldora completa. «Fin» con el mismo cristal.


**v241 (PR `claude/logo-con-o`): el logo dice «Lode» con O** (las letras tenían forma de «u»: «Lude»)
- `logo-letras-o.webp` (máscara del título de Inicio en `inicio-hero.js` y del nombre de cristal de la bienvenida en `estilo-glass.css`) y `logo-lode-o.webp` (logo con el puño: cabecera e `instalar.html`): la «u» se cambió por una «O» circular de 153 × 153 px (mismo alto que la «e», trazo de 19,5 px); para que quepa redonda, «d» y «e» (y el puño) se corrieron 24 px a la derecha con el mismo hueco entre letras: las imágenes miden 605 × 202 y 984 × 237 (`aspect-ratio: 605 / 202` en `.bv-nombre`, `width="984"` en los `<img>`). Nombres nuevos para que la caché de medios (`lode-medios-v1`, no se renueva por versión) no siga sirviendo la imagen vieja; las viejas se dejan en el repo para versiones guardadas.


**v240 (PR `claude/inicio-entreno-curso`): Inicio con un entreno en curso** (captura de Alejandro: «Ver mis rutinas» tapaba el título)
- Con entreno en curso se oculta «Ver mis rutinas» (`btnInicioRutinas.hidden = !!a` en la pintura de Inicio; «Comenzar rutina de hoy» ya se ocultaba) y el título «Lude» se ve completo.
- Recuadro `.v-activa` más compacto (padding 14 px, texto «nombre · N series guardadas» en 2 líneas como máximo).
- El botón «CONTINUAR ENTRENO» se cambió por **«Desliza para continuar»** (`#deslizaReanudar`, CSS en `estilo-glass.css`): perilla roja que empuja sola cada 2,6 s, brillo que recorre el texto, flechas que se encienden en secuencia y rastro rojo que sigue a la perilla. Se abre al soltar pasado el 82 %; antes vuelve con rebote. VoiceOver o teclado (clic sin puntero) abren directo. La acción sigue en el botón oculto `#btnInicioReanudar`.


**v239 (PR `claude/sin-animacion-antigua`): el maniquí antiguo no se ve nunca y todo ejercicio tiene animación 3D** (Alejandro: «la animación antigua no debe de aparecer en ningún momento»)
- `3d/src/main.js`: con `op.avatar` el maniquí no se añade a la escena; mientras baja el avatar no se monta nada (el ejercicio queda `pedido` y se monta al llegar). `ejercicio3d.js` recompilado; su import lleva el sufijo propio `?v=' + VERSION_3D + 'm239'` (`VERSION_3D` sigue en `'215'` para no invalidar avatar ni vistas previas).
- `reg3dDe` → si no hay clip exacto, `regParecido(nombre, eq)`: Jaccard ponderado por rareza de palabras (`PAL_SINON`: inverso↔invertido, pecho→banca, abdominales→crunch…), exige la primera palabra, +0,2 si el equipo es de la misma familia, umbral 0,3. Si nada se parece, la animación del músculo principal (`buscarCatalogo(nombre).p`), mejor con el mismo equipo. Si el equipo difiere, la copia lleva `otroEq` (la carga se calcula con ese equipo). Así también los ejercicios propios tienen 3D.
- `FUSIONADOS`: «Curl invertido con polea» → «Curl inverso con polea».
- **Solo nombres del catálogo** (Alejandro: «tienen que ser los que ya están en el catálogo sí o sí, a menos de que el usuario haya creado su ejercicio»): `nombreDelCatalogo(nombre, eq, idx, min)` da el ejercicio del catálogo (o el propio) para cualquier nombre: exacto → fusión → `equivalenteCatalogo` → el más parecido del catálogo visible (mismas reglas que `regParecido`). `catalogarDatos()` lo aplica a todas las rutinas y al entreno guardado al abrir la app (después de `cargarEjPropios`) y tras datos de la nube (`aplicarDatos`); `guardarRutinas` también, una vez cargados los propios (`PROPIOS_LISTOS`). El editor no deja guardar un nombre fuera del catálogo (`esDelCatalogo`). Al crear un ejercicio propio que ya existe con otro nombre (parecido ≥ 0,75) se ofrece usar el del catálogo. El buscador muestra el del catálogo aunque se escriba distinto (parecido ≥ 0,6). Un nombre sin ningún parecido (p. ej. texto al azar de una importación) se deja y se marca «No está en el catálogo». El historial (registros) no se toca.


**v238 (PR `claude/rutina-hoy`): rutina «LUNES — PECHO + HOMBROS + TRÍCEPS + TRAPECIO» solo para Alejandro** (`rutinaDelCreadorHoy`, clave `lode.rutina-creador-hoy-v238`)
- Se añade una sola vez y solo con `esCreador()`, al principio de la lista y con el día de la semana en que abra la app (sale como «rutina de hoy»). Si la borra, no vuelve.
- Sus nombres → catálogo: Press plano con barra (libre) → Press de banca con barra; Extensión de tríceps en polea → Extensión de tríceps con barra (polea alta); por encima de la cabeza con polea → Tríceps encima de la cabeza (barra); Encogimiento de hombros en polea baja (barra) → Encogimientos con polea baja. Los demás tal cual.

**v237 (PR `claude/3d-para-todos`): el avatar 3D y sus 174 animaciones son para todos; la figura verde antigua se eliminó** (Alejandro: «no quiero que quede ni un solo ejercicio sin animación»)
- `avatarNuevo()` devuelve siempre `true`: avatar real en el entreno en vivo y vistas previas animadas en el catálogo para todos. El registro de animaciones sale solo del módulo 3D (`REG_MOD`); mientras carga, `reg3dDe` devuelve `null` y se repinta al llegar.
- Eliminados: la figura verde esquemática (`POSES`, `PATRONES`, `dibujarComo`…, ~740 líneas), el piloto de 3 ejercicios (`REGISTRO_3D`, `TIPO_3D`), el maniquí, el ajuste «Avatar nuevo en pruebas» (`e3dAvatar`) y los interruptores de Administrador «Ver animaciones 3D (solo yo)» y «Publicar animaciones 3D para todos». `.como` solo muestra la foto de un ejercicio propio; «Mis ejercicios» sin foto lleva la inicial.
- (Hasta v238 los ejercicios propios no tenían animación; desde v239 usan `regParecido`.)

**v236 (PR `claude/estudio-para-todos`): el estudio del entreno en vivo es para todos** (Alejandro lo aprobó el 14 dic 2026)
- `estudioActivo()` devuelve siempre `true`. El 3D nuevo sigue aparte (`avatarNuevo()`, `publico3d`): sin él, el estudio muestra la figura de siempre y el piloto 3D de 3 ejercicios.
- Arreglo: en los ejercicios sin animación 3D (`.escena3d[hidden]`), la figura, la técnica y la carga se encimaban en la escena de altura fija. Ahora la escena crece con su contenido (`.est-escena:has(> .est-slot > .escena3d[hidden])`), todo va en columna bajo el nombre y con el teclado abierto se oculta la técnica. `.est-pie` deja 74 px a la derecha para que la flecha «siguiente» no quede bajo kg/lb.

**v235 (PR `claude/panel-personas-reales`): el panel de actividad cuenta solo personas reales** (Alejandro veía decenas de «teléfonos» sin haber lanzado la app: cada navegador que abre la página contaba)
- App (`/uso`): no se manda nada desde robots y navegadores automáticos (`navigator.webdriver`, lista de agentes de robots, vistas previas de iPhone a 1x). Y solo se manda después de que alguien toque la pantalla o una tecla (`lode.uso.toque`; un evento `toque` por día). Con el perfil del creador se añade el evento `creador`. `toque` y `creador` no salen en «Uso de funciones».
- Panel: `tipoTelefono(d, historial de 120 días)` → `tu` (evento `creador` o este mismo teléfono), `auto` (vista previa @1, zona horaria vacía o UTC/GMT/Etc: servidores, robots y pruebas) o `real` (instalada, alguna función de verdad de `EV_REAL` o 2+ días de uso). Selector «Personas reales» (por defecto) / «+ Tus teléfonos» / «Todo», con un aviso de cuántos hay de cada tipo; en «Todo» cada fila lleva su etiqueta. Sin cambios en el worker.
- Tus otros teléfonos se marcan como «Tú» la próxima vez que abran la app con tu perfil.

**v234 (PR `claude/perfil-publico-todos`): el perfil público y la búsqueda nuevos son para todos** (Alejandro lo aprobó el 13 dic 2026)
- `luxActivo()` devuelve siempre `true`: búsqueda con tarjetas de foto, perfil público v223–v233, «Colores de tu perfil» en Editar perfil y la subida de medios (`subirMediosLux`: tarjeta, foto grande y clip). El editor de recorte nuevo con rotación (v231) también es para todos (`recortar()` → `nuevo = true`).
- El estudio del entreno en vivo y el 3D siguen detrás del interruptor (`estudioActivo()`, `avatarNuevo()`).

**v233 (PR `claude/perfil-color2-brillos`): cada color del tema tiene su papel en todo el perfil, y los brillos del fondo ya no se cortan**
- Sin mitades de un color y de otro (Alejandro no lo quería). **Principal** (`--t1`/`--brasa`): la segunda línea de cada título (`<em>` en `cabeza()`), el contorno de las tarjetas, los puntos, las rayas llenas de los medidores, el ♥ y el tinte del mapa. **Secundario** (`--t2`/`--ambar`): todo el difuminado de fondo, el brillo dentro de las tarjetas y lo discreto: unidades, números 01–04, rayas vacías y aro de los medidores, flecha de los títulos y «LODE ↗».
- Brillos de fondo (`.pl-ed::before`): cubren toda la sección (110 px arriba, 90 px abajo) y cada elipse termina en transparente dentro de la caja, así no hay bordes al desplazarse (antes, una caja de 300 px con degradados que se salían). `seccion()` pone `alt` en secciones alternas para cambiar el brillo de lado.

**v232 (PR `claude/perfil-estilo-eidetic`): perfil público de los cuadros hacia abajo con estilo editorial oscuro** (referencia de Alejandro; la parte de arriba no cambia)
- Secciones `.pl-ed` con título grande y ligero en dos líneas (Montserrat 400, `cabeza()`), texto pequeño al lado y adorno de punto + flecha (`.pl-punto`, `.pl-ed-flecha`); brillo difuso detrás de cada sección con `--t1` y `--t2`.
- Progreso: dos medidores de 48 rayas (`medidor()`, SVG): «Este mes» (días de 30) y «Racha» (semanas, escala de 12 o más); las rayas llenas y sus puntos van en el color del usuario y entran en secuencia. Debajo, dos tarjetas escalonadas de borde fino con punto: Récords (alta, lleva a las marcas) y Volumen total (baja).
- Mejores marcas: tarjetas numeradas 01–04 en dos columnas, con peso en grande, ejercicio y ♥ (en el color del usuario). Logros: tres tarjetas con las gemas. Mapa corporal dentro de una tarjeta, con los músculos teñidos del color principal (`mapaCorporal(..., tinte)` → uniform `uTinte` del shader; sustituido en la v266 por el mapa 3D). Pie: entrenos registrados y «LODE ↗».
- Todo el color sale de las variables del tema (`--t1`, `--t2`, `--brasa`); sin tema, el rojo y azul de LODE. Se quitaron las tarjetas `.pl-mod` de v228–v230.

**v231 (PR `claude/recorte-rotar`): editor de recorte nuevo con rotación** (detrás del interruptor: `recortar()` usa `estudioActivo()`; sin él, el editor de siempre)
- Diseño (`.recorte.rc-nuevo`, estilos al final de `estilo-glass.css`): cristal oscuro con brillos azul y rojo, ventana con esquinas marcadas, barra de zoom propia (lupas y lectura `1.0×`), herramientas «Izquierda / 0° / Derecha» y botones en píldora «Cancelar» (cristal) y «Listo» (blanco). Ya no usa `btn-sec` / `btn-anotar` (el verde lima).
- Rotación en pasos de 90° para la foto de perfil, la foto de fondo y el video de fondo. Al girar se conserva el centro de lo que se veía y el acercamiento, con una animación de 0,3 s.
- El recorte devuelve `rot` (90, 180 o 270) y `x, y, w, h` **en el espacio ya girado** (`nw, nh` siguen siendo los del archivo). `pintarRecorte(ctx, src, nw, nh, r, W, H)` y `ladoRecorte` dibujan la parte girada: los usan `lienzoRecortado` (fotos y portada) y `clipDeVideo` (clip público). `aplicarRecorte` muestra el video de fondo girado con `transform`. El fondo de video guarda `rect.rot`.

**v230 (mismo PR que v228–v229): cuadros cuadrados y colores del perfil público elegidos por cada usuario**
- Los 4 cuadros (`.pl-mod`) son cuadrados exactos (`aspect-ratio: 1`), sin número, sin icono y sin flecha: cifra arriba, título y descripción (máx. 3 líneas) abajo. «Récords» sigue llevando a la lista de récords al tocarlo.
- **Tema de dos colores** (Editar perfil → «Colores de tu perfil», solo con `luxActivo()`): 12 muestras + un color libre (`input type=color`) para el principal (botón Seguir, textos destacados, aro de la foto, corchetes, «marcas») y el secundario (brillos), con vista previa y «Volver a los colores de LODE». Se guarda en `pp.tema = {a, b}` y viaja en `datosPublicos().tema`.
- `ponerTema(nodo, tema)` pone `--t1`/`--t2` (tripletes RGB para `rgba(var(--t1), α)`) y `--brasa`/`--ambar` (textos) en `.pl` y en cada `.lx-card`. `colorLegible(hex, contraste)` sube la luminosidad HSL, conservando tono y saturación, hasta un contraste mínimo sobre negro (3,2 principal, 2,6 secundario, 5,5 textos); así cualquier color se lee aunque no combinen. Sin tema, las variables de la hoja (rojo y azul de LODE) no cambian.
- **Worker**: `limpiarDatos` acepta `tema` (dos `#rrggbb`) y `publicoDe` lo manda en la búsqueda. Desplegado el 12 dic 2026.

**v229 (mismo PR que v228): botón «Seguir» al lado del nombre real**
- En perfiles ajenos, «Seguir / Siguiendo ✓» sale de `.pl-acc` y va en `.pl-fila`, a la derecha del nombre real (`.pl-nomreal`, 1,3 rem; si no cabe, en dos líneas), centrado bajo las 3 cifras de `.pl-cifras` (mismo centro horizontal, ancho fijo de 118 px). El perfil propio sigue con «Editar perfil» y «Subir video» en `.pl-acc`.

**v228 (PR `claude/perfil-cuadros-cristal`): los 4 cuadros del perfil público son tarjetas de cristal** (referencia de Alejandro: tarjetas SENSE/LEARN/ADAPT)
- `.pl-mods` en `verPerfilLux`: cristal oscuro (`backdrop-filter: blur(16px)`) sobre luces rojas y azules difuminadas; cada tarjeta lleva número `01–04`, icono de puntos blancos con un punto amarillo (`#f3e85a`), cifra, título en mayúsculas y una descripción. La flecha redonda solo aparece si la tarjeta hace algo.
- El primer cuadro ya no muestra entrenos (están junto a la foto): es **Récords**, la suma de `d.insignias` peso + reps + ambos, con el desglose; la flecha baja a la lista de récords. Siguen Racha, Este mes y Volumen total.

**v227 (PR `claude/perfil-instagram-v227`): perfil público más simple, estilo Instagram**
- A la derecha de la foto de perfil, texto simple (`.pl-cifras`): entrenos registrados, seguidores y seguidos (estos dos abren las listas). Se quitaron la píldora «días este mes», el botón «Seguidores» y el ··· de al lado, el encabezado «[ estadísticas ] EN CIFRAS» y las celdas de seguidores y siguiendo de la cuadrícula.
- Sin tonos que se vean naranjas: el punto de la píldora de rango de las tarjetas ya no usa el color del rango (Aprendiz y Gladiador son naranjas) sino el rojo de la app con brillo azul; aro de la foto en rojo puro; brillo de la franja azul a la derecha y rojo a la izquierda; fondos negros.

**v226 (PR `claude/tarjetas-foto-v226`, publicado en #31): tarjetas de la búsqueda con la foto de perfil**
- Cada tarjeta es la foto de perfil a todo lo ancho (`img.foto`, `object-position: 50% 28%`), con la mini difuminada debajo mientras carga; solo lleva la píldora de rango, el botón ··· y el nombre. Sin círculo de avatar y sin video (ni el predeterminado ni el del usuario): el fondo y el video predeterminado van solo en la franja de arriba del perfil. Sin vuelo de imagen tarjeta ↔ perfil.
- Nombre: el mismo cristal (máscara `--m`) pero grueso (`800` de `FUENTE_TARJ`, SF Pro en iPhone), grande (17 % del ancho, igual para todos), centrado y apoyado en el borde de abajo (la máscara corta el pie de las letras); relleno esmerilado claro con `backdrop-filter: blur(8px) brightness(1.3)`, como la referencia de Alejandro.
- Foto grande: la foto de perfil local se guarda hasta 900 px y `subirFotoGrande()` la sube como medio `foto` (≤ 155 KB) al sincronizar. **Worker**: nuevo tipo `foto` en `MEDIO` y `GET /perfil/medio/<u>/foto` (cae a `perfiles.foto`). Desplegado el 12 dic 2026.

**v225 (PR `claude/perfil-glass-v225`, publicado en #30): ajustes de Alejandro al perfil público y la búsqueda**
- Tarjetas: el nombre real va en letras de cristal líquido, las mismas capas que el «Lode» de la bienvenida (`.bv-nombre`): el texto se pinta una vez en un canvas (blanco sobre transparente, Montserrat 600) y sirve de máscara (`--m`, `mascaraTexto`) para cuerpo casi transparente con `backdrop-filter: brightness/contrast/saturate`, canto superior, canto inferior y un brillo que pasa solo en la tarjeta centrada (`.lx-card.centrada`). Entra con `lxVidrioEntra`. Todos los nombres al mismo tamaño (`tamanoNombreLux`, 9 % del ancho de la tarjeta); si nombre y apellido no caben, solo el nombre. Ya no hay canvas `.lx-nom` con contornos.
- Perfil: arriba el `@usuario` en blanco (`ponerUsuarioBarra`); el nombre real debajo de la foto (`.pl-nomreal`). Fondo negro liso: sin la retícula de rayas (`.pl-ret`, `.pl-cuerpo::before`) ni los brillos naranjas del cuerpo.
- Paleta del perfil y la búsqueda: rojo de la app (`--brasa: #ff2d3d`) con toques de azul (`--ambar: #8fb4ff`, brillos `rgba(29,77,255,…)`) en lugar del naranja.
- Portada pública: `repararPortada()` (en `sincronizarPerfil`) la rehace una vez desde el fondo guardado en el teléfono si no salió de ese fondo (`pp.portadaDe` ≠ `fondoLocal.t`). Alejandro tenía foto de fondo y los demás veían el video predeterminado porque el servidor no tenía su portada.

**v224 (PR `claude/perfil-franja-v224`, publicado en #29): el fondo del perfil público es una franja horizontal arriba**
- `.pl-hero` mide 16:9 del ancho (máx. 640 px) más la zona segura de arriba; `.pl-media` empieza bajo la zona segura, así una foto o video horizontal se ve completo de arriba y de los lados. Antes ocupaba `min(66svh, 560px)` y se difuminaba hasta media pantalla.
- El difuminado solo cubre el último cuarto de la franja (`.pl-difu` 24 %, `.pl-velo` transparente hasta el 74 %). La foto de perfil (116 px) sigue centrada en el borde inferior de la franja y la píldora «días este mes» pasa a su derecha, debajo del borde.
- El vuelo tarjeta ↔ perfil usa el rectángulo de `.pl-media`.

**v223 (PR `claude/perfil-publico-v223`, publicado en #28): perfil público y búsqueda «lux»** (siguen detrás del interruptor del creador, `luxActivo()`)
- Sin foto ni video de fondo propio (`!(portada || medios.video || medios.tarjeta)`), el perfil y su tarjeta muestran el video predeterminado de LODE: `portada-anim.mp4` con póster `portada-anim.jpg` (`VIDEO_DEF`, `POSTER_DEF`), el mismo que ya usaba el perfil privado sin fondo. En la tarjeta se reproduce solo cuando queda centrada.
- Tarjeta de la búsqueda: foto de perfil (`.lx-av`, la `mini`) abajo a la izquierda y, a su lado, el **nombre real** (`nombreReal`: nombre y primer apellido si cabe a 34 px o más, si no solo el nombre; `@usuario` solo si no hay nombre). Letras de cristal casi transparentes: sombra suave solo por fuera, relleno blanco 6–20 % y canto iluminado (`pintarNombreVidrio(cv, opciones)`); ya no se usa la foto difuminada (efecto mate).
- Perfil: el nombre va grande en la barra superior fija (`ponerNombreBarra`, Unbounded 15–23 px, con el acento de color); se quitaron «[ perfil público ]» y el título repetido del cuerpo. Foto de perfil de 116 px (antes 88) centrada en el borde entre el video y el fondo de la app (`.pl-hero` con `overflow: visible`; `.pl-media` recorta).
- Nitidez: foto pública a 420 px y mini a 144 px (`fotoNitida`, la mejor calidad dentro de los límites del worker: 90 000 y 12 000 caracteres); foto local de perfil a 480 px; tarjeta a 960 px (≤ 150 KB, clave `t2` para volver a subirla una vez); clip de video a 720 px y 1,5 Mbps (clave `w2`). La portada completa entra con fundido sobre la tarjeta al abrir un perfil (`mejorarPoster`) y la foto grande sustituye a la mini cuando ya está decodificada. Las imágenes de las tarjetas aparecen con fundido.
- Sin cambios en el worker.

**Publicado en gh-pages: v222 (rama `claude/fluidez-perfil`): fluidez**
- `fondo-estrias.js`: en reposo el fondo ya no se redibuja (`fpsReposo: 0`; antes 24 cuadros/s sin parar, y cada cuadro obligaba a recalcular el desenfoque de todos los cristales encima). Se mueve al tocar o deslizar, con reloj propio (`tReloj`) para que las luces no salten; lienzo a `dprMax: 1`; quieto con una hoja abierta (`con-hoja`, `recortando`).
- Perfil → «Registro de entrenos»: se pinta solo al abrir el `<details>` y por páginas de 10 (`pintarRegistroPerfil`, `regMostrar`, botón «Ver entrenos anteriores»). Antes era el historial completo en cada visita a Perfil (con 200 entrenos: ~27 000 nodos y ~750 ms; ahora ~30 ms).
- `recalcPR`: por movimiento guarda `peso → máx. reps` en un `Map` en vez de recorrer todas las series anteriores (mismo resultado, comprobado con datos al azar).
- Fondo del perfil: se guarda a 1280 px como máximo (`FONDO_MAX`); los de antes (hasta 1800 px) se reducen una vez al leerlos (`aligerarFondo`, marca `v: 2`).
- `html.desplazando` (puesto por `pulido.js` mientras se desliza cualquier cosa) pausa las animaciones infinitas (`<style id="estilo-fluidez">`).
- Worker: índices (`indicesPerfil`, una vez por isolate), destacados de la búsqueda 30 s en memoria y las consultas de `/perfil/u/` en paralelo. Desplegado el 12 dic 2026.

**Publicado en gh-pages**
- v221 (PR `claude/vivo-toque-neon`): en el entreno en vivo, los recuadros de peso y reps solo se editan con un toque de verdad: el dedo se levanta a menos de 10 px, sin que la página se haya desplazado y en menos de 650 ms (`toqueQuieto`). Deslizar empezando encima de un recuadro ya no abre el teclado propio del estudio, y deslizar fuera de él ya no lo cierra (solo un toque fuera, «Listo» o «Hecha»). En el modo normal (teclado del sistema), un foco que llegue tras deslizar se quita (`focoPorDeslizar`). El recuadro que se edita lleva contorno blanco neón que late (`neonEncender`/`neonApagar`, clases `tc-activo`, `tc-sigue`, `tc-sale`); borde y sombra con `!important` y transición, latido en `filter` porque las animaciones no vencen a `!important`.
- v220 (PR `claude/catalogo-animado`): el catálogo de pantalla completa (#admCat) también es para todos los usuarios en modo solo lectura (botón «Catálogo de ejercicios» en Perfil; `abrirAdmCat('ver')`): rejilla con las mismas vistas previas animadas que el selector cuando `previasActivas()` (el motor de previas ahora acepta otra raíz: `observarPrevias(raiz)`, `previaAbierta()`), y al tocar un ejercicio, sus récords de peso y de repeticiones (`mejoresMovimientos()`, agrupado por `claveMovimiento`, sin calentamientos). El modo administrador muestra lo mismo más fusionar, eliminar y **cambiar el nombre** (`renombrar: { «nombre del código»: «nuevo» }` en la edición del catálogo; `conNombreActual()` da la copia con `n` nuevo y `n0` el del código, que `reg3dDe` y `tecnicaDe` usan para la animación y la técnica; `destinoAdmin()` también sigue los cambios de nombre, así que los datos pasan al nombre nuevo). El worker guarda `renombrar` desde v220 (desplegado el 12 dic 2026).
- v219 (PR `claude/catalogo-admin`, publicado en #24; incluye v218): Perfil → Administrador → «Catálogo de ejercicios», pantalla completa solo para el creador para ver los 174, buscar, filtrar por grupo, **fusionar** cualquiera con otro o **eliminarlo**, y deshacer (separar / restaurar). Los cambios son `{ unir: {origen: destino}, quitar: [...] }`: se guardan en `lode.catalogoAdmin.v1` (pendiente, viaja con su cuenta) y se publican con `POST /config {catalogo}`; todas las apps los reciben en `GET /config` → `lode.catalogoGlobal.v1` (solo local) y los aplican con `aplicarEdicionCatalogo()` dentro de `migrarFusiones()`. `CATALOGO_COMPLETO` es el del código y `CATALOGO`/`CAT_MAP` el visible (se cambian en su sitio). `destinoAdmin()` sigue cadenas A→B→C; al fusionar ejercicios de distinto equipo las series pasan al equipo del que se queda. Eliminar no toca datos (conservan el nombre, sin animación). El worker con la clave `catalogo` lo desplegó Alejandro desde el panel de Cloudflare el 12 dic 2026 (incluye #1 y #2).
- v218 (PR `claude/catalogo-diseno`, publicado en #23): rediseño del catálogo (#hoja) y de las filas del editor. Estilos en `<style id="estilo-catalogo">` tras `pulido.css`. Filtro por las 12 zonas (`ZONAS_CAT`, con color y cuántos hay), cuenta de resultados, buscador con botón de borrar, se listan todos los ejercicios (antes 80). Con vista previa: rejilla de tarjetas 4:3 (cuadros de 160×120, caché `previas3d/<VERSION_3D>-g/`; la imagen solo se pinta mientras la tarjeta se ve). En el iPhone ya no se abre el teclado solo al abrir el catálogo.
- v217 (PR `claude/catalogo-previas`): en el editor de rutinas el ejercicio ya no se escribe; cada fila es un botón que abre el catálogo (`abrirHoja`) y «+ Añadir ejercicio» también. Las rutinas guardadas con nombres fuera del catálogo se conservan. Con el avatar nuevo (`avatarNuevo()`), cada fila del catálogo lleva una vista previa animada: tira JPEG de 12 cuadros de una repetición, pintada en el teléfono con un motor 3D oculto (`pintarPrevia`, avanza a mano como `grabar.cjs`) y guardada en la caché `lode-medios-v1` bajo `previas3d/<VERSION_3D>/`; solo se pintan y animan las filas visibles (IntersectionObserver). Sin el avatar nuevo el catálogo se ve como antes.
- v207–v212: catálogo 3D completo (174 ejercicios) en cuatro rondas de correcciones y revisión automática.
- v208: sección Administrador.
- v209: técnica en todos los ejercicios y discos personalizados.
- v210: entreno en vivo tipo «estudio» con el avatar 3D.
- v211: perfil público y búsqueda rediseñados, y videos cortos.
- v213: clave del panel (#1) y moderación de reportes (#2).
- v214: corrección de los últimos saltos de un fotograma.
- v216 (PR `claude/ronda5-fusiones`; incluye v215): ejercicios repetidos. Además de `FUSIONADOS`, `equivalenteCatalogo` une solo los nombres que son el mismo ejercicio escrito de otra forma (clave sin acentos, plurales, palabras vacías ni orden, con sinónimos de México) y con el mismo equipo; `FUSIONADOS_EQ` añade nombres comunes que solo se unen si el equipo coincide; `reg3dDe` y `tecnicaDe` buscan por el ejercicio unido; los propios repetidos se ocultan. En Perfil → Administrador, «Ejercicios repetidos» lista lo que queda suelto y lo une a mano (`lode.fusionesPropias.v1`).
- v215 (rama `claude/animaciones-ronda5`, dentro del PR de v216): ronda 5, los 13 fallos conocidos corregidos (press de banca y variantes, pullover, cruce de poleas bajo, crunch en polea, pantorrilla sentado, flexiones y declinadas, hip thrust y abducción en máquina), dedos del pie en el rig y `3d/LEEME.md` actualizado.

**Interruptores de administrador**: ninguno ahora mismo. Todo es para todos: desde v234–v237 el perfil, la búsqueda, el estudio y el 3D son para todos (`luxActivo()`, `estudioActivo()` y `avatarNuevo()` devuelven `true`). El worker sigue aceptando `publico3d` en `/config`, pero la app ya no lo usa.

**Servidor**
- El worker desplegado (30 dic 2026, con permiso de Alejandro) es el de los **arreglos de seguridad (v276) + los parches de la auditoría del worker**: `ronda()` aísla suscripciones con `msgs` corrupto y agrupa las escrituras en un `batch`, `/perfil/seguidores` solo manda `privados` al dueño, índice `ix_limites_ventana`, y `gymLimpio` bloquea `constructor`/`prototype`. Rama `claude/auditoria-worker`, fusionada a `gh-pages`. Informe en `servidor/AUDITORIA.md`; esquema en `servidor/migraciones/0001_esquema.sql`; pruebas con `node:sqlite` en `servidor/pruebas/worker.pruebas.mjs` (15/15). Comprobado en vivo tras desplegar: salud, `/config`, `/perfil/yo`→401, `/uso/resumen`→403 y búsqueda OK, sin tocar datos. Respaldo del script anterior guardado antes de desplegar.
- **Avisos ajustables** (desplegado el 30 dic 2026 con permiso de Alejandro; rama `claude/avisos-ajustables`): los avisos push por minuto (`ronda`) se leen de la variable de entorno `AVISOS_POR_RONDA` (`porRonda(env)` en `worker.js`), con **40 por defecto** (igual que antes) y tope 900. Para que no haya retrasos a gran escala, el día que el proyecto pase al plan de pago de Cloudflare (que sube el límite de subpeticiones de ~50 a ~1000 por invocación) basta con poner esa variable a ~300–900 en el panel de Cloudflare, sin redesplegar. En el plan gratis **no** debe pasar de ~45. Medido con 50.000 usuarios simulados: a 40/min la franja de la mañana (~180 min) entrega hasta 7.200 avisos sin retraso; a 900/min, 162.000. Las consultas (buscar, perfil, seguidores) van en milisegundos a esa escala.
- Historial: la v271 (30 dic 2026) era el anterior más `/gym/*`; mismos bindings, horario, `/config` y búsqueda. El anterior, de la rama `claude/avatar4-prueba` (23 dic 2026, con permiso de Alejandro), era el de la v266 más `https://lode-fit.github.io` en `ORIGENES`. El de la v266 era el de la v253 (`/perfil/datos`) más el arreglo de los medios (`leerMedio`). Comprobado después: mismos bindings y horario, `/config`, búsqueda y perfil igual, y las fotos llegan como JPEG de verdad. El de la v230 lo desplegó Claude el 12 dic 2026 con permiso de Alejandro, por la API de Cloudflare (entorno «lode», que tiene el token como secreto de red), conservando los bindings (`DB`, `CLAVE_CREADOR`, `VAPID_*`). Incluye `renombrar` (v220), índices y caché de la búsqueda (v222), el medio `foto` (v226) y `tema` (v230).
- Cómo redesplegar sin Wrangler: `PUT /accounts/<cuenta>/workers/scripts/lode-avisos` en multipart con `worker.js` (`application/javascript+module`) y `metadata` `{"main_module":"worker.js","compatibility_date":"2026-11-01","keep_bindings":["secret_text","d1","plain_text"]}`. Antes, descarga el script actual como respaldo.
- El panel de estadísticas necesita el secreto `CLAVE_CREADOR` (16 caracteres o más) en el worker; sin él no abre.

**PRs abiertos**
- Ninguno. El #5 (avatar 3D con FBX de Mixamo) se cerró sin fusionar el 12 dic 2026 porque lo reemplazó el trabajo posterior.

## 5. Pendientes
- **Ronda 5 de animaciones y repetidos** (v215 + v216, ya publicadas en #21 detrás del interruptor): Alejandro revisa las vistas previas de los 13 ejercicios corregidos (artifact «Revisión 3D LODE · ronda 5», https://claude.ai/artifact/3Luj35NmjEXFP4RuJbhGTE) y la lista de «Ejercicios repetidos».
- **Fusiones de ejercicios:** las dudas («Dominadas lastradas», «Fondos» / «Fondos en paralelas») las resolvió Alejandro a mano desde la app (Administrador → «Catálogo de ejercicios»), el 12 dic 2026. Los cambios del catálogo viven en el servidor (`/config` → `catalogo`), no en `FUSIONADOS`.
- **Dirección sin su nombre: `https://lode-fit.github.io/`** (pedido de Alejandro, 23 dic 2026; opción gratis con la organización de GitHub `lode-fit`). El repo `lode-fit.github.io` (rama `main`, la app en la raíz, sin `CLAUDE.md`, `3d/`, `servidor/` ni `alejandro-mendoza.vcf`) tiene la v269 (para subir hace falta la app de GitHub de Claude instalada en la organización `lode-fit`; hecho el 27 dic 2026. **Comprobar ese acceso antes de publicar en la de siempre**, para que las dos cambien a la vez) y ya está en la organización (transferido el 23 dic 2026; en una sesión vieja se sigue usando como `alexitomendoza1808/lode-fit.github.io`). El worker ya acepta esa dirección (`ORIGENES`, desplegado el 23 dic 2026 con su permiso). **En marcha desde el 23 dic 2026** (Pages encendido por él: rama `main`, carpeta `/`). Comprobado: los 106 archivos, mapa, `instalar.html`, sin conexión y servidor desde ese origen. Falta probar los avisos en su iPhone. A partir de entonces, **cada versión se publica en los dos sitios**. **No renombrar su usuario ni mover o renombrar este repo (`Lode`):** la dirección actual dejaría de abrir en los teléfonos que ya la tienen. Lo guardado en el teléfono no pasa solo de una dirección a otra: **primero hay que encender en la app de siempre Editar perfil → «Usar mi cuenta en otros dispositivos»** y después entrar en la nueva con usuario y código de recuperación (Editar perfil → «¿Ya tienes perfil?»). Sin encenderlo pasa el perfil pero no los entrenos (ensayado con un servidor simulado). Desde la v268, un aviso en la dirección de siempre guía estos pasos.
- **Entreno en vivo «estudio»**: publicado para todos en v236.
- **Perfil público y búsqueda**: publicados para todos en v234.
- **Puente `ejercicio3d.js`** (y la línea de `avatar.glb` en `sw.js`): quitarlos cuando nadie use ya la v265.
- **Rendimiento del 3D en un iPhone real:** medirlo con el medidor de rendimiento de los ajustes ⚙ de la vista 3D, que solo ve el creador (`lode.fps3d`).

## 6. Reglas de trabajo de Alejandro
- Respóndele siempre en español.
- Trabaja solo desde el navegador (Windows 7) y prueba en iPhone. No puede instalar nada ni abrir archivos 3D: mándale siempre vistas previas en GIF o MP4.
- Elige tú las librerías y herramientas que mejor encajen; no esperes a que te las nombre.
- Lo nuevo va detrás de su interruptor de administrador hasta que lo apruebe.
- Al fusionar ejercicios, migra las referencias de los usuarios sin perder datos: historial, rutinas, entreno en curso, unidades y ejercicios propios. Se hace con `FUSIONADOS` (o `FUSIONADOS_EQ` si depende del equipo) + `migrarFusiones` en `index.html` y los alias de `tecnica.js`. Las variantes de equipo o de ejecución (libre/polea, barra/mancuernas, sentado/de pie) se quedan separadas.
- Corre `revisar.cjs` después de cada cambio en animaciones.
- No fusiones PRs sin su permiso.
- Prioriza el rendimiento en iPhone sobre los efectos.

**Seguridad (además de lo anterior)**
- Nunca pegues tokens ni claves en el chat ni en el código.
- No uses su email ni datos personales en peticiones externas.
- El código de recuperación del perfil nunca se registra ni se muestra.
- Las acciones que publican o despliegan (worker, cerrar PRs…) necesitan su autorización explícita.

## 7. Decisiones importantes y por qué
- **Texturas WebP y no KTX2.** Pesaban menos y se veían igual, y además ahorran el transcoder Basis (~200 KB). La piel satinada, las fibras y el fresnel se calculan en el shader, y la máscara de músculos va como atributo de vértice.
- **Three.js puro y no React Three Fiber.** La app no usa React.
- **El 3D es un chunk aparte (`ejercicio3d-v2.js`) que se carga con `import()`.** Solo se pide al abrir un ejercicio, así que la carga inicial no crece. Se sube compilado porque GitHub Pages no tiene paso de build.
- **Un solo `WebGLRenderer` y un solo lienzo, reutilizados.** El bucle de render se pausa fuera de pantalla o con la pestaña oculta. La calidad es adaptativa: primero se baja el bloom y luego la resolución.
- **Bloom por umbral (pmndrs `postprocessing`) y no bloom selectivo.** Así no hace falta un render extra.
- **Malla comprimida con meshopt y no Draco.** El decoder es más pequeño y más rápido.
- **Animaciones procedurales con IK propio, en lugar de mocap.** Mixamo casi no tiene ejercicios de gimnasio. Las specs son independientes del avatar y el peso real manda: las manos siguen a la barra o al maneral en cada cuadro.
- **Horneado a 40 poses por segundo o más.** Con 90 poses por repetición, la interpolación movía las piernas casi rectas.
- **El dato de peso es el TOTAL** (ver la tabla de la sección 3) y siempre se dibuja exacto: lo que no cuadra con los discos o las placas va en una pieza a medida (v262).
- **Cómo se reconoce al administrador:**
  - en el cliente, `esCreador()` = perfil público con usuario `alejandro_mendoza` y código de recuperación guardado;
  - el panel de estadísticas exige además la clave `X-Clave-Creador`, que el worker compara con el secreto `CLAVE_CREADOR` usando hash y tiempo constante, con un límite de 10 intentos fallidos por hora.
- **Ejercicios fusionados.** Los duplicados se unen bajo un nombre (por ejemplo, «Jalón a un brazo» pasa a «Jalón al pecho unilateral») y los datos del usuario se migran al abrir la app.
