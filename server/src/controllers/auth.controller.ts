import crypto from 'crypto';
import type { CookieOptions, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import type { Types } from 'mongoose';
import { env, isProd } from '../config/env';
import { RefreshSession } from '../models/RefreshSession';
import { User } from '../models/User';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../utils/audit';
import { mail } from '../utils/mailer';
import { randomToken, sha256, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/tokens';

const REFRESH_COOKIE = 'gf_rt';
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const ROTATION_GRACE_MS = 10_000; // tolerate two tabs refreshing at the same moment

const baseCookie: CookieOptions = {
  httpOnly: true,
  secure: isProd || env.COOKIE_SAMESITE === 'none',
  sameSite: env.COOKIE_SAMESITE,
  path: '/api/auth',
};

// A real bcrypt hash used to keep login timing constant when the email does not exist
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

async function issueSession(req: Request, res: Response, userId: Types.ObjectId | string, family?: string) {
  const fam = family ?? crypto.randomUUID();
  const token = signRefreshToken(String(userId), fam);
  await RefreshSession.create({
    user: userId,
    family: fam,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000),
    userAgent: req.get('user-agent')?.slice(0, 255),
    ip: req.ip,
  });
  res.cookie(REFRESH_COOKIE, token, { ...baseCookie, maxAge: env.REFRESH_TOKEN_TTL_DAYS * 86_400_000 });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE, baseCookie);
}

function currentFamily(req: Request): string | undefined {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) return undefined;
  try {
    return verifyRefreshToken(token).fid;
  } catch {
    return undefined;
  }
}

const revokeFamily = (family: string) =>
  RefreshSession.updateMany({ family, revokedAt: { $exists: false } }, { revokedAt: new Date() });

const revokeAllForUser = (userId: string, exceptFamily?: string) =>
  RefreshSession.updateMany(
    { user: userId, revokedAt: { $exists: false }, ...(exceptFamily ? { family: { $ne: exceptFamily } } : {}) },
    { revokedAt: new Date() },
  );

// ---------------------------------------------------------------------------

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  if (await User.exists({ email })) {
    throw new ApiError(409, 'An account with this email already exists', 'EMAIL_TAKEN');
  }

  const verifyToken = randomToken();
  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: 'member',
    emailVerificationToken: sha256(verifyToken),
    emailVerificationExpires: new Date(Date.now() + 24 * 3_600_000),
  });
  void mail.verifyEmail(user, verifyToken);
  audit(req, 'auth.register', 'User', user.id, undefined, { id: user.id, label: `${user.name} <${user.email}>` });

  if (env.REQUIRE_EMAIL_VERIFICATION) {
    res.status(201).json({
      success: true,
      message: 'Account created. Check your inbox to verify your email before signing in.',
      data: { user, accessToken: null },
    });
    return;
  }

  await issueSession(req, res, user._id);
  res.status(201).json({
    success: true,
    message: 'Welcome to GymFlow! Please verify your email.',
    data: { user, accessToken: signAccessToken(user) },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password +failedLoginAttempts +lockUntil');

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    const mins = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60_000);
    throw new ApiError(423, `Too many failed attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`, 'ACCOUNT_LOCKED');
  }

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
      user.lockUntil = new Date(Date.now() + LOCK_MS);
      user.failedLoginAttempts = 0;
    }
    await user.save();
    audit(req, 'auth.login_failed', 'User', user.id, undefined, { id: user.id, label: `${user.name} <${user.email}>` });
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (user.status !== 'active') throw new ApiError(403, 'Your account has been suspended. Contact the front desk.', 'ACCOUNT_SUSPENDED');
  if (env.REQUIRE_EMAIL_VERIFICATION && !user.emailVerified) {
    throw new ApiError(403, 'Please verify your email before signing in.', 'EMAIL_NOT_VERIFIED');
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.lastLoginAt = new Date();
  await user.save();

  await issueSession(req, res, user._id);
  audit(req, 'auth.login', 'User', user.id, undefined, { id: user.id, label: `${user.name} <${user.email}>` });
  res.json({ success: true, data: { user, accessToken: signAccessToken(user) } });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (!token) throw new ApiError(401, 'Not signed in', 'NO_REFRESH_TOKEN');

  let family: string;
  try {
    family = verifyRefreshToken(token).fid;
  } catch {
    clearRefreshCookie(res);
    throw new ApiError(401, 'Session expired. Please sign in again.', 'INVALID_REFRESH_TOKEN');
  }

  const session = await RefreshSession.findOne({ tokenHash: sha256(token) });
  const reused =
    !session ||
    !!session.revokedAt ||
    (!!session.rotatedAt && Date.now() - session.rotatedAt.getTime() > ROTATION_GRACE_MS);

  if (reused) {
    // A rotated/revoked token was presented again: assume theft and kill the whole family
    await revokeFamily(family);
    clearRefreshCookie(res);
    throw new ApiError(401, 'Session expired. Please sign in again.', 'REFRESH_REUSED');
  }

  const user = await User.findById(session.user).select('role status');
  if (!user || user.status !== 'active') {
    await revokeFamily(family);
    clearRefreshCookie(res);
    throw new ApiError(401, 'Session expired. Please sign in again.', 'NO_USER');
  }

  if (!session.rotatedAt) {
    session.rotatedAt = new Date();
    await session.save();
  }
  await issueSession(req, res, user._id, session.family);
  res.json({ success: true, data: { accessToken: signAccessToken(user) } });
});

