/**
 * Thin API client shared by UI modules.
 */

let csrfToken = null;

export function setCsrfToken(token) {
  csrfToken = token;
}

export function getCsrfToken() {
  return csrfToken;
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (csrfToken && options.method && options.method !== 'GET') {
    headers.set('X-CSRF-Token', csrfToken);
  }

  const res = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers,
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  getTheme: () => request('/api/themes'),
  setTheme: (theme) =>
    request('/api/themes', {
      method: 'PUT',
      body: JSON.stringify({ theme }),
    }),

  me: () => request('/api/admin/me'),
  login: (username, password) =>
    request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request('/api/admin/logout', { method: 'POST' }),
  stats: () => request('/api/admin/stats'),

  listRecordings: (params = {}) => {
    const q = new URLSearchParams();
    if (params.q) q.set('q', params.q);
    if (params.tag) q.set('tag', params.tag);
    const qs = q.toString();
    return request(`/api/recordings${qs ? `?${qs}` : ''}`);
  },
  createRecording: (formData) =>
    request('/api/recordings', { method: 'POST', body: formData }),
  updateRecording: (id, body) =>
    request(`/api/recordings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteRecording: (id) =>
    request(`/api/recordings/${id}`, { method: 'DELETE' }),

  listTags: () => request('/api/tags'),
};
