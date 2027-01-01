-- v289 · ejercicios que crean las personas y no están en el catálogo (aviso al creador para hacerlos en 3D).
-- El worker también la crea sola la primera vez (CREATE TABLE IF NOT EXISTS), así que esta migración es opcional.
CREATE TABLE IF NOT EXISTS ejercicios_nuevos (
  clave   TEXT PRIMARY KEY,          -- nombre normalizado (sin acentos ni mayúsculas)
  nombre  TEXT NOT NULL,             -- como lo escribió la primera persona
  equipo  TEXT NOT NULL,
  musculo TEXT NOT NULL,
  veces   INTEGER NOT NULL DEFAULT 1, -- cuántas veces se ha creado
  primero INTEGER NOT NULL,
  ultimo  INTEGER NOT NULL
);
