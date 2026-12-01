import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import config from '../config.js';
import { get, run } from '../db.js';

/**
 * Issue a signed access token and record the matching session so that it can
 * be revoked on logout.
 */
export function issueToken(user, { ip = null, userAgent = null } = {}) {
  const jti = randomUUID();
  const token = jwt.sign(
    { sub: user.id, role: user.role, jti },
    config.jwtSecret,
    {
      expiresIn: config.jwtExpiresIn,
      issuer: config.jwtIssuer,
      audience: config.jwtAudience,
    },
  );
  const { exp } = jwt.decode(token);
  const now = new Date();
  run(
    `INSERT INTO sessions (id, user_id, created_at, expires_at, ip, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`,
    jti,
    user.id,
    now.toISOString(),
    new Date(exp * 1000).toISOString(),
    ip,
    userAgent ? String(userAgent).slice(0, 255) : null,
  );
  return { token, expiresAt: new Date(exp * 1000).toISOString(), jti };
}

/** Verify a JWT's signature/claims. Throws on any problem. */
export function verifyToken(token) {
  const payload = jwt.verify(token, config.jwtSecret, {
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
  });
  const session = get('SELECT * FROM sessions WHERE id = ?', payload.jti);
  if (!session) throw new Error('Session not found');
  if (session.revoked_at) throw new Error('Session revoked');
  if (new Date(session.expires_at).getTime() <= Date.now()) throw new Error('Session expired');
  return payload;
}

const DOCUMENT_AUDIENCE = 'chardho-documents';

/**
 * A scoped, stateless token for an applicant uploading admission documents.
 * It grants access to one enrollment only and cannot be used on portal routes.
 */
export function issueDocumentToken(enrollmentId, { expiresIn = '7d' } = {}) {
  const token = jwt.sign(
    { enrollmentId, purpose: 'documents' },
    config.jwtSecret,
    { expiresIn, issuer: config.jwtIssuer, audience: DOCUMENT_AUDIENCE },
  );
  const { exp } = jwt.decode(token);
  return { token, expiresAt: new Date(exp * 1000).toISOString() };
}

export function verifyDocumentToken(token) {
  const payload = jwt.verify(token, config.jwtSecret, {
    issuer: config.jwtIssuer,
    audience: DOCUMENT_AUDIENCE,
  });
  if (payload.purpose !== 'documents' || !payload.enrollmentId) {
    throw new Error('Not a document token');
  }
  return payload;
}

export function revokeSession(jti) {
  run('UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL', new Date().toISOString(), jti);
}

export function revokeAllSessions(userId) {
  run(
    'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL',
    new Date().toISOString(),
    userId,
  );
}

/** Housekeeping: drop expired sessions. */
export function purgeExpiredSessions() {
  run('DELETE FROM sessions WHERE expires_at <= ?', new Date().toISOString());
}
