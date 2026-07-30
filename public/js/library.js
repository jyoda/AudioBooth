import { api } from './api.js';
import { enableStereoPlayback, unlockAudio } from './stereoPlayer.js';
import { showToast } from './toast.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function formatDuration(ms) {
  if (!ms && ms !== 0) return '';
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function createLibrary({ isAdmin }) {
  const listEl = document.getElementById('recording-list');
  const emptyEl = document.getElementById('library-empty');
  const searchEl = document.getElementById('library-search');
  const tagFilterEl = document.getElementById('tag-filter');

  let activeTag = '';
  let search = '';
  let searchTimer = null;

  function renderTags(tags) {
    const all = [{ name: '', label: 'All' }, ...tags.map((t) => ({
      name: t.name,
      label: t.name,
    }))];

    tagFilterEl.innerHTML = all
      .map(
        (t) => `
        <button type="button" class="chip ${t.name === activeTag ? 'is-active' : ''}" data-tag="${escapeHtml(t.name)}">
          ${escapeHtml(t.label || 'All')}
        </button>`
      )
      .join('');
  }

  function renderRecordings(recordings) {
    if (!recordings.length) {
      listEl.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    listEl.innerHTML = recordings
      .map((r, index) => {
        const tags = (r.tags || [])
          .map((t) => `<span class="tag">${escapeHtml(t.name)}</span>`)
          .join('');
        const transcript = r.transcript
          ? `<div class="transcript">${escapeHtml(r.transcript)}</div>`
          : '';
        const dur = formatDuration(r.durationMs);
        const adminActions = isAdmin()
          ? `<button type="button" class="btn btn--danger btn--small" data-delete="${escapeHtml(r.id)}">Delete</button>`
          : '';

        return `
          <li class="recording-item" style="animation-delay: ${Math.min(index, 6) * 40}ms">
            <div>
              <h3 class="recording-item__title">${escapeHtml(r.title)}</h3>
              <div class="recording-item__meta">
                ${escapeHtml(formatDate(r.createdAt))}${dur ? ` · ${dur}` : ''}
              </div>
            </div>
            <div class="recording-item__tags">${tags || '<span class="recording-item__meta">No tags</span>'}</div>
            <div class="player">
              <audio controls preload="metadata" src="${escapeHtml(r.audioUrl)}" data-audio-id="${escapeHtml(r.id)}"></audio>
              <div class="player__hint">Stereo upmix on — both ears, even for mono takes</div>
            </div>
            ${transcript}
            <div class="actions">${adminActions}</div>
          </li>`;
      })
      .join('');

    listEl.querySelectorAll('audio').forEach((audio) => {
      audio.addEventListener(
        'play',
        async () => {
          await unlockAudio();
          enableStereoPlayback(audio);
        },
        { once: false }
      );
    });
  }

  async function refresh() {
    try {
      const [{ recordings }, { tags }] = await Promise.all([
        api.listRecordings({ q: search, tag: activeTag }),
        api.listTags(),
      ]);
      renderTags(tags);
      renderRecordings(recordings);
    } catch (err) {
      showToast(err.message || 'Could not load library');
    }
  }

  tagFilterEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tag]');
    if (!btn) return;
    activeTag = btn.dataset.tag || '';
    refresh();
  });

  searchEl.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      search = searchEl.value.trim();
      refresh();
    }, 220);
  });

  listEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete]');
    if (!btn) return;
    if (!isAdmin()) {
      showToast('Sign in as admin to delete');
      return;
    }
    if (!confirm('Delete this recording permanently?')) return;
    try {
      await api.deleteRecording(btn.dataset.delete);
      showToast('Recording deleted');
      refresh();
    } catch (err) {
      showToast(err.message || 'Delete failed');
    }
  });

  return { refresh };
}
