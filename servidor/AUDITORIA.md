# Auditoría de seguridad del backend de LODE — Cloudflare Worker + D1

Revisión senior sobre `servidor/worker.js` (934 líneas), validando y cerrando los hallazgos de la
revisión previa de Gemini. Análisis estático + *threat modeling* + pruebas automáticas con `node:sqlite`
como D1. **No se tocó la base de datos real ni el worker en producción.**

> **Descargo legal:** la sección de cumplimiento son recomendaciones técnicas y organizativas, no
> asesoría jurídica. Para el aviso de privacidad y los términos conviene una revisión profesional,
> sobre todo por tratarse de datos de salud/entrenamiento y posibles menores.

---

## 0. Veredicto

**El backend está bien construido y no tiene agujeros graves.** La base está protegida por lo que
importa: autenticación por token (SHA-256 del código), SQL 100 % parametrizado, comparación de la clave
del creador en tiempo constante, CORS con lista blanca y validación/saneado de todas las entradas.

La mayoría de hallazgos son de **robustez, rendimiento, arquitectura o cumplimiento**, no brechas por las
que un tercero entre a los datos. Varios de los que señaló Gemini **ya estaban resueltos en el código de
la v276** (invisibles/bidi, `nosniff`, clave del creador en acciones del panel, lectura del cuerpo con
tamaño real).

### ⚠️ Lo más importante antes de producción
Según la documentación del proyecto, **el worker desplegado en Cloudflare sigue siendo el de la v271**.
Los arreglos de seguridad de la v276 están en el código (`gh-pages`) **pero no desplegados**. Es decir, en
producción siguen abiertos hasta que autorices el despliegue. **Acción #1: desplegar el worker de la v276
(con tu permiso), que cierra de golpe los riesgos que ya aprobaste.** Los parches de esta auditoría
(abajo) irían en ese mismo despliegue.

---

## 1. Tabla de riesgos priorizada

Estado: **✅ ya resuelto** · **🔧 parche aplicado en esta rama (sin desplegar)** · **📋 decisión/plan tuyo** · **➖ no es vulnerabilidad**.

| # | Sev. | Endpoint / función | Impacto | Mitigación | Estado |
|---|------|--------------------|---------|------------|--------|
| 1 | Media (oper.) | Despliegue | Los arreglos de la v276 no están en producción | Desplegar el worker v276 + estos parches, con tu permiso | 📋 |
| 2 | Baja | `limite()` / tabla `limites` | El `DELETE … WHERE ventana < ?` sin índice escanea toda la tabla; con mucha carga, latencia | Índice `ix_limites_ventana` (migración + `indicesPerfil`) | 🔧 |
| 3 | Baja | `ronda()` | Una suscripción con `msgs` corrupto se reprogramaba sin fin; 40 `UPDATE` sueltos por ronda | Aislar (borrar) la corrupta; agrupar escrituras en un `env.DB.batch` | 🔧 |
| 4 | Baja | `/perfil/seguidores` | Un extraño veía `privados` (cuántos seguidores privados hay) | Mandar `privados` solo al dueño | 🔧 |
| 5 | Baja | `gymLimpio()` | Claves `constructor`/`prototype` se copiaban (sin impacto real, pero mejor cerrarlas) | Lista negra ampliada | 🔧 |
| 6 | Media | `leerMedio` / BLOBs en D1 | Video/portada en D1: límite de 2 MB/fila, coste y memoria del isolate al crecer | Migrar medios a **R2** | 📋 |
| 7 | Baja | DDL en caliente (`mediosTabla`, `cuentasTabla`, `configTabla`, `gymTablas`, `indicesPerfil`) | `CREATE … IF NOT EXISTS` en cada arranque de isolate; mezcla esquema y lógica | **Migraciones D1** (`migraciones/0001_esquema.sql`) como fuente de la verdad | 🔧/📋 |
| 8 | Baja | Monolito `worker.js` (934 líneas) | Mantenibilidad | Dividir en módulos + bundle con esbuild; JSDoc/TS | 📋 |
| 9 | Media-baja | `binario()` `/perfil/medio` `ACAO:*` | *Hotlinking* (consumo de ancho de banda), no privacidad: solo sirve perfiles públicos | Dejar `*` (correcto); ya hay `nosniff`, `CORP` y límite 600/min | ➖ |
| 10 | Baja | `/perfil/renombrar`, `/perfil/borrar` | Varias `batch`/escrituras no son una sola transacción atómica | Consolidar en menos `batch`; documentar (D1 no tiene transacciones interactivas) | 📋 |
| 11 | Baja | `CREADOR` fijo en código | Gobernanza acoplada (`alejandro_mendoza` en 2 sitios + cliente) | Mover a variable de entorno `env.CREADOR` con respaldo | 📋 |
| 12 | — | `ipHash` → `'?'` sin `CF-Connecting-IP` | En Cloudflare esa cabecera siempre está; si faltara, todos comparten un cubo **más** restrictivo, no es *bypass* | Ninguna (solo afecta fuera de CF/pruebas) | ➖ |
| 13 | — | `claveCreadorValida`, SQLi, XSS, auth, rate-limit, Content-Length, invisibles | Correctos / ya resueltos (ver §2 y §3) | — | ✅ |

