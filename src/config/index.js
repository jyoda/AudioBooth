'use strict';

const path = require('path');
const crypto = require('crypto');
require('dotenv').config();

const rootDir = path.resolve(__dirname, '../..');

function parseOrigins(value) {
  if (!value || !value.trim()) return [];
  return value.split(',').map((o) => o.trim()).filter(Boolean);
}

const config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',

  databasePath: path.resolve(
    rootDir,
    process.env.DATABASE_PATH || './data/audiobooth.db'
  ),

  uploadDir: path.resolve(
    rootDir,
    process.env.UPLOAD_DIR || './data/uploads'
  ),

  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES) || 25 * 1024 * 1024,

  sessionSecret:
    process.env.SESSION_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? null
      : crypto.randomBytes(32).toString('hex')),

  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'change-this-password',

  allowedOrigins: parseOrigins(process.env.ALLOWED_ORIGINS || ''),

  /** Allowed MIME types for audio uploads */
  allowedMimeTypes: new Set([
    'audio/webm',
    'audio/ogg',
    'audio/mpeg',
    'audio/mp4',
    'audio/wav',
    'audio/x-wav',
    'audio/wave',
    'audio/mp3',
    'audio/aac',
    'audio/flac',
  ]),

  /** Allowed file extensions (defense in depth alongside MIME checks) */
  allowedExtensions: new Set([
    '.webm',
    '.ogg',
    '.mp3',
    '.mp4',
    '.m4a',
    '.wav',
    '.aac',
    '.flac',
  ]),
};

if (config.isProd && !process.env.SESSION_SECRET) {
  throw new Error(
    'SESSION_SECRET must be set in production. See .env.example.'
  );
}

module.exports = config;
