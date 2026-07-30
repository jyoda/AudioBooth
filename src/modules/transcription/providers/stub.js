'use strict';

/**
 * Default server-side transcription provider.
 * Client-side Web Speech API is the primary STT path in v1.
 *
 * To add Whisper (or a cloud STT API):
 *  1. Create providers/whisper.js exporting { name, transcribe }
 *  2. Register it in providers/index.js
 *  3. Set TRANSCRIPTION_PROVIDER=whisper
 */

async function transcribe(/* filePath, options */) {
  return {
    status: 'not_configured',
    transcript: null,
    message:
      'Server-side transcription is not configured. ' +
      'Use browser speech recognition, or plug in a provider ' +
      '(see src/modules/transcription/providers/).',
  };
}

module.exports = {
  name: 'stub',
  transcribe,
};
