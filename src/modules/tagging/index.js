'use strict';

const express = require('express');
const service = require('./service');
const { requireAdmin, requireCsrf } = require('../../middleware/auth');
const { badRequest } = require('../../utils/errors');
const { cleanTagName } = require('../../utils/sanitize');

const router = express.Router();

router.get('/', (req, res) => {
  res.json({ tags: service.listTags() });
});

router.post(
  '/recordings/:id',
  requireAdmin,
  requireCsrf,
  (req, res, next) => {
    try {
      const name = cleanTagName(req.body?.name);
      if (!name) throw badRequest('Valid tag name is required');
      const tags = service.addTagToRecording(req.params.id, name, 'manual');
      res.status(201).json({ tags });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/recordings/:id/:tagId',
  requireAdmin,
  requireCsrf,
  (req, res, next) => {
    try {
      const tagId = Number(req.params.tagId);
      if (!Number.isInteger(tagId)) throw badRequest('Invalid tag id');
      const tags = service.removeTagFromRecording(req.params.id, tagId);
      res.json({ tags });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = {
  name: 'tags',
  mountPath: '/api/tags',
  router,
  service,
};
