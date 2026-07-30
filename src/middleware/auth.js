'use strict';

const crypto = require('crypto');
const { getDb } = require('../db/connection');
const { unauthorized } = require('../utils/errors');

const COOKIE_NAME = 'ab_session';
const SESSION_TTL_HOURS = 12;

function createToken() {
  return crypto.randomBytes(32).toString('hex');
}

function createSession(adminId) {
  const db = getDb();
  const token = createToken();
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000
  ).toISOString();

  db.prepare(
    'INSERT INTO sessions (token, admin_id, expires_at) VALUES (?, ?, ?)'
  ).run(token, adminId, expiresAt);

  return { token, expiresAt };
}

function destroySession(token) {
  if (!token) return;
  getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

function purgeExpiredSessions() {
  getDb()
    .prepare(`DELETE FROM sessions WHERE expires_at < datetime('now')`)
    .run();
}

function getAdminFromToken(token) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;

  const row = getDb()
    .prepare(
      `SELECT a.id, a.username
       FROM sessions s
       JOIN admins a ON a.id = s.admin_id
       WHERE s.token = ? AND s.expires_at > datetime('now')`
    )
    .get(token);

  return row || null;
}

/**
 * Attach req.admin when a valid session cookie is present.
 */
function loadSession(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  req.admin = getAdminFromToken(token);
  req.sessionToken = token || null;
  next();
}

/**
 * Require an authenticated admin for protected routes.
 */
function requireAdmin(req, res, next) {
  if (!req.admin) return next(unauthorized('Admin login required'));
  next();
}

/**
 * Simple CSRF check for cookie-authenticated mutating requests.
 * Client must echo the session token in the X-CSRF-Token header.
 */
function requireCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (!req.admin) return next();

  const header = req.get('X-CSRF-Token');
  if (!header || header !== req.sessionToken) {
    return next(unauthorized('Invalid CSRF token'));
  }
  next();
}

function sessionCookieOptions(expiresAt) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    expires: new Date(expiresAt),
  };
}

module.exports = {
  COOKIE_NAME,
  createSession,
  destroySession,
  purgeExpiredSessions,
  loadSession,
  requireAdmin,
  requireCsrf,
  sessionCookieOptions,
};
