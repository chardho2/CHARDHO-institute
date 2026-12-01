import { ApiError } from './api';

const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
export const DOCUMENT_TOKEN_KEY = 'chardho.docToken';

// Same in-memory fallback as the main API token: a preview that blocks
// sessionStorage can still upload and review documents during this visit.
let memoryDocumentToken = null;

export function getDocumentToken() {
  if (memoryDocumentToken) return memoryDocumentToken;
  try {
    const stored = sessionStorage.getItem(DOCUMENT_TOKEN_KEY);
    if (stored) memoryDocumentToken = stored;
    return stored;
  } catch {
    return null;
  }
}

export function storeDocumentToken(token) {
  memoryDocumentToken = token || null;
  try {
    if (memoryDocumentToken) sessionStorage.setItem(DOCUMENT_TOKEN_KEY, memoryDocumentToken);
    else sessionStorage.removeItem(DOCUMENT_TOKEN_KEY);
  } catch {
    /* storage blocked — the in-memory token still covers this page */
  }
}

async function errorFrom(response) {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const info = payload?.error || {};
  return new ApiError(
    info.message || `Request failed (${response.status})`,
    response.status,
    info.code,
    info.details,
  );
}

async function request(path, { method = 'GET', body, token, raw = false, headers: extraHeaders = {} } = {}) {
  const headers = { accept: 'application/json', ...extraHeaders };
  if (token) {
    headers.authorization = `Bearer ${token}`;
    headers['x-chardho-token'] = token;
  }
  let payload = body;
  if (body !== undefined && !raw) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  let response;
  try {
    response = await fetch(`${BASE}/api/documents${path}`, {
      method,
      headers,
      body: payload,
      signal: controller.signal,
      credentials: 'same-origin',
    });
  } catch (error) {
    throw new ApiError(
      error.name === 'AbortError'
        ? 'The upload took too long. Try a smaller file or a stronger connection.'
        : 'Could not reach the campus server. Check your connection and try again.',
      0,
      'network_error',
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) throw await errorFrom(response);
  return response.json();
}

export const documentsApi = {
  state(token) {
    return request('/', { token });
  },
  session(reference, phone) {
    return request('/session', { method: 'POST', body: { reference, phone } });
  },
  upload(token, type, file) {
    return request('/', {
      method: 'POST',
      token,
      raw: true,
      body: file,
      headers: {
        'content-type': file.type,
        'x-document-type': type,
        'x-file-name': encodeURIComponent(file.name),
      },
    });
  },
  remove(token, id) {
    return request(`/${encodeURIComponent(id)}`, { method: 'DELETE', token });
  },
  async file(token, id) {
    const response = await fetch(`${BASE}/api/documents/${encodeURIComponent(id)}/file`, {
      headers: { authorization: `Bearer ${token}`, 'x-chardho-token': token },
      credentials: 'same-origin',
    });
    if (!response.ok) throw await errorFrom(response);
    return response.blob();
  },
};
