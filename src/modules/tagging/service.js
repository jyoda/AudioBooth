'use strict';

const { getDb } = require('../../db/connection');
const { notFound } = require('../../utils/errors');
const { cleanTagName } = require('../../utils/sanitize');
const { extractKeywords } = require('./extractors/keywords');

function ensureRecording(id) {
  const row = getDb()
    .prepare('SELECT id FROM recordings WHERE id = ?')
    .get(id);
  if (!row) throw notFound('Recording not found');
}

function getOrCreateTag(name) {
  const db = getDb();
  const existing = db
    .prepare('SELECT id, name FROM tags WHERE name = ?')
    .get(name);
  if (existing) return existing;

  const result = db
    .prepare('INSERT INTO tags (name) VALUES (?)')
    .run(name);
  return { id: Number(result.lastInsertRowid), name };
}

function listTagsForRecording(recordingId) {
  return getDb()
    .prepare(
      `SELECT t.id, t.name, rt.source
       FROM recording_tags rt
       JOIN tags t ON t.id = rt.tag_id
       WHERE rt.recording_id = ?
       ORDER BY t.name ASC`
    )
    .all(recordingId);
}

function listTags() {
  return getDb()
    .prepare(
      `SELECT t.id, t.name, COUNT(rt.recording_id) AS usage_count
       FROM tags t
       LEFT JOIN recording_tags rt ON rt.tag_id = t.id
       GROUP BY t.id
       ORDER BY usage_count DESC, t.name ASC`
    )
    .all();
}

function addTagToRecording(recordingId, rawName, source = 'manual') {
  ensureRecording(recordingId);
  const name = cleanTagName(rawName);
  if (!name) return listTagsForRecording(recordingId);

  const tag = getOrCreateTag(name);
  getDb()
    .prepare(
      `INSERT OR IGNORE INTO recording_tags (recording_id, tag_id, source)
       VALUES (?, ?, ?)`
    )
    .run(recordingId, tag.id, source);

  return listTagsForRecording(recordingId);
}

function removeTagFromRecording(recordingId, tagId) {
  ensureRecording(recordingId);
  getDb()
    .prepare(
      `DELETE FROM recording_tags
       WHERE recording_id = ? AND tag_id = ?`
    )
    .run(recordingId, tagId);
  return listTagsForRecording(recordingId);
}

/**
 * Replace auto-generated tags from transcript text.
 * Manual tags are preserved.
 */
function autoTagRecording(recordingId, transcript) {
  ensureRecording(recordingId);
  const db = getDb();

  db.prepare(
    `DELETE FROM recording_tags
     WHERE recording_id = ? AND source = 'auto'`
  ).run(recordingId);

  const keywords = extractKeywords(transcript, { limit: 8 });
  const insert = db.prepare(
    `INSERT OR IGNORE INTO recording_tags (recording_id, tag_id, source)
     VALUES (?, ?, 'auto')`
  );

  const apply = db.transaction((words) => {
    for (const word of words) {
      const tag = getOrCreateTag(word);
      insert.run(recordingId, tag.id);
    }
  });
  apply(keywords);

  return listTagsForRecording(recordingId);
}

module.exports = {
  listTags,
  listTagsForRecording,
  addTagToRecording,
  removeTagFromRecording,
  autoTagRecording,
};
