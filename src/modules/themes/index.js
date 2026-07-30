'use strict';

const express = require('express');
const service = require('./service');
const { requireAdmin, requireCsrf } = require('../../middleware/auth');
const { badRequest } = require('../../utils/errors');

const router = express.Router();

/** Public: current theme + available theme list */
router.get('/', (req, res) => {
  res.json({
    theme: service.getActiveTheme(),
    available: service.listThemes(),
  });
});

/** Admin: switch active theme */
router.put('/', requireAdmin, requireCsrf, (req, res, next) => {
  try {
    const { theme } = req.body || {};
    if (!theme || typeof theme !== 'string') {
      throw badRequest('theme is required');
    }
    const active = service.setActiveTheme(theme);
    res.json({ theme: active, available: service.listThemes() });
  } catch (err) {
    next(err);
  }
});

module.exports = {
  name: 'themes',
  router,
};
