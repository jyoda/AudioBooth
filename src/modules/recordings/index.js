'use strict';

const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const config = require('../../config');
const service = require('./service');
const tagging = require('../tagging/service');
const {
  requireAdmin,
  requireCsrf,
} = require('../../middleware/auth');
const { uploadRateLimiter } = require('../../middleware/security');
const { badRequest, notFound } = require('../../utils/errors');
const { cleanText } = require('../../utils/sanitize');

const router = express.Router();

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.webm';
    const safeExt = config.allowedExtensions.has(ext) ? ext : '.webm';
    cb(null, `${uuidv4()}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mimeOk = config.allowedMimeTypes.has(file.mimetype);
  const extOk = !ext || config.allowedExtensions.has(ext);

  if (mimeOk && extOk) {
    cb(null, true);
  } else {
    cb(badRequest('Unsupported audio type'));
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: config.maxUploadBytes,
    files: 1,
  },
});

function serialize(recording) {
  const tags = tagging.listTagsForRecording(recording.id);
  return {
    id: recording.id,
    title: recording.title,
    mimeType: recording.mime_type,
    durationMs: recording.duration_ms,
    fileSize: recording.file_size,
    transcript: recording.transcript,
    notes: recording.notes,
    createdAt: recording.created_at,
    updatedAt: recording.updated_at,
    audioUrl: `/api/recordings/${recording.id}/audio`,
    tags,
  };
}

router.get('/', (req, res, next) => {
  try {
    const q = cleanText(req.query.q, { maxLength: 100 });
    const tag = cleanText(req.query.tag, { maxLength: 40 });
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const rows = service.listRecordings({ q, tag, limit, offset });
    res.json({ recordings: rows.map(serialize) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', (req, res, next) => {
  try {
    const recording = service.getRecording(req.params.id);
    res.json({ recording: serialize(recording) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/audio', (req, res, next) => {
  try {
    const { absolutePath, mimeType, filename } = service.getAudioPath(
      req.params.id
    );

    if (!fs.existsSync(absolutePath)) {
      throw notFound('Audio file missing');
    }

    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${filename}"`
    );
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(absolutePath);
  } catch (err) {
    next(err);
  }
});

// Creating recordings is public (rate-limited + validated) so a booth
// or personal device can capture audio without an admin session.
// Destructive edits and theme changes remain admin-protected.
router.post(
  '/',
  uploadRateLimiter(),
  upload.single('audio'),
  (req, res, next) => {
    try {
      if (!req.file) throw badRequest('audio file is required');

      const title =
        cleanText(req.body?.title, { maxLength: 120, allowEmpty: false }) ||
        `Recording ${new Date().toLocaleString()}`;

      const durationMs = req.body?.durationMs
        ? Number(req.body.durationMs)
        : null;
      const transcript = cleanText(req.body?.transcript, {
        maxLength: 100_000,
      });
      const notes = cleanText(req.body?.notes, { maxLength: 2000 });

      const recording = service.createRecording({
        title,
        filename: req.file.filename,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        durationMs: Number.isFinite(durationMs) ? durationMs : null,
        transcript: transcript || null,
        notes: notes || null,
      });

      let tags = [];
      if (transcript) {
        tags = tagging.autoTagRecording(recording.id, transcript);
      }

      res.status(201).json({
        recording: { ...serialize(recording), tags },
      });
    } catch (err) {
      if (req.file) {
        fs.unlink(req.file.path, () => {});
      }
      next(err);
    }
  }
);

router.patch(
  '/:id',
  requireAdmin,
  requireCsrf,
  (req, res, next) => {
    try {
      const updates = {};
      if (req.body?.title !== undefined) {
        updates.title = cleanText(req.body.title, {
          maxLength: 120,
          allowEmpty: false,
        });
        if (!updates.title) throw badRequest('title cannot be empty');
      }
      if (req.body?.notes !== undefined) {
        updates.notes = cleanText(req.body.notes, { maxLength: 2000 });
      }
      if (req.body?.transcript !== undefined) {
        updates.transcript = cleanText(req.body.transcript, {
          maxLength: 100_000,
        });
      }

      const recording = service.updateRecording(req.params.id, updates);

      if (updates.transcript !== undefined) {
        tagging.autoTagRecording(recording.id, updates.transcript || '');
      }

      res.json({ recording: serialize(recording) });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  requireAdmin,
  requireCsrf,
  (req, res, next) => {
    try {
      service.deleteRecording(req.params.id);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);

module.exports = {
  name: 'recordings',
  router,
  service,
};
