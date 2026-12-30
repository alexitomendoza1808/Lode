-- LODE · Premium (en prueba). Idempotente; el worker también crea estas tablas si faltan.
-- Quién es premium lo decide solo el servidor, con los avisos firmados de Stripe.
CREATE TABLE IF NOT EXISTS premium (
  usuario     TEXT PRIMARY KEY,
  estado      TEXT NOT NULL,            -- estado de la suscripción en Stripe: active, trialing, past_due, canceled…
  hasta       INTEGER NOT NULL DEFAULT 0, -- fin del periodo pagado (ms)
  cliente     TEXT NOT NULL DEFAULT '', -- id del cliente en Stripe (cus_…)
  sub         TEXT NOT NULL DEFAULT '', -- id de la suscripción (sub_…)
  actualizado INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_premium_sub ON premium(sub);
-- avisos de Stripe ya procesados (Stripe puede mandar el mismo aviso más de una vez)
CREATE TABLE IF NOT EXISTS stripe_eventos (id TEXT PRIMARY KEY, ts INTEGER NOT NULL);
