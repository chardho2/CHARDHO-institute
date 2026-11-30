import { get } from '../db.js';
import { verifyToken } from '../lib/tokens.js';
import { ApiError } from '../lib/errors.js';

/** Extract and verify the bearer token, then load the current user. */
export function authenticate(req, _res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (!token || scheme.toLowerCase() !== 'bearer') {
    return next(ApiError.unauthorized('Provide a Bearer access token'));
  }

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
