'use strict';

/**
 * Escape HTML special characters to prevent XSS when rendering user text.
 */
function escapeHtml(value) {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Normalize and bound free-text fields from the client.
 */
function cleanText(value, { maxLength = 500, allowEmpty = true } = {}) {
  if (value == null) return allowEmpty ? '' : null;
  const trimmed = String(value).trim().replace(/\s+/g, ' ');
  if (!trimmed && !allowEmpty) return null;
  return trimmed.slice(0, maxLength);
}

/**
 * Normalize a tag name: lowercase, alphanumeric + hyphen/space, bounded length.
 */
function cleanTagName(value) {
  if (value == null) return null;
  const name = String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 40);
  return name || null;
}

module.exports = { escapeHtml, cleanText, cleanTagName };
