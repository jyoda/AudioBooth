'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

describe('themes service', () => {
  let tmpDir;
  let service;
  let closeDb;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audiobooth-'));
    process.env.DATABASE_PATH = path.join(tmpDir, 'test.db');
    process.env.SESSION_SECRET = 'test-secret-not-for-production';
    process.env.NODE_ENV = 'test';

    // Fresh module loads pick up env
    delete require.cache[require.resolve('../src/config')];
    delete require.cache[require.resolve('../src/db/connection')];
    delete require.cache[require.resolve('../src/db/migrate')];
    delete require.cache[require.resolve('../src/modules/themes/service')];

    const { migrate } = require('../src/db/migrate');
    ({ closeDb } = require('../src/db/connection'));
    service = require('../src/modules/themes/service');
    migrate();
  });

  after(() => {
    closeDb();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('defaults to light', () => {
    assert.equal(service.getActiveTheme(), 'light');
  });

  it('switches to dark', () => {
    assert.equal(service.setActiveTheme('dark'), 'dark');
    assert.equal(service.getActiveTheme(), 'dark');
  });

  it('rejects unknown themes', () => {
    assert.throws(() => service.setActiveTheme('neon'), /Unknown theme/);
  });

  it('lists built-in themes', () => {
    const ids = service.listThemes().map((t) => t.id);
    assert.ok(ids.includes('light'));
    assert.ok(ids.includes('dark'));
  });
});
