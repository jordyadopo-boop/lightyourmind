-- LY10 — comptes joueurs (SQLite). Toutes les requêtes du serveur sont paramétrées.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pseudo TEXT NOT NULL,
  pseudo_key TEXT NOT NULL UNIQUE,          -- pseudo en minuscules (unicité insensible à la casse)
  pass_hash TEXT NOT NULL,                  -- scrypt$N$r$p$sel$hash (jamais le mot de passe)
  avatar TEXT NOT NULL DEFAULT 'a0',
  outfit TEXT NOT NULL DEFAULT '{}',        -- tenue du héros (JSON)
  lang TEXT NOT NULL DEFAULT 'fr',
  consent_at INTEGER NOT NULL,              -- RGPD : date du consentement
  consent_version TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_login INTEGER
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,              -- sha256 du jeton (le jeton lui-même n'est jamais stocké)
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  device TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS saves (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  device TEXT NOT NULL DEFAULT '',
  rev INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS stats (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  completion INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  credits INTEGER NOT NULL DEFAULT 0,
  missions INTEGER NOT NULL DEFAULT 0,
  playtime INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS records (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  board TEXT NOT NULL,
  value REAL NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, board)
);
CREATE INDEX IF NOT EXISTS records_board ON records(board, value);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