---

## 2. Validación de cada hallazgo

### De la revisión de Gemini

1. **CORS `*` en `/perfil/medio` (hotlinking).** ➖ No es brecha. Solo sirve medios de perfiles
   **públicos y no ocultos** (`WHERE publico = 1 AND oculto = 0`). `Access-Control-Allow-Origin: *` en
   imágenes/videos públicos es lo correcto y estándar; restringir por `Referer` rompería la PWA instalada
   (no manda `Referer`) y el cacheo. Ya lleva `X-Content-Type-Options: nosniff`,
   `Cross-Origin-Resource-Policy: cross-origin` y límite de 600/min por IP. **Dejar como está.**

2. **`limites` + limpieza probabilística sin índice.** 🔧 Confirmado (rendimiento). `clave` es la PK, pero
   el `DELETE … WHERE ventana < ?` (2 % de las veces) no tiene índice en `ventana` → escaneo. Añadido
   `ix_limites_ventana`.

3. **Resiliencia de `ronda()` + `batch`.** 🔧 Confirmado parcialmente. Si `JSON.parse(s.msgs)` fallaba, el
   `catch` acababa reprogramando el aviso roto, que lo reintentaba cada ronda para siempre. Ahora se
   **aísla** (se borra). Y las 40 escrituras sueltas se agrupan en un `env.DB.batch`. *(Nota: los 40
   `fetch` de push no superan el límite de sub-peticiones del plan; las operaciones D1 por binding no
   cuentan como sub-peticiones HTTP. El cambio es por robustez y latencia, no por un límite roto.)*

4. **DDL en caliente → migraciones.** 🔧/📋 Confirmado. Creado `migraciones/0001_esquema.sql` idempotente
   con todo el esquema (reconstruido del uso real) como fuente de la verdad. El worker puede conservar los
   `CREATE … IF NOT EXISTS` como red de seguridad.

5. **BLOBs grandes en D1 → R2.** 📋 Confirmado (arquitectura). `leerMedio` reconstruye hasta ~1,9 MB en el
   isolate (cabe, pero D1 no es para binario). **Recomendación: R2** (coste mínimo a esta escala). Es un
   proyecto aparte; decisión tuya.

6. **Monolito y tipado.** 📋 Confirmado (mantenibilidad). Plan de división en §4.

### Adicionales (los que tú detectaste)

- **Enumeración en `/perfil/seguidores`.** 🔧 `privados` (cuántos seguidores ocultos hay) se mandaba a
  cualquiera. Ahora solo al dueño. `total` ya es público (sale en el perfil), se mantiene.
