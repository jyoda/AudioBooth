import { api, setCsrfToken } from './api.js';
import { showToast } from './toast.js';

export function createAdmin({ onAuthChange, onThemeChange }) {
  const loginBlock = document.getElementById('admin-login-block');
  const sessionBlock = document.getElementById('admin-session-block');
  const loginForm = document.getElementById('login-form');
  const logoutBtn = document.getElementById('logout-btn');
  const adminName = document.getElementById('admin-name');
  const statsEl = document.getElementById('admin-stats');
  const themeOptions = document.getElementById('theme-options');

  let authenticated = false;
  let availableThemes = [];
  let activeTheme = 'light';

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0f171b' : '#0f7a6e');
    }
    onThemeChange?.(theme);
  }

  function renderThemes() {
    themeOptions.innerHTML = availableThemes
      .map((t) => {
        const selected = t.id === activeTheme;
        return `
          <div class="theme-option">
            <div>
              <strong>${t.label}</strong>
              <span>${t.description || ''}</span>
            </div>
            <button
              type="button"
              class="btn btn--small ${selected ? 'btn--primary' : 'btn--ghost'}"
              data-theme-id="${t.id}"
              ${selected ? 'disabled' : ''}
            >
              ${selected ? 'Active' : 'Use'}
            </button>
          </div>`;
      })
      .join('');
  }

  function renderSession() {
    loginBlock.classList.toggle('hidden', authenticated);
    sessionBlock.classList.toggle('hidden', !authenticated);
  }

  async function loadStats() {
    if (!authenticated) {
      statsEl.innerHTML = '';
      return;
    }
    try {
      const stats = await api.stats();
      statsEl.innerHTML = `
        <div class="stat"><strong>${stats.recordings}</strong><span>Recordings</span></div>
        <div class="stat"><strong>${stats.withTranscript}</strong><span>Transcribed</span></div>
        <div class="stat"><strong>${stats.tags}</strong><span>Tags</span></div>`;
    } catch {
      statsEl.innerHTML = '';
    }
  }

  async function refresh() {
    const [themeData, me] = await Promise.all([api.getTheme(), api.me()]);
    availableThemes = themeData.available || [];
    activeTheme = themeData.theme || 'light';
    applyTheme(activeTheme);
    renderThemes();

    authenticated = Boolean(me.authenticated);
    if (me.csrfToken) setCsrfToken(me.csrfToken);
    if (me.admin) adminName.textContent = me.admin.username;
    renderSession();
    await loadStats();
    onAuthChange?.(authenticated);
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-user').value.trim();
    const password = document.getElementById('login-pass').value;
    try {
      const result = await api.login(username, password);
      setCsrfToken(result.csrfToken);
      authenticated = true;
      adminName.textContent = result.admin.username;
      loginForm.reset();
      renderSession();
      await loadStats();
      onAuthChange?.(true);
      showToast('Signed in');
    } catch (err) {
      showToast(err.message || 'Login failed');
    }
  });

  logoutBtn.addEventListener('click', async () => {
    try {
      await api.logout();
    } catch {
      /* still clear local session UI */
    }
    setCsrfToken(null);
    authenticated = false;
    renderSession();
    onAuthChange?.(false);
    showToast('Signed out');
  });

  themeOptions.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-theme-id]');
    if (!btn) return;
    if (!authenticated) {
      showToast('Sign in as admin to change theme');
      return;
    }
    try {
      const result = await api.setTheme(btn.dataset.themeId);
      activeTheme = result.theme;
      availableThemes = result.available || availableThemes;
      applyTheme(activeTheme);
      renderThemes();
      showToast(`Theme set to ${activeTheme}`);
    } catch (err) {
      showToast(err.message || 'Could not change theme');
    }
  });

  return {
    refresh,
    isAdmin: () => authenticated,
  };
}
