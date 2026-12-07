import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import config from '../config.js';
import { all, get } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rate-limit.js';
import { authenticate } from '../middleware/auth.js';
import { verifyPassword } from '../lib/passwords.js';
import { issueToken, revokeSession } from '../lib/tokens.js';
import { createOtp, verifyOtp } from '../lib/otp.js';
import { verifyGoogleIdToken } from '../lib/google.js';
import { serializeUser } from '../lib/serialize.js';
import { normalizePhone } from '../lib/phone.js';
import { setSessionCookie, clearSessionCookie } from '../lib/session-cookie.js';

const router = Router();

const loginSchema = z.object({
  role: z.enum(['student', 'faculty', 'admin']),
  identifier: z.string().trim().min(3).max(160),
  password: z.string().min(1).max(200),
  pin: z.string().trim().max(12).optional(),
});

const otpRequestSchema = z.object({
  identifier: z.string().trim().min(3).max(160),
  role: z.enum(['student', 'faculty', 'admin']).default('student'),
});

const otpVerifySchema = z.object({
  identifier: z.string().trim().min(3).max(160),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  role: z.enum(['student', 'faculty', 'admin']).default('student'),
  pin: z.string().trim().max(12).optional(),
});

const googleSchema = z.object({
  credential: z.string().trim().min(20).max(8192),
});

function safeCompare(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function findUser(role, identifier) {
  const value = String(identifier ?? '').trim();

  const byEmailOrRoll = role === 'student'
    ? get(
        `SELECT * FROM users
         WHERE role = 'student' AND (LOWER(email) = LOWER(?) OR UPPER(roll_no) = UPPER(?))`,
        value,
        value,
      )
    : get('SELECT * FROM users WHERE role = ? AND LOWER(email) = LOWER(?)', role, value);
  if (byEmailOrRoll) return byEmailOrRoll;

  // Mobile numbers are stored in different shapes (with +91, spaces, a local
  // trunk 0 or a bare 10-digit number), so compare normalised values rather
  // than relying on the stored string. The role filter keeps the same number
  // from crossing portals; emails never take this path.
  const phone = value.includes('@') ? null : normalizePhone(value);
  if (!phone) return null;
  const candidates = all(
    'SELECT * FROM users WHERE role = ? AND is_active = 1 AND phone IS NOT NULL ORDER BY created_at, id',
    role,
  );
  return candidates.find((user) => normalizePhone(user.phone) === phone) ?? null;
}

function loginResponse(req, res, user) {
  const { token, expiresAt } = issueToken(user, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  setSessionCookie(req, res, token, expiresAt);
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

  res.json({ data: loginResponse(req, res, user), message: `Welcome back, ${user.name}` });
});

// ------------------------------------------------------------------ OTP login
router.post('/otp/request', authLimiter, validate({ body: otpRequestSchema }), (req, res) => {
  const user = findUser(req.body.role, req.body.identifier);
  const generic = {
    data: { sent: true, channel: 'registered_contact', expiresInSeconds: 600 },
    message: 'If an active account matches those details, a 6-digit OTP has been generated for the contact on record.',
  };

  if (!user || !user.is_active) return res.json(generic);

  const code = createOtp(user.id, 'login');
  if (!config.isProduction) {
    console.log(`[otp] Login code for ${user.email}: ${code}`);
  }
  // The institute's SMS/email gateway plugs in here. In demo mode the code
  // is returned so the published demo flow keeps working without an SMS bill.
  if (config.demoMode) {
    generic.data.demoCode = code;
    generic.message = `Demo mode: OTP ${code} (the published campus demo code also works).`;
  }
  return res.json(generic);
});

router.post('/otp/verify', authLimiter, validate({ body: otpVerifySchema }), (req, res) => {
  const { identifier, code, role, pin } = req.body;
  const user = findUser(role, identifier);
  if (!user || !user.is_active) {
    throw ApiError.unauthorized('No active account matches those details');
  }

  if (role === 'admin' && !safeCompare(pin ?? '', config.adminPin)) {
    throw new ApiError(401, 'pin_required', 'Enter the correct Hindupur campus PIN');
  }

  const result = verifyOtp(user.id, code, 'login');
  if (!result.ok) {
    const reason = result.reason === 'expired'
      ? 'That OTP has expired. Request a new one.'
      : 'That OTP is not valid. Please check and try again.';
    throw ApiError.unauthorized(reason);
  }

  res.json({ data: loginResponse(req, res, user), message: `Welcome back, ${user.name}` });
});

// ----------------------------------------------------------------- Google
router.get('/google/config', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    data: {
      enabled: Boolean(config.googleClientId),
      clientId: config.googleClientId || null,
    },
  });
});

router.post('/google', authLimiter, validate({ body: googleSchema }), async (req, res, next) => {
  try {
    const profile = await verifyGoogleIdToken(req.body.credential, {
      clientId: config.googleClientId,
    });
    const user = get('SELECT * FROM users WHERE LOWER(email) = LOWER(?)', profile.email);
    if (!user || !user.is_active) {
      throw new ApiError(
        403,
        'account_not_provisioned',
        'No active Chardho account uses that Google email. Ask the campus office to add it.',
      );
    }
    if (user.role === 'admin') {
      throw new ApiError(
        403,
        'google_admin_requires_pin',
        'Administrator accounts must sign in with a password and the campus PIN.',
      );
    }
    res.json({
      data: loginResponse(req, res, user),
      message: `Signed in with Google as ${user.name}`,
    });
  } catch (error) {
    next(error);
  }
});

// --------------------------------------------------------------------- Me/logout
router.get('/me', authenticate, (req, res) => {
  res.json({ data: { user: serializeUser(req.user) } });
});

router.post('/logout', authenticate, (req, res) => {
  revokeSession(req.session.jti);
  clearSessionCookie(req, res);
  res.json({ data: { loggedOut: true } });
});

export default router;