- **Content-Length / payloads.** ✅ Resuelto en v276: todas las rutas releen con `req.text()` y vuelven a
  medir `t.length` contra el máximo antes de parsear; `/perfil/medio` revalida `buf.length` tras
  `arrayBuffer()`. Mentir la cabecera no sirve.
- **`ipHash` y rate limiting.** ➖ En Cloudflare `CF-Connecting-IP` siempre está. **`claveCreadorValida`** ✅
  correcta: compara SHA-256 hex en tiempo constante, longitudes iguales (64), rechaza entradas largas y
  secreto corto.
- **Consistencia `/perfil/renombrar` y `/perfil/borrar`.** 📋 Varias `batch` + escrituras sueltas; no es una
  sola transacción (D1 no las tiene interactivas). Riesgo bajo (acción rara; lo peor son filas huérfanas
  inocuas). Recomendación: consolidar y documentar.
- **Errores internos / `RESERVADOS` / `CREADOR`.** `catch` global devuelve `{error:'interno'}` sin
  filtrar ✅. `CREADOR` fijo: deuda menor (📋, mover a `env`).
- **Límites de abuso `/uso` y `/gym/datos`.** ✅ `prof > 7` en `gymLimpio`, tamaños acotados, 240/h y 40/h
  respectivamente, y `UPDATE` (sobrescribe, no crece). Endurecido además `constructor`/`prototype`.

---

## 3. Simulaciones defensivas (threat modeling) y pruebas

Banco en `servidor/pruebas/worker.pruebas.mjs` (D1 real con `node:sqlite`). **15/15 en verde.**

```
node --experimental-sqlite servidor/pruebas/worker.pruebas.mjs
```

| Ataque simulado | Resultado |
|---|---|
| Escalada a `/config`, `/perfil/moderar`, `/uso/resumen`, `/gym/admin/*` sin clave o con token ajeno | **Bloqueado** (403; 401 sin código) |
| Inyección SQL en `@usuario` (`' OR '1'='1`) | **Rechazada** (regex + parametrizado; 0 filas creadas) |
| Usuarios reservados / del creador | **Rechazados** (400) |
| Suplantar `Origin`/`Referer` | **Irrelevante**: la frontera es el token Bearer, no CORS. Falsear `Origin` no da acceso |
| `OPTIONS` / `Content-Type` anómalo | 204 / no se confía en `Content-Type` (se valida el mime solo en medios) |
| `Content-Length` mentido (cuerpo gigante, cabecera «5») | **413** por tamaño real |
| Invisibles/bidi (`U+202E`, `U+200B`, `U+FEFF`) en el nombre | **Limpiados** (se conservan emojis) |
| Carrera en `/perfil/datos` (base vieja) | **409** (bloqueo optimista) |
| Rotación de código (`/perfil/codigo`) | El código viejo **deja de servir** al instante |
| Fuga de `privados` a un extraño | **Cerrada** (`undefined` para ajenos) |
| `ronda()` con `msgs` corrupto | La suscripción se **aísla** (borra), no se reprograma; las demás intactas |
| Índice `ix_limites_ventana` | **Presente** tras `indicesPerfil` |

---

## 4. Plan de refactorización modular + migraciones

**Migraciones (hecho):** `migraciones/0001_esquema.sql`. Aplicar con tu permiso:
`wrangler d1 migrations apply lode-avisos --remote`. El worker mantiene los `CREATE … IF NOT EXISTS`
como red de seguridad hasta confiar en las migraciones.

**División modular propuesta** (fuente en `servidor/src/`, se compila a `worker.js` con esbuild, igual que
el 3D, porque GitHub Pages/Cloudflare despliegan un solo archivo):

```
src/
  index.js        enrutador (peticion, cors, resp, scheduled)
  push.js         VAPID + aes128gcm + enviar + ronda
  perfiles.js     rutaPerfil (crear, guardar, social, datos, codigo…)
  medios.js       leerMedio/binario  (→ R2 cuando se migre)
  gimnasios.js    rutaGym
  uso.js          usoGuardar + usoResumen
  comun.js        texto, entero, sha, limite, dueño, validaciones
```

