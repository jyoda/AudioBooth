'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../../db/connection');
const {
  COOKIE_NAME,
  createSession,
  destroySession,
  requireAdmin,
  requireCsrf,
  sessionCookieOptions,
  purgeExpiredSessions,
} = require('../../middleware/auth');
const { authRateLimiter } = require('../../middleware/security');
const { badRequest, unauthorized } = require('../../utils/errors');
const { cleanText } = require('../../utils/sanitize');

const router = express.Router();

router.get('/me', (req, res) => {
  if (!req.admin) {
    return res.json({ authenticated: false, admin: null });
  }
  res.json({
    authenticated: true,
    admin: { id: req.admin.id, username: req.admin.username },
    csrfToken: req.sessionToken,
  });
});

router.post('/login', authRateLimiter(), (req, res, next) => {
  try {
    purgeExpiredSessions();

    const username = cleanText(req.body?.username, {
      maxLength: 64,
      allowEmpty: false,
    });
    const password = req.body?.password;
    if (!username || typeof password !== 'string' || !password) {
      throw badRequest('Username and password are required');
    }

    const admin = getDb()
      .prepare('SELECT * FROM admins WHERE username = ?')
      .get(username);

    // Constant-ish failure path: still run a hash if user missing
    const hash =
      admin?.password_hash ||
      '$2a$12$invalidhashinvalidhashinvalidhashinvalidhaaaaaaaa';
    const ok = bcrypt.compareSync(password, hash);
    if (!admin || !ok) throw unauthorized('Invalid credentials');

    const { token, expiresAt } = createSession(admin.id);
    res.cookie(COOKIE_NAME, token, sessionCookieOptions(expiresAt));
    res.json({
      authenticated: true,
      admin: { id: admin.id, username: admin.username },
      csrfToken: token,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAdmin, requireCsrf, (req, res) => {
  destroySession(req.sessionToken);
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
  });
  res.json({ authenticated: false });
});

router.get('/stats', requireAdmin, (req, res) => {
  const db = getDb();
  const recordings = db
    .prepare('SELECT COUNT(*) AS count FROM recordings')
    .get().count;
  const tags = db.prepare('SELECT COUNT(*) AS count FROM tags').get().count;
  const withTranscript = db
    .prepare(
      `SELECT COUNT(*) AS count FROM recordings
       WHERE transcript IS NOT NULL AND trim(transcript) != ''`
    )
    .get().count;

  res.json({ recordings, tags, withTranscript });
});

module.exports = {
  name: 'admin',
  router,
};
