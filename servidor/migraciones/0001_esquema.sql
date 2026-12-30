-- LODE · esquema de la base de datos D1 (lode-avisos)
-- Reconstruido a partir del uso real en worker.js. Es idempotente (IF NOT EXISTS):
-- se puede aplicar sobre la base que ya existe sin perder datos.
--
-- Objetivo: tener el esquema en un solo sitio versionado, en vez de crear tablas
-- en caliente en cada arranque del worker (mediosTabla, cuentasTabla, configTabla,
-- gymTablas, indicesPerfil). El worker puede seguir con esos CREATE … IF NOT EXISTS
-- como red de seguridad; esta migración es la fuente de la verdad.
--
-- Aplicar (lo hace Alejandro con su permiso, nunca se despliega solo):
--   wrangler d1 migrations apply lode-avisos            (local)
--   wrangler d1 migrations apply lode-avisos --remote   (producción)

-- ---------- Avisos push diarios ----------
CREATE TABLE IF NOT EXISTS subs (
  endpoint TEXT PRIMARY KEY,
  p256dh   TEXT NOT NULL,
  auth     TEXT NOT NULL,
  hora     INTEGER NOT NULL DEFAULT 0,
  tz       TEXT NOT NULL,
  msgs     TEXT NOT NULL,
  prox     INTEGER NOT NULL,
  creado   INTEGER NOT NULL,
  prueba   INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_subs_prox ON subs(prox);

-- ---------- Perfiles públicos ----------
-- token = SHA-256 del código de recuperación (el código nunca se guarda).
CREATE TABLE IF NOT EXISTS perfiles (
  usuario     TEXT PRIMARY KEY,
  token       TEXT NOT NULL,
  nombre      TEXT NOT NULL DEFAULT '',
  foto        TEXT NOT NULL DEFAULT '',
  mini        TEXT NOT NULL DEFAULT '',
  portada     TEXT NOT NULL DEFAULT '',
  datos       TEXT NOT NULL DEFAULT '{}',
  puntos      INTEGER NOT NULL DEFAULT 0,
  publico     INTEGER NOT NULL DEFAULT 0,
  oculto      INTEGER NOT NULL DEFAULT 0,
  creado      INTEGER NOT NULL,
  actualizado INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_perfiles_token ON perfiles(token);
CREATE INDEX IF NOT EXISTS ix_perfiles_rank  ON perfiles(publico, oculto, puntos DESC);

-- ---------- Social ----------
CREATE TABLE IF NOT EXISTS seguidores (
  seguidor TEXT NOT NULL,
  seguido  TEXT NOT NULL,
  ts       INTEGER NOT NULL,
  PRIMARY KEY (seguidor, seguido)
);
CREATE INDEX IF NOT EXISTS ix_seguidores_seguido  ON seguidores(seguido, ts);
CREATE INDEX IF NOT EXISTS ix_seguidores_seguidor ON seguidores(seguidor, ts);

CREATE TABLE IF NOT EXISTS likes (
  usuario TEXT NOT NULL,
  item    TEXT NOT NULL,
  quien   TEXT NOT NULL,
  ts      INTEGER NOT NULL,
  PRIMARY KEY (usuario, item, quien)
);
CREATE INDEX IF NOT EXISTS ix_likes_usuario ON likes(usuario, item);

CREATE TABLE IF NOT EXISTS notifs (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario TEXT NOT NULL,
  tipo    TEXT NOT NULL,
  de      TEXT NOT NULL,
  item    TEXT NOT NULL DEFAULT '',
  ts      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_notifs_usuario ON notifs(usuario, ts);

CREATE TABLE IF NOT EXISTS reportes (
  usuario TEXT NOT NULL,
  quien   TEXT NOT NULL,
  motivo  TEXT NOT NULL,
  ts      INTEGER NOT NULL,
  PRIMARY KEY (usuario, quien)
);
CREATE INDEX IF NOT EXISTS ix_reportes_usuario ON reportes(usuario);

CREATE TABLE IF NOT EXISTS perfil_push (
  endpoint TEXT PRIMARY KEY,
  usuario  TEXT NOT NULL,
  p256dh   TEXT NOT NULL,
  auth     TEXT NOT NULL,
  ts       INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_perfil_push_usuario ON perfil_push(usuario, ts);

-- ---------- Medios (foto/tarjeta/clip). Candidatos a migrar a R2. ----------
CREATE TABLE IF NOT EXISTS medios (
  usuario TEXT NOT NULL,
  tipo    TEXT NOT NULL,
  mime    TEXT NOT NULL,
  datos   BLOB NOT NULL,
  ts      INTEGER NOT NULL,
  PRIMARY KEY (usuario, tipo)
);

-- ---------- Cuenta en varios dispositivos (bloque cifrado en el cliente) ----------
CREATE TABLE IF NOT EXISTS cuentas (
  usuario TEXT PRIMARY KEY,
  v       INTEGER NOT NULL,
  datos   TEXT NOT NULL,
  ts      INTEGER NOT NULL
);

-- ---------- Estadísticas de uso (anónimas) ----------
CREATE TABLE IF NOT EXISTS uso_disp (
  id         TEXT PRIMARY KEY,
  primero    INTEGER NOT NULL,
  ultimo     INTEGER NOT NULL,
  plataforma TEXT,
  instalada  INTEGER NOT NULL DEFAULT 0,
  version    TEXT,
  tz         TEXT,
  modelo     TEXT,
  so         TEXT
);
CREATE TABLE IF NOT EXISTS uso_dia (
  id        TEXT NOT NULL,
  dia       TEXT NOT NULL,
  aperturas INTEGER NOT NULL DEFAULT 0,
  segundos  INTEGER NOT NULL DEFAULT 0,
  ev        TEXT NOT NULL DEFAULT '{}',
  horas     TEXT NOT NULL DEFAULT '[]',
  PRIMARY KEY (id, dia)
);
CREATE INDEX IF NOT EXISTS ix_uso_dia_dia ON uso_dia(dia);

-- ---------- Ajustes globales del creador ----------
CREATE TABLE IF NOT EXISTS config (
  clave TEXT PRIMARY KEY,
  valor TEXT
);

-- ---------- Límite de peticiones por clave y ventana ----------
CREATE TABLE IF NOT EXISTS limites (
  clave   TEXT PRIMARY KEY,
  n       INTEGER NOT NULL,
  ventana INTEGER NOT NULL
);
-- Hallazgo 2 de la auditoría: la limpieza borra por «ventana < ?»; sin índice escanea toda la tabla.
CREATE INDEX IF NOT EXISTS ix_limites_ventana ON limites(ventana);

-- ---------- Gimnasios y entrenadores ----------
CREATE TABLE IF NOT EXISTS gimnasios (
  id     TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  codigo TEXT NOT NULL UNIQUE,
  creado INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS gym_equipo (
  gym     TEXT NOT NULL,
  usuario TEXT NOT NULL,
  rol     TEXT NOT NULL,
  ts      INTEGER NOT NULL,
  PRIMARY KEY (gym, usuario)
);
CREATE TABLE IF NOT EXISTS gym_miembros (
  usuario  TEXT PRIMARY KEY,
  gym      TEXT NOT NULL,
  desde    INTEGER NOT NULL,
  consent  INTEGER NOT NULL,
  ts       INTEGER NOT NULL DEFAULT 0,
  res      TEXT NOT NULL DEFAULT '',
  det      TEXT NOT NULL DEFAULT '',
  nota     TEXT NOT NULL DEFAULT '',
  contacto INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_gym_miembros ON gym_miembros(gym);
CREATE INDEX IF NOT EXISTS ix_gym_equipo   ON gym_equipo(usuario);
