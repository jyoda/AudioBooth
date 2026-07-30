/**
 * Browser speech-to-text wrapper (Web Speech API).
 * Primary transcription path in v1 — no server API key required.
 *
 * Support is strongest in Chromium-based browsers.
 * Safari/Firefox may be limited or unavailable; UI degrades gracefully.
 */

function getRecognitionConstructor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionAvailable() {
  return Boolean(getRecognitionConstructor());
}

/**
 * Create a continuous recognizer that appends final results.
 * @param {{ onPartial?: (text: string) => void, onFinal?: (text: string) => void, onError?: (err: Error) => void }} hooks
 */
export function createLiveTranscriber(hooks = {}) {
  const Recognition = getRecognitionConstructor();
  if (!Recognition) {
    return {
      supported: false,
      start() {},
      stop() {},
      abort() {},
    };
  }

  const recognition = new Recognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = navigator.language || 'en-US';

  let running = false;
  let baseline = '';

  recognition.onresult = (event) => {
    let interim = '';
    let finals = '';

    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const piece = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finals += `${piece} `;
      } else {
        interim += piece;
      }
    }

    if (finals) {
      baseline = `${baseline} ${finals}`.replace(/\s+/g, ' ').trim();
      hooks.onFinal?.(baseline);
    }

    const display = `${baseline} ${interim}`.replace(/\s+/g, ' ').trim();
    hooks.onPartial?.(display);
  };

  recognition.onerror = (event) => {
    if (event.error === 'aborted' || event.error === 'no-speech') return;
    hooks.onError?.(new Error(event.error || 'speech recognition error'));
  };

  recognition.onend = () => {
    // Chrome stops continuous mode periodically — restart while armed.
    if (running) {
      try {
        recognition.start();
      } catch {
        /* already started */
      }
    }
  };

  return {
    supported: true,
    start(existingText = '') {
      baseline = (existingText || '').trim();
      running = true;
      try {
        recognition.start();
      } catch {
        /* already started */
      }
    },
    stop() {
      running = false;
      try {
        recognition.stop();
      } catch {
        /* ignore */
      }
    },
    abort() {
      running = false;
      try {
        recognition.abort();
      } catch {
        /* ignore */
      }
    },
  };
}
