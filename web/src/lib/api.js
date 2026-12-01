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

export function getToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function clearToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private mode */
  }
}

async function request(path, { method = 'GET', body, auth = true, timeout = 15000 } = {}) {
  const headers = { accept: 'application/json' };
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
    if (response.status === 401 && auth) {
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
