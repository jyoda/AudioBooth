import { api } from './api.js';
import { createRecorder } from './recorder.js';
import { createLiveTranscriber, isSpeechRecognitionAvailable } from './speech.js';
import { createLibrary } from './library.js';
import { createAdmin } from './admin.js';
import { showToast } from './toast.js';

const views = {
  record: document.getElementById('view-record'),
  library: document.getElementById('view-library'),
  admin: document.getElementById('view-admin'),
};

const navButtons = document.querySelectorAll('[data-nav]');
const recToggle = document.getElementById('rec-toggle');
const recTime = document.getElementById('rec-time');
const recStatus = document.getElementById('rec-status');
const recTitle = document.getElementById('rec-title');
const recTranscript = document.getElementById('rec-transcript');
const recSave = document.getElementById('rec-save');
const recDiscard = document.getElementById('rec-discard');
const meterCanvas = document.getElementById('meter-canvas');

let pendingBlob = null;
let pendingMeta = null;
let adminAuthenticated = false;

const admin = createAdmin({
  onAuthChange(authed) {
    adminAuthenticated = authed;
  },
});

const library = createLibrary({
  isAdmin: () => adminAuthenticated,
});

const transcriber = createLiveTranscriber({
  onPartial(text) {
    recTranscript.value = text;
  },
  onFinal(text) {
    recTranscript.value = text;
  },
  onError(err) {
    if (err.message === 'not-allowed') {
      showToast('Microphone or speech permission denied');
    }
  },
});

const recorder = createRecorder({
  canvas: meterCanvas,
  onTick(time) {
    recTime.textContent = time;
  },
  onStop({ blob, mimeType, durationMs }) {
    pendingBlob = blob;
    pendingMeta = { mimeType, durationMs };
    recSave.disabled = false;
    recDiscard.disabled = false;
    recStatus.textContent = 'Take ready — review transcript and save';
    transcriber.stop();
  },
});

function showView(name) {
  Object.entries(views).forEach(([key, el]) => {
    el.classList.toggle('is-active', key === name);
  });
  navButtons.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.nav === name);
  });
  if (name === 'library') library.refresh();
  if (name === 'admin') admin.refresh();
}

navButtons.forEach((btn) => {
  btn.addEventListener('click', () => showView(btn.dataset.nav));
});

document.getElementById('admin-open').addEventListener('click', () => {
  showView('admin');
});

function setRecordingUi(isRecording) {
  recToggle.classList.toggle('is-recording', isRecording);
  recToggle.setAttribute('aria-pressed', String(isRecording));
  recToggle.setAttribute(
    'aria-label',
    isRecording ? 'Stop recording' : 'Start recording'
  );
}

recToggle.addEventListener('click', async () => {
  if (recorder.recording) {
    recorder.stop();
    setRecordingUi(false);
    return;
  }

  try {
    pendingBlob = null;
    pendingMeta = null;
    recSave.disabled = true;
    recDiscard.disabled = true;
    recTranscript.value = '';
    recTime.textContent = '00:00';
    recStatus.textContent = isSpeechRecognitionAvailable()
      ? 'Listening & transcribing…'
      : 'Recording… (live transcription unavailable in this browser)';

    await recorder.start();
    setRecordingUi(true);
    if (transcriber.supported) {
      transcriber.start('');
    }
  } catch (err) {
    console.error(err);
    setRecordingUi(false);
    recStatus.textContent = 'Microphone unavailable';
    showToast('Could not access microphone');
  }
});

recDiscard.addEventListener('click', () => {
  pendingBlob = null;
  pendingMeta = null;
  recTranscript.value = '';
  recTitle.value = '';
  recTime.textContent = '00:00';
  recStatus.textContent = 'Discarded — ready for a new take';
  recSave.disabled = true;
  recDiscard.disabled = true;
  transcriber.abort();
});

recSave.addEventListener('click', async () => {
  if (!pendingBlob) return;

  const form = new FormData();
  const ext = (pendingMeta?.mimeType || '').includes('mp4') ? 'm4a' : 'webm';
  form.append('audio', pendingBlob, `recording.${ext}`);
  form.append(
    'title',
    recTitle.value.trim() || `Recording ${new Date().toLocaleString()}`
  );
  form.append('durationMs', String(pendingMeta?.durationMs || 0));
  form.append('transcript', recTranscript.value.trim());

  recSave.disabled = true;
  recStatus.textContent = 'Saving…';

  try {
    await api.createRecording(form);
    showToast('Recording saved');
    pendingBlob = null;
    pendingMeta = null;
    recTitle.value = '';
    recTranscript.value = '';
    recTime.textContent = '00:00';
    recStatus.textContent = 'Saved — ready for another take';
    recDiscard.disabled = true;
    showView('library');
  } catch (err) {
    recSave.disabled = false;
    recStatus.textContent = 'Save failed';
    showToast(err.message || 'Save failed');
  }
});

async function boot() {
  try {
    await admin.refresh();
  } catch (err) {
    console.warn(err);
    showToast('Could not reach server');
  }

  if (!isSpeechRecognitionAvailable()) {
    recStatus.textContent =
      'Ready — live speech-to-text is limited in this browser';
  }
}

boot();
