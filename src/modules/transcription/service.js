'use strict';

const path = require('path');
const { getDb } = require('../../db/connection');
const { notFound, badRequest } = require('../../utils/errors');
const config = require('../../config');
const { getProvider } = require('./providers');

function getRecording(id) {
  const row = getDb()
    .prepare('SELECT * FROM recordings WHERE id = ?')
    .get(id);
  if (!row) throw notFound('Recording not found');
  return row;
}

function saveTranscript(recordingId, transcript) {
  getRecording(recordingId);

  getDb()
    .prepare(
      `UPDATE recordings
       SET transcript = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(transcript, recordingId);

  return getRecording(recordingId);
}

/**
 * Attempt server-side STT via the configured provider.
 * Default provider is a stub that explains how to plug in Whisper/etc.
 */
async function runServerTranscription(recordingId) {
  const recording = getRecording(recordingId);
  const filePath = path.join(config.uploadDir, recording.filename);

  // Prevent path traversal even if filename in DB were somehow tainted
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(config.uploadDir) + path.sep)) {
    throw badRequest('Invalid recording file path');
  }

  const provider = getProvider();
  const result = await provider.transcribe(resolved, {
    mimeType: recording.mime_type,
  });

  if (result.transcript) {
    saveTranscript(recordingId, result.transcript);
  }

  return {
    provider: provider.name,
    status: result.status,
    message: result.message || null,
    transcript: result.transcript || null,
    recording: getRecording(recordingId),
  };
}

module.exports = {
  saveTranscript,
  runServerTranscription,
};
