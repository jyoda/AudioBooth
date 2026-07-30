'use strict';

/**
 * Lightweight module registry.
 * Each feature module exports { name, router?, init? }.
 * Adding a feature = drop a folder under modules/ and register it here.
 */

const recordings = require('./recordings');
const transcription = require('./transcription');
const tagging = require('./tagging');
const themes = require('./themes');
const admin = require('./admin');

/** Ordered list of feature modules mounted under /api */
const modules = [recordings, transcription, tagging, themes, admin];

/**
 * Mount every module that provides a router.
 * @param {import('express').Application} app
 * @param {object} context Shared services (db helpers, other modules)
 */
function registerModules(app, context = {}) {
  for (const mod of modules) {
    if (typeof mod.init === 'function') {
      mod.init(context);
    }
    if (mod.router) {
      const mountPath = mod.mountPath || `/api/${mod.name}`;
      app.use(mountPath, mod.router);
      console.log(`Mounted module: ${mod.name} at ${mountPath}`);
    }
  }
}

module.exports = { modules, registerModules };
