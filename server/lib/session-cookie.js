/**
 * The portal keeps its JWT in memory/sessionStorage, but embedded previews and
 * strict privacy modes can block Web Storage entirely. Mirroring the same
 * session into an HttpOnly cookie lets the browser carry it automatically, so a
 * signed-in page keeps working even when JavaScript storage is unavailable.
 *
 * SameSite=Lax and the JSON-only API keep this cookie out of cross-site form
 * posts; it is an authentication convenience, not a CORS credential.
 */
export const SESSION_COOKIE = 'chardho_session';

function useSecureCookie(req) {
  return Boolean(req.secure) || req.get('x-forwarded-proto') === 'https';
}

export function readSessionCookie(req) {
  const header = req.headers?.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== SESSION_COOKIE) continue;
    const value = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}

export function setSessionCookie(req, res, token, expiresAt) {
  const maxAge = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: useSecureCookie(req),
    path: '/',
    maxAge,
  });
}

export function clearSessionCookie(req, res) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: useSecureCookie(req),
    path: '/',
  });
}

export default { SESSION_COOKIE, readSessionCookie, setSessionCookie, clearSessionCookie };
