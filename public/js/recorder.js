/**
 * Microphone capture via MediaRecorder.
 * Keeps audio blobs ready for upload; meter draws from AnalyserNode.
 */

function pickMimeType() {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (window.MediaRecorder?.isTypeSupported?.(type)) return type;
  }
  return '';
}

function formatMs(ms) {
  const total = Math.floor(ms / 1000);
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function createRecorder({ canvas, onTick, onStop }) {
  let mediaStream = null;
  let mediaRecorder = null;
  let chunks = [];
  let startedAt = 0;
  let timerId = null;
  let audioCtx = null;
  let analyser = null;
  let rafId = null;
  let mimeType = '';

  function drawMeter() {
    if (!analyser || !canvas) return;
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);

    const styles = getComputedStyle(document.documentElement);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = styles.getPropertyValue('--panel').trim() || '#fff';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = styles.getPropertyValue('--wave').trim() || '#0f7a6e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const slice = width / data.length;
    for (let i = 0; i < data.length; i += 1) {
      const v = data[i] / 128;
      const y = (v * height) / 2;
      const x = i * slice;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    rafId = requestAnimationFrame(drawMeter);
  }

  async function start() {
    if (mediaRecorder?.state === 'recording') return;

    mimeType = pickMimeType();
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        channelCount: { ideal: 2 },
      },
    });

    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
    const source = audioCtx.createMediaStreamSource(mediaStream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    drawMeter();

    chunks = [];
    mediaRecorder = new MediaRecorder(
      mediaStream,
      mimeType ? { mimeType } : undefined
    );
    mimeType = mediaRecorder.mimeType || mimeType || 'audio/webm';

    mediaRecorder.ondataavailable = (e) => {
      if (e.data?.size) chunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const durationMs = Date.now() - startedAt;
      cleanupStream();
      onStop?.({ blob, mimeType, durationMs });
    };

    mediaRecorder.start(250);
    startedAt = Date.now();
    timerId = setInterval(() => {
      onTick?.(formatMs(Date.now() - startedAt));
    }, 250);
  }

  function stop() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    } else {
      cleanupStream();
    }
  }

  function cleanupStream() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    mediaStream?.getTracks().forEach((t) => t.stop());
    mediaStream = null;
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    analyser = null;
  }

  function discard() {
    chunks = [];
    stop();
  }

  return {
    start,
    stop,
    discard,
    formatMs,
    get recording() {
      return mediaRecorder?.state === 'recording';
    },
  };
}
