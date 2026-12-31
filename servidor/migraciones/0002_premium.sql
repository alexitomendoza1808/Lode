-- LODE · Premium (en prueba). Idempotente; el worker también crea estas tablas si faltan.
-- Quién es premium lo decide solo el servidor, con los avisos firmados de Stripe y preguntando a Stripe.
-- A Stripe se le da uid (al azar), no el @usuario: el uid sigue al perfil al renombrarlo y se borra con él.
CREATE TABLE IF NOT EXISTS premium_cuentas (
  usuario TEXT PRIMARY KEY,
  uid     TEXT NOT NULL UNIQUE,
  cliente TEXT NOT NULL DEFAULT '',   -- id del cliente en Stripe con dinero real (cus_…)
  cliente_prueba TEXT NOT NULL DEFAULT '', -- el de modo de prueba: Stripe no los mezcla
  pagando INTEGER NOT NULL DEFAULT 0, -- cuándo abrió la última página de pago (ms)
  creado  INTEGER NOT NULL
);
-- una fila por suscripción: un aviso tardío de una suscripción vieja no pisa la buena
CREATE TABLE IF NOT EXISTS premium_subs (
  sub         TEXT PRIMARY KEY,       -- sub_…
  uid         TEXT NOT NULL,
  estado      TEXT NOT NULL,          -- active, trialing, past_due, canceled…
  inicio      INTEGER NOT NULL DEFAULT 0, -- inicio del periodo actual (ms)
  hasta       INTEGER NOT NULL DEFAULT 0, -- fin del periodo actual (ms)
  cancela     INTEGER NOT NULL DEFAULT 0, -- 1 = cancelada a fin de periodo
  vivo        INTEGER NOT NULL DEFAULT 0, -- 1 = dinero real, 0 = prueba
  actualizado INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_premium_subs_uid ON premium_subs(uid);
-- avisos de Stripe ya procesados (Stripe puede mandar el mismo aviso más de una vez)
CREATE TABLE IF NOT EXISTS stripe_eventos (id TEXT PRIMARY KEY, ts INTEGER NOT NULL);
