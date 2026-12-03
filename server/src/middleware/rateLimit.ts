import rateLimit from 'express-rate-limit';

const base = {
  standardHeaders: 'draft-7' as const,
  legacyHeaders: false,
};

export const globalLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 600,
  message: { success: false, message: 'Too many requests. Please slow down.', code: 'RATE_LIMITED' },
});

/** Strict limiter for credential endpoints (login, register, forgot/reset password). */
export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: { success: false, message: 'Too many attempts. Try again in a few minutes.', code: 'RATE_LIMITED' },
});
