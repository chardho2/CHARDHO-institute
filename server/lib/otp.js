import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import config from '../config.js';
import { get, run } from '../db.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function hashCode(code) {
  return createHmac('sha256', config.jwtSecret).update(String(code)).digest('hex');
}

function safeEqualHex(a, b) {
  const left = Buffer.from(String(a), 'utf8');
  const right = Buffer.from(String(b), 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Create and persist a 6-digit OTP; returns the plain code (never stored). */
export function createOtp(userId, purpose = 'login') {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const now = Date.now();
  run(
    'UPDATE otp_codes SET consumed_at = ? WHERE user_id = ? AND purpose = ? AND consumed_at IS NULL',
    new Date(now).toISOString(),
    userId,
    purpose,
  );
  run(
    `INSERT INTO otp_codes (user_id, code_hash, purpose, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    userId,
    hashCode(code),
    purpose,
    new Date(now + OTP_TTL_MS).toISOString(),
    new Date(now).toISOString(),
  );
  return code;
}

/**
 * Verify an OTP. In demo mode the published campus demo code is also accepted
 * for demo accounts, matching the behaviour the static site advertises.
 */
export function verifyOtp(userId, code, purpose = 'login') {
  const record = get(
    `SELECT * FROM otp_codes
     WHERE user_id = ? AND purpose = ? AND consumed_at IS NULL
     ORDER BY id DESC LIMIT 1`,
    userId,
    purpose,
  );

  if (config.demoMode && code === config.demoOtp) return { ok: true, demo: true };
  if (!record) return { ok: false, reason: 'no_code' };
  if (record.attempts >= MAX_ATTEMPTS) return { ok: false, reason: 'too_many_attempts' };
  if (new Date(record.expires_at).getTime() <= Date.now()) return { ok: false, reason: 'expired' };

  if (!safeEqualHex(record.code_hash, hashCode(code))) {
    run('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', record.id);
    return { ok: false, reason: 'invalid' };
  }

  run('UPDATE otp_codes SET consumed_at = ? WHERE id = ?', new Date().toISOString(), record.id);
  return { ok: true, demo: false };
}

export default { createOtp, verifyOtp };
