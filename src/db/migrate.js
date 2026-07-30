'use strict';

const bcrypt = require('bcryptjs');
const { getDb, closeDb } = require('./connection');
const config = require('../config');

/**
 * Create tables and seed the default admin + theme settings.
 * Safe to run multiple times (IF NOT EXISTS / upsert-style seeds).
 */
function migrate() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recordings (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      filename TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      duration_ms INTEGER,
      file_size INTEGER NOT NULL,
      transcript TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recording_tags (
      recording_id TEXT NOT NULL,
      tag_id INTEGER NOT NULL,
      source TEXT NOT NULL DEFAULT 'auto',
      PRIMARY KEY (recording_id, tag_id),
      FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_recordings_created_at
      ON recordings(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires
      ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_tags_name
      ON tags(name);
  `);

  const theme = db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .get('theme');
  if (!theme) {
    db.prepare(
      `INSERT INTO settings (key, value) VALUES ('theme', 'light')`
    ).run();
  }

  const existingAdmin = db
    .prepare('SELECT id FROM admins WHERE username = ?')
    .get(config.adminUsername);

  if (!existingAdmin) {
    const hash = bcrypt.hashSync(config.adminPassword, 12);
    db.prepare(
      'INSERT INTO admins (username, password_hash) VALUES (?, ?)'
    ).run(config.adminUsername, hash);
    console.log(`Seeded admin user: ${config.adminUsername}`);
  }

  console.log('Database migration complete.');
}

if (require.main === module) {
  try {
    migrate();
  } finally {
    closeDb();
  }
}

module.exports = { migrate };
