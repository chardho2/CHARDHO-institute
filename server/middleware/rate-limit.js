import rateLimit from 'express-rate-limit';
import config from '../config.js';

const jsonHandler = (message) => (_req, res) => {
  res.status(429).json({ error: { code: 'rate_limited', message } });
};

const shared = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.isTest,
};

/** Broad protection for every /api request. */
export const globalLimiter = rateLimit({
  ...shared,
  windowMs: config.rateLimits.globalWindowMs,
  limit: config.rateLimits.globalMax,
  handler: jsonHandler('Too many requests. Please try again in a few minutes.'),
});

/** Throttles login / OTP attempts. */
export const authLimiter = rateLimit({
  ...shared,
  windowMs: config.rateLimits.authWindowMs,
  limit: config.rateLimits.authMax,
  skipSuccessfulRequests: true,
  handler: jsonHandler('Too many sign-in attempts. Please wait 15 minutes and try again.'),
});

/** Throttles public write endpoints (enrollments, enquiries). */
export const writeLimiter = rateLimit({
  ...shared,
  windowMs: config.rateLimits.writeWindowMs,
  limit: config.rateLimits.writeMax,
  handler: jsonHandler('Too many submissions from this network. Please try again later.'),
});

/** Throttles public certificate lookups to curb enumeration. */
export const verifyLimiter = rateLimit({
  ...shared,
  windowMs: config.rateLimits.globalWindowMs,
  limit: 120,
  handler: jsonHandler('Too many verification attempts. Please slow down.'),
});

export default { globalLimiter, authLimiter, writeLimiter, verifyLimiter };
