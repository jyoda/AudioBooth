'use strict';

const { getDb } = require('../../db/connection');
const { badRequest } = require('../../utils/errors');

/**
 * Built-in themes. Add a new theme by:
 *  1. Appending an entry here
 *  2. Adding matching CSS variables in public/css/themes/<id>.css
 *  3. Importing that file from public/css/themes.css
 */
const THEMES = [
  {
    id: 'light',
    label: 'Light',
    description: 'Bright surfaces with deep ink text',
  },
  {
    id: 'dark',
    label: 'Dark',
    description: 'Dim surfaces with soft contrast',
  },
];

const themeIds = new Set(THEMES.map((t) => t.id));

function listThemes() {
  return THEMES;
}

function getActiveTheme() {
  const row = getDb()
    .prepare(`SELECT value FROM settings WHERE key = 'theme'`)
    .get();
  const id = row?.value || 'light';
  return themeIds.has(id) ? id : 'light';
}

function setActiveTheme(themeId) {
  const id = String(themeId).trim().toLowerCase();
  if (!themeIds.has(id)) {
    throw badRequest(`Unknown theme: ${themeId}`);
  }

  getDb()
    .prepare(
      `INSERT INTO settings (key, value, updated_at)
       VALUES ('theme', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         updated_at = excluded.updated_at`
    )
    .run(id);

  return id;
}

module.exports = {
  THEMES,
  listThemes,
  getActiveTheme,
  setActiveTheme,
};
