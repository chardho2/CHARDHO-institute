// A WordPress install injects window.CHARDHO_WP before the bundle runs. The
// plugin exposes the same routes under /wp-json/chardho/v1/api/*, so the whole
// client works unchanged on PHP hosting.
const WP_CONFIG = typeof window !== 'undefined' ? window.CHARDHO_WP : null;
const BASE = (WP_CONFIG?.restUrl || import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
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
// when setItem throws, and mirror it into window.name so a reload of that
// preview tab can restore the session too. window.name is the only browser
// slot that survives a reload when both Web Storage and cookies are blocked.
const WINDOW_TOKEN_PREFIX = 'chardho.session.';
let memoryToken = null;

function readWindowToken() {
  try {
    if (typeof window === 'undefined') return null;
    // A window-level copy also covers bundlers/preview hosts that evaluate the
    // API module more than once: every copy reads the same window object.
    const direct = window.__chardhoSessionToken;
    if (typeof direct === 'string' && direct) return direct;
    const name = String(window.name || '');
    if (!name.startsWith(WINDOW_TOKEN_PREFIX)) return null;
    return name.slice(WINDOW_TOKEN_PREFIX.length) || null;
  } catch {
    return null;
  }
}

function writeWindowToken(value) {
  try {
    if (typeof window === 'undefined') return;
    window.__chardhoSessionToken = value || null;
    const name = String(window.name || '');
    // Never overwrite a window name owned by another app.
    if (value) window.name = `${WINDOW_TOKEN_PREFIX}${value}`;
    else if (name.startsWith(WINDOW_TOKEN_PREFIX)) window.name = '';
  } catch {
    /* the frame may forbid touching window.name */
  }
}

export function getToken() {
  if (memoryToken) return memoryToken;
  const windowToken = readWindowToken();
  if (windowToken) {
    memoryToken = windowToken;
    return windowToken;
  }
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
  writeWindowToken(memoryToken);
  try {
    if (memoryToken) sessionStorage.setItem(TOKEN_KEY, memoryToken);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage blocked — memory and window.name still cover this tab */
  }
}

export function clearToken() {
  setToken(null);
}

export const CLIENT_BUILD = 'web-2026-12-02c';

async function request(path, { method = 'GET', body, auth = true, timeout = 15000 } = {}) {
  const headers = { accept: 'application/json', 'x-chardho-client': CLIENT_BUILD };
  if (WP_CONFIG?.nonce) headers['x-wp-nonce'] = WP_CONFIG.nonce;
  const token = getToken();
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) {
    headers.authorization = `Bearer ${token}`;
    // Preview proxies and cross-origin redirects routinely strip the
    // Authorization header. A custom header survives them, so the server
    // accepts either one.
    headers['x-chardho-token'] = token;
  }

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
