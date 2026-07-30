'use strict';

const express = require('express');
const service = require('./service');
const tagging = require('../tagging/service');
const { requireAdmin, requireCsrf } = require('../../middleware/auth');
const { badRequest } = require('../../utils/errors');
const { cleanText } = require('../../utils/sanitize');

const router = express.Router();

/**
 * Save or update a transcript for a recording.
 * Primary path today: client Web Speech API result posted here.
 * Server-side providers can be plugged into service.transcribeFile later.
 */
router.put(
  '/:recordingId',
  requireAdmin,
  requireCsrf,
  (req, res, next) => {
    try {
      const transcript = cleanText(req.body?.transcript, {
        maxLength: 100_000,
        allowEmpty: true,
      });
      if (transcript == null) throw badRequest('transcript is required');

      const recording = service.saveTranscript(
        req.params.recordingId,
        transcript
      );
      const tags = tagging.autoTagRecording(recording.id, transcript);

      res.json({ recording, tags });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Optional server-side transcription hook.
 * Returns 501 until a provider is configured — keeps the API stable.
 */
router.post(
  '/:recordingId/run',
  requireAdmin,
  requireCsrf,
  async (req, res, next) => {
    try {
      const result = await service.runServerTranscription(
        req.params.recordingId
      );
      if (result.transcript) {
        tagging.autoTagRecording(req.params.recordingId, result.transcript);
      }
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = {
  name: 'transcription',
  router,
  service,
};
