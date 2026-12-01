import { get } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { verifyDocumentToken, verifyToken } from '../lib/tokens.js';

function bearer(req) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (token && scheme.toLowerCase() === 'bearer') return token;
  // Preview proxies can strip Authorization; mirror the token header.
  return req.get('x-chardho-token') || null;
}

/**
 * Accept either a scoped document token (public applicant) or a normal student
 * portal session. Admins must use the /api/admin/document routes instead.
 */
export function authenticateDocuments(req, _res, next) {
  const token = bearer(req);
  if (!token) return next(ApiError.unauthorized('Provide a document access token or sign in'));

  try {
    const payload = verifyDocumentToken(token);
    const enrollment = get('SELECT * FROM enrollments WHERE id = ?', payload.enrollmentId);
    if (!enrollment) return next(ApiError.unauthorized('That document link is no longer valid'));
    req.documentEnrollment = enrollment;
    return next();
  } catch {
    /* not a document token — try a normal portal session below */
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(ApiError.unauthorized('That document link or session has expired'));
  }
  const user = get('SELECT * FROM users WHERE id = ?', payload.sub);
  if (!user || !user.is_active) return next(ApiError.unauthorized('Account not found or disabled'));
  if (user.role !== 'student') {
    return next(ApiError.forbidden('Document uploads are for students and applicants'));
  }
  req.user = user;
  req.session = { jti: payload.jti };
  return next();
}

/** The enrollment a request is allowed to read or modify. */
export function resolveDocumentEnrollment(req) {
  if (req.documentEnrollment) return req.documentEnrollment;
  if (!req.user) throw ApiError.unauthorized();

  const requested = req.query.enrollmentId || req.get('x-enrollment-id');
  if (requested) {
    const enrollment = get(
      'SELECT * FROM enrollments WHERE id = ? AND user_id = ?',
      String(requested),
      req.user.id,
    );
    if (!enrollment) throw ApiError.notFound('No enrollment matches this student');
    return enrollment;
  }

  const latest = get(
    'SELECT * FROM enrollments WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
    req.user.id,
  );
  if (!latest) throw ApiError.notFound('No enrollment is linked to this student account yet');
  return latest;
}

export default { authenticateDocuments, resolveDocumentEnrollment };