export const logout = asyncHandler(async (req, res) => {
  const family = currentFamily(req);
  if (family) await revokeFamily(family);
  clearRefreshCookie(res);
  res.json({ success: true, message: 'Signed out' });
});

export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user!.id).populate('assignedTrainer', 'name email phone');
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, data: user });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new ApiError(404, 'User not found');
  Object.assign(user, req.body);
  await user.save();
  res.json({ success: true, message: 'Profile updated', data: user });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    emailVerificationToken: sha256(req.body.token),
    emailVerificationExpires: { $gt: new Date() },
  }).select('+emailVerificationToken +emailVerificationExpires');
  if (!user) throw new ApiError(400, 'This verification link is invalid or has expired', 'INVALID_TOKEN');

  user.emailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();
  res.json({ success: true, message: 'Email verified. You are all set!' });
});

export const resendVerification = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user!.id).select('+emailVerificationToken +emailVerificationExpires');
  if (!user) throw new ApiError(404, 'User not found');
  if (user.emailVerified) throw new ApiError(400, 'Your email is already verified', 'ALREADY_VERIFIED');

  const token = randomToken();
  user.emailVerificationToken = sha256(token);
  user.emailVerificationExpires = new Date(Date.now() + 24 * 3_600_000);
  await user.save();
  void mail.verifyEmail(user, token);
  res.json({ success: true, message: 'Verification email sent' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email, status: 'active' });
  if (user) {
    const token = randomToken();
    user.passwordResetToken = sha256(token);
    user.passwordResetExpires = new Date(Date.now() + 30 * 60_000);
    await user.save();
    void mail.resetPassword(user, token);
    audit(req, 'auth.forgot_password', 'User', user.id, undefined, { id: user.id, label: `${user.name} <${user.email}>` });
  }
  // Same response either way so attackers cannot discover which emails are registered
  res.json({ success: true, message: 'If an account exists for that email, a reset link is on its way.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    passwordResetToken: sha256(req.body.token),
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires +failedLoginAttempts +lockUntil');
  if (!user) throw new ApiError(400, 'This reset link is invalid or has expired', 'INVALID_TOKEN');

  user.password = req.body.password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.emailVerified = true; // they just proved they own the inbox
  await user.save();

  await revokeAllForUser(user.id);
  clearRefreshCookie(res);
  audit(req, 'auth.reset_password', 'User', user.id, undefined, { id: user.id, label: `${user.name} <${user.email}>` });
  res.json({ success: true, message: 'Password updated. You can sign in now.' });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user!.id).select('+password');
  if (!user) throw new ApiError(404, 'User not found');

  if (!(await bcrypt.compare(req.body.currentPassword, user.password))) {
    throw new ApiError(400, 'Current password is incorrect', 'WRONG_PASSWORD');
  }
  user.password = req.body.newPassword;
  await user.save();

  // Sign out every other device, keep this one
  await revokeAllForUser(user.id, currentFamily(req));
  audit(req, 'auth.change_password', 'User', user.id);
  res.json({ success: true, message: 'Password changed. Other devices were signed out.' });
});

export const listSessions = asyncHandler(async (req, res) => {
  const current = currentFamily(req);
  const rows = await RefreshSession.find({
    user: req.user!.id,
    revokedAt: { $exists: false },
    rotatedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  const seen = new Set<string>();
  const data = rows
    .filter((s) => (seen.has(s.family) ? false : (seen.add(s.family), true)))
    .map((s) => ({
      id: s.id,
      userAgent: s.userAgent,
      ip: s.ip,
      createdAt: s.createdAt,
      current: s.family === current,
    }));
  res.json({ success: true, data });
});

export const revokeSession = asyncHandler(async (req, res) => {
  const session = await RefreshSession.findOne({ _id: req.params.id, user: req.user!.id });
  if (!session) throw new ApiError(404, 'Session not found');
  await revokeFamily(session.family);
  if (session.family === currentFamily(req)) clearRefreshCookie(res);
  res.json({ success: true, message: 'Session signed out' });
});
