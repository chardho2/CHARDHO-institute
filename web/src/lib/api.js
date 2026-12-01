const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
export const API_BASE = BASE;
export const TOKEN_KEY = 'chardho.token';

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// Session storage is the normal place for the tab's Bearer token, but some
// embedded previews and strict privacy modes block storage entirely. Keep a
// module-level copy so a successful sign-in still works for this page even
// when setItem throws.
let memoryToken = null;

export function getToken() {
  if (memoryToken) return memoryToken;
  try {
    const stored = sessionStorage.getItem(TOKEN_KEY);
    if (stored) memoryToken = stored;
    return stored;
  } catch {
    return null;
  }
}

export function setToken(value) {
  memoryToken = value || null;
  try {
    if (memoryToken) sessionStorage.setItem(TOKEN_KEY, memoryToken);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage blocked — the in-memory token still covers this page */
  }
}

export function clearToken() {
  setToken(null);
}

export const CLIENT_BUILD = 'web-2026-12-01';

async function request(path, { method = 'GET', body, auth = true, timeout = 15000 } = {}) {
  const headers = { accept: 'application/json', 'x-chardho-client': CLIENT_BUILD };
  const token = getToken();
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      credentials: 'same-origin',
    });
  } catch (error) {
    throw new ApiError(
      error.name === 'AbortError'
        ? 'The campus server took too long to respond. Please try again.'
        : 'Could not reach the campus server. Check your connection and try again.',
      0,
      'network_error',
    );
  } finally {
    clearTimeout(timer);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const info = payload?.error || {};
    // A slow 401 from an old session must not wipe a token that was issued
    // after that request started (for example, a user signing in again while
    // stale admin requests are still in flight).
    if (response.status === 401 && auth && token && getToken() === token) {
      clearToken();
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('chardho:session-expired'));
    }
    throw new ApiError(info.message || `Request failed (${response.status})`, response.status, info.code, info.details);
  }

  return payload || {};
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path) => request(path, { method: 'DELETE' }),
  request,
};
