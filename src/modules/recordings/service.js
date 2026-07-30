'use strict';

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../../db/connection');
const config = require('../../config');
const { notFound, badRequest } = require('../../utils/errors');

function getRecording(id) {
  if (!id || typeof id !== 'string') throw badRequest('Invalid id');
  const row = getDb()
    .prepare('SELECT * FROM recordings WHERE id = ?')
    .get(id);
  if (!row) throw notFound('Recording not found');
  return row;
}

function listRecordings({ q = '', tag = '', limit = 50, offset = 0 } = {}) {
  const db = getDb();
  const clauses = [];
  const params = [];

  if (q) {
    clauses.push(
      `(r.title LIKE ? OR IFNULL(r.transcript, '') LIKE ? OR IFNULL(r.notes, '') LIKE ?)`
    );
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  if (tag) {
    clauses.push(
      `EXISTS (
        SELECT 1 FROM recording_tags rt
        JOIN tags t ON t.id = rt.tag_id
        WHERE rt.recording_id = r.id AND t.name = ?
      )`
    );
    params.push(tag.toLowerCase());
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  params.push(limit, offset);

  return db
    .prepare(
      `SELECT r.*
       FROM recordings r
       ${where}
       ORDER BY r.created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params);
}

function createRecording({
  title,
  filename,
  mimeType,
  fileSize,
  durationMs = null,
  transcript = null,
  notes = null,
}) {
  const id = uuidv4();
  getDb()
    .prepare(
      `INSERT INTO recordings
        (id, title, filename, mime_type, duration_ms, file_size, transcript, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      title,
      filename,
      mimeType,
      durationMs,
      fileSize,
      transcript,
      notes
    );

  return getRecording(id);
}

function updateRecording(id, updates) {
  getRecording(id);
  const fields = [];
  const params = [];

  for (const [key, column] of [
    ['title', 'title'],
    ['notes', 'notes'],
    ['transcript', 'transcript'],
    ['durationMs', 'duration_ms'],
  ]) {
    if (updates[key] !== undefined) {
      fields.push(`${column} = ?`);
      params.push(updates[key]);
    }
  }

  if (!fields.length) return getRecording(id);

  fields.push(`updated_at = datetime('now')`);
  params.push(id);

  getDb()
    .prepare(`UPDATE recordings SET ${fields.join(', ')} WHERE id = ?`)
    .run(...params);

  return getRecording(id);
}

function getAudioPath(id) {
  const recording = getRecording(id);
  const absolutePath = path.resolve(
    config.uploadDir,
    path.basename(recording.filename)
  );

  const uploadRoot = path.resolve(config.uploadDir) + path.sep;
  if (!absolutePath.startsWith(uploadRoot)) {
    throw badRequest('Invalid file path');
  }

  return {
    absolutePath,
    mimeType: recording.mime_type,
    filename: path.basename(recording.filename),
  };
}

function deleteRecording(id) {
  const recording = getRecording(id);
  const { absolutePath } = getAudioPath(id);

  getDb().prepare('DELETE FROM recordings WHERE id = ?').run(id);

  if (fs.existsSync(absolutePath)) {
    fs.unlinkSync(absolutePath);
  }

  return recording;
}

module.exports = {
  getRecording,
  listRecordings,
  createRecording,
  updateRecording,
  getAudioPath,
  deleteRecording,
};
