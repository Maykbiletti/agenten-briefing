-- Agenten-Briefing: Datenbankschema
-- Einmalig ausführen, z. B. über den Neon/Vercel SQL-Editor oder ein Setup-Skript.

CREATE TABLE IF NOT EXISTS briefing (
  id         SERIAL PRIMARY KEY,
  key        TEXT UNIQUE NOT NULL DEFAULT 'current',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  beispiel   BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS entscheidungen (
  id          SERIAL PRIMARY KEY,
  briefing_id INTEGER NOT NULL REFERENCES briefing(id) ON DELETE CASCADE,
  agent       TEXT NOT NULL,
  frage       TEXT NOT NULL,
  prioritaet  TEXT NOT NULL CHECK (prioritaet IN ('hoch','mittel','niedrig')),
  frist       TEXT
);

CREATE TABLE IF NOT EXISTS erledigt (
  id          SERIAL PRIMARY KEY,
  briefing_id INTEGER NOT NULL REFERENCES briefing(id) ON DELETE CASCADE,
  agent       TEXT NOT NULL,
  ergebnis    TEXT NOT NULL,
  uhrzeit     TEXT
);

CREATE TABLE IF NOT EXISTS laeuft (
  id          SERIAL PRIMARY KEY,
  briefing_id INTEGER NOT NULL REFERENCES briefing(id) ON DELETE CASCADE,
  agent       TEXT NOT NULL,
  aufgabe     TEXT NOT NULL,
  frist       TEXT,
  blocker     TEXT
);

CREATE TABLE IF NOT EXISTS agents (
  id          SERIAL PRIMARY KEY,
  briefing_id INTEGER NOT NULL REFERENCES briefing(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('aktiv','wartet','blockiert','erledigt')),
  aufgabe     TEXT,
  frist       TEXT
);

CREATE INDEX IF NOT EXISTS idx_entscheidungen_briefing ON entscheidungen(briefing_id);
CREATE INDEX IF NOT EXISTS idx_erledigt_briefing        ON erledigt(briefing_id);
CREATE INDEX IF NOT EXISTS idx_laeuft_briefing          ON laeuft(briefing_id);
CREATE INDEX IF NOT EXISTS idx_agents_briefing          ON agents(briefing_id);