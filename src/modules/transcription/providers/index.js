'use strict';

/**
 * Transcription provider factory.
 * Set TRANSCRIPTION_PROVIDER=stub|whisper (future) via env to switch.
 */

const stub = require('./stub');

const providers = {
  stub,
};

function getProvider() {
  const name = (process.env.TRANSCRIPTION_PROVIDER || 'stub').toLowerCase();
  const provider = providers[name];
  if (!provider) {
    console.warn(
      `Unknown TRANSCRIPTION_PROVIDER="${name}", falling back to stub`
    );
    return stub;
  }
  return provider;
}

function registerProvider(name, provider) {
  providers[name] = provider;
}

module.exports = { getProvider, registerProvider, providers };
