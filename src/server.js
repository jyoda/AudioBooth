'use strict';

const fs = require('fs');
const config = require('./config');
const { createApp } = require('./app');
const { closeDb } = require('./db/connection');

fs.mkdirSync(config.uploadDir, { recursive: true });

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`AudioBooth listening on http://localhost:${config.port}`);
  console.log(`Environment: ${config.nodeEnv}`);
  console.log(`Theme system ready (admin can toggle light/dark)`);
});

function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
