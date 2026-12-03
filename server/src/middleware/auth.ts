import type { RequestHandler } from 'express';
import type { Role } from '../models/User';
import { User } from '../models/User';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { verifyAccessToken } from '../utils/tokens';

/** Verifies the Bearer access token and loads the current role/status from the DB (so RBAC changes apply immediately). */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required', 'NO_TOKEN');
  }

  let sub: string | undefined;
  try {
    sub = verifyAccessToken(header.slice(7)).sub;
  } catch {
    throw new ApiError(401, 'Session expired. Please sign in again.', 'TOKEN_EXPIRED');
  }

  const user = sub ? await User.findById(sub).select('name email role status') : null;
  if (!user) throw new ApiError(401, 'Account no longer exists', 'NO_USER');
  if (user.status !== 'active') throw new ApiError(403, 'Your account has been suspended', 'ACCOUNT_SUSPENDED');

  req.user = { id: user.id, role: user.role, name: user.name, email: user.email };
  next();
});

export const authorize =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action', 'FORBIDDEN'));
    }
    next();
  };
