'use strict';

const { AppError } = require('../utils/errors');
const config = require('../config');

function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
  }

  if (err.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'File too large'
        : 'Upload error';
    return res.status(400).json({ error: message, code: 'UPLOAD_ERROR' });
  }

  console.error(err);
  res.status(500).json({
    error: config.isProd ? 'Internal server error' : err.message,
    code: 'INTERNAL_ERROR',
  });
}

module.exports = { notFoundHandler, errorHandler };
