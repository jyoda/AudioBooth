'use strict';

class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function notFound(message = 'Not found') {
  return new AppError(message, 404, 'NOT_FOUND');
}

function badRequest(message = 'Bad request') {
  return new AppError(message, 400, 'BAD_REQUEST');
}

function unauthorized(message = 'Unauthorized') {
  return new AppError(message, 401, 'UNAUTHORIZED');
}

function forbidden(message = 'Forbidden') {
  return new AppError(message, 403, 'FORBIDDEN');
}

module.exports = {
  AppError,
  notFound,
  badRequest,
  unauthorized,
  forbidden,
};
