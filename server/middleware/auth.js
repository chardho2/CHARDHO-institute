import { get } from '../db.js';
import { verifyToken } from '../lib/tokens.js';
import { ApiError } from '../lib/errors.js';
import { readSessionCookie } from '../lib/session-cookie.js';

/**
 * Extract and verify the session token, then load the current user. The
 * Authorization header is preferred; the HttpOnly cookie is the fallback that
 * keeps sandboxed previews (where Web Storage throws) signed in.
 */
export function authenticate(req, _res, next) {
  const header = req.get('authorization') || '';
  const [scheme, bearer] = header.split(' ');
  const bearerToken = bearer && scheme.toLowerCase() === 'bearer' ? bearer : null;
  // Some preview proxies strip Authorization on redirect. The custom header
  // carries the same signed token and is accepted as a fallback.
  const headerToken = req.get('x-chardho-token') || null;
  const cookieToken = readSessionCookie(req);
  const token = bearerToken || headerToken || cookieToken;
  if (!token) {
    return next(ApiError.unauthorized('Sign in to continue'));
  }
  req.authSource = bearerToken ? 'bearer' : headerToken ? 'header' : 'cookie';

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(ApiError.unauthorized('Your session is invalid or has expired'));
  }

  const user = get('SELECT * FROM users WHERE id = ?', payload.sub);
  if (!user || !user.is_active) {
    return next(ApiError.unauthorized('Account not found or disabled'));
  }

  req.user = user;
  req.session = { jti: payload.jti };
  return next();
}

/** Restrict a route to one or more roles. Requires authenticate() first. */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden(`This endpoint is restricted to: ${roles.join(', ')}`));
    }
    return next();
  };
}

export default { authenticate, requireRole };