Hacerlo **por fases y con el banco de pruebas en verde en cada paso** (es un worker en producción).
Tipado con JSDoc + `// @ts-check` (sin cambiar a TS, para no añadir build nuevo).

**R2 para medios (fase aparte, decisión tuya):** subir/leer `foto|tarjeta|video` desde un bucket R2;
`/perfil/medio` redirige o hace *stream*. Baja el peso de D1 y mejora el *cache*. Coste: céntimos a esta
escala. Requiere crear el bucket y un *binding* (tu permiso).

---

## 5. Checklist legal / operativo de lanzamiento

> No es asesoría jurídica. Prioriza por tratarse de datos de salud/entrenamiento y posibles menores.

**Privacidad y datos**
- [ ] **Aviso de privacidad** accesible desde la app (México: LFPDPPP; si hay usuarios en la UE, RGPD):
      qué se guarda (suscripción push, zona horaria, perfil público elegido, estadísticas anónimas,
      cuenta cifrada, datos de gimnasio con consentimiento), con qué base, cuánto se retiene y cómo se
      borra.
- [ ] **Retención y borrado.** Coherente con el código: `/perfil/borrar` y `/gym/salir` borran al momento;
      `notifs` se purga a 60 días; `limites` por ventana. Documentar la retención de `uso_disp`/`uso_dia`
      (hoy sin caducidad) y, si procede, purgar pasados N meses.
- [ ] **Datos anónimos de uso.** El `id` de dispositivo es aleatorio, sin nombre/IP. Decir en el aviso que
      existe y cómo se usa.

**Consentimiento y menores**
- [ ] **Edad mínima / consentimiento parental.** Si admites menores, define edad y consentimiento (RGPD:
      13–16 según país; México: representante). Datos de salud/entrenamiento y notas de entrenadores en
      `gym_miembros` son sensibles.
- [ ] **Gimnasios:** ya hay consentimiento explícito (`acepta === true`, `GYM_CONSENT`) y borrado al salir.
      Dejarlo por escrito en los términos (qué ve el entrenador; que nunca peso corporal, comidas ni
      código).

**Contenido y propiedad intelectual**
- [ ] **Términos de uso** + normas de contenido (ya hay filtro de groserías y reportes).
- [ ] **Moderación.** `reportes` + panel del creador: documentar el proceso y los plazos.
- [ ] **DMCA / propiedad intelectual** para fotos y clips subidos (aviso y retirada).
- [ ] **Créditos 3D** (CC BY 4.0) ya presentes en la app.

**Secretos y operación**
- [ ] **Rotación de `VAPID_PRIVADA` y `CLAVE_CREADOR`** documentada; ante exposición, rotar y redeploy.
      (Nunca en el repo; solo como secretos del worker.) *(Nota: no pegar secretos en chats ni código.)*
- [ ] **Respaldo de D1** antes de cada despliegue del worker.
- [ ] **Registro de despliegues** (quién, cuándo, qué versión).

---

## 6. Qué apliqué ya (rama `claude/auditoria-worker`, sin desplegar)

- `servidor/worker.js`: `ronda()` resiliente + `batch`; `privados` solo al dueño; `ix_limites_ventana`;
  `gymLimpio` endurecido. (Sintaxis OK, 15/15 pruebas.)
- `servidor/migraciones/0001_esquema.sql`: esquema completo idempotente.
- `servidor/pruebas/worker.pruebas.mjs`: banco de *threat modeling* con `node:sqlite`.

## 7. Decisiones que te toca tomar
1. **Desplegar el worker** (v276 + estos parches) — cierra en producción lo ya aprobado. **Tu permiso.**
2. **R2** para medios (coste mínimo; proyecto aparte).
3. **Refactor modular** por fases.
4. **`CREADOR` a variable de entorno** (necesita tocar también el cliente).
5. **Textos legales** (aviso de privacidad, términos, menores) — conviene revisión profesional.
