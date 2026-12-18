const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite"); // built into Node 22.13+, no native build
const config = require("./config");

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
const db = new DatabaseSync(config.dbPath);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  aadhaar_verified INTEGER NOT NULL DEFAULT 0,
  aadhaar_hmac TEXT UNIQUE,          -- keyed hash, NOT the Aadhaar number
  aadhaar_verified_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS kyc_sessions (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  ref_id TEXT NOT NULL,
  aadhaar_hmac TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at INTEGER
);

-- No Aadhaar numbers or OTPs here, ever.
CREATE TABLE IF NOT EXISTS kyc_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  event TEXT NOT NULL,
  detail TEXT,
  ref_id TEXT,
  ip TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_user ON kyc_events(user_id, event, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  sid TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  expires INTEGER NOT NULL
);
`);

module.exports = db;
