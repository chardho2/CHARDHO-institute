import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import config from '../config.js';
import { get } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rate-limit.js';
import { authenticate } from '../middleware/auth.js';
import { verifyPassword } from '../lib/passwords.js';
import { issueToken, revokeSession } from '../lib/tokens.js';
import { createOtp, verifyOtp } from '../lib/otp.js';
import { serializeUser } from '../lib/serialize.js';

const router = Router();

const loginSchema = z.object({
  role: z.enum(['student', 'faculty', 'admin']),
  identifier: z.string().trim().min(3).max(160),
  password: z.string().min(1).max(200),
  pin: z.string().trim().max(12).optional(),
});

const otpRequestSchema = z.object({
  identifier: z.string().trim().min(3).max(160),
});

const otpVerifySchema = z.object({
  identifier: z.string().trim().min(3).max(160),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

function safeCompare(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function findUser(role, identifier) {
  if (role === 'student') {
    return get(
      `SELECT * FROM users
       WHERE role = 'student' AND (email = ? COLLATE NOCASE OR UPPER(roll_no) = UPPER(?))`,
      identifier,
      identifier,
    );
  }
  return get('SELECT * FROM users WHERE role = ? AND email = ? COLLATE NOCASE', role, identifier);
}

function loginResponse(req, user) {
  const { token, expiresAt } = issueToken(user, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  return {
    token,
    tokenType: 'Bearer',
    expiresAt,
    user: serializeUser(user),
  };
}

// ------------------------------------------------------------- Password login
router.post('/login', authLimiter, validate({ body: loginSchema }), (req, res) => {
  const { role, identifier, password, pin } = req.body;
  const user = findUser(role, identifier);

  // Always compare something so timing does not reveal whether the user exists.
  const passwordOk = verifyPassword(password, user?.password_hash ?? '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinva');
  if (!user || !user.is_active || !passwordOk) {
    throw ApiError.unauthorized('Those credentials are not valid for this portal');
  }

  if (role === 'admin' && !safeCompare(pin ?? '', config.adminPin)) {
    throw new ApiError(401, 'pin_required', 'Enter the correct Hindupur campus PIN');
  }

  res.json({ data: loginResponse(req, user), message: `Welcome back, ${user.name}` });
});

// ------------------------------------------------------------------ OTP login
router.post('/otp/request', authLimiter, validate({ body: otpRequestSchema }), (req, res) => {
  const user = findUser('student', req.body.identifier);
  const generic = {
    data: { sent: true, channel: 'sms', expiresInSeconds: 600 },
    message: 'If that account exists, a 6-digit OTP has been sent to its registered mobile number.',
  };

  if (!user || !user.is_active) return res.json(generic);

  const code = createOtp(user.id, 'login');
  if (!config.isProduction) {
    console.log(`[otp] Login code for ${user.email}: ${code}`);
  }
  // The institute's SMS/WhatsApp gateway plugs in here. In demo mode the code
  // is returned so the published demo flow keeps working without an SMS bill.
  if (config.demoMode) {
    generic.data.demoCode = code;
    generic.message = `Demo mode: OTP ${code} (the published campus demo code also works).`;
  }
  return res.json(generic);
});

router.post('/otp/verify', authLimiter, validate({ body: otpVerifySchema }), (req, res) => {
  const { identifier, code } = req.body;
  const user = findUser('student', identifier);
  if (!user || !user.is_active) {
    throw ApiError.unauthorized('No active student account matches those details');
  }

  const result = verifyOtp(user.id, code, 'login');
  if (!result.ok) {
    const reason = result.reason === 'expired'
      ? 'That OTP has expired. Request a new one.'
      : 'That OTP is not valid. Please check and try again.';
    throw ApiError.unauthorized(reason);
  }

  res.json({ data: loginResponse(req, user), message: `Welcome back, ${user.name}` });
});

// --------------------------------------------------------------------- Me/logout
router.get('/me', authenticate, (req, res) => {
  res.json({ data: { user: serializeUser(req.user) } });
});

router.post('/logout', authenticate, (req, res) => {
  revokeSession(req.session.jti);
  res.json({ data: { loggedOut: true } });
});

export default router;
