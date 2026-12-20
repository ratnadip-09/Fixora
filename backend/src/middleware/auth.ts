import type { RequestHandler } from 'express';
import type { Role } from '@prisma/client';
import { getAccountStatus } from '../services/account-status.service';
import { ApiError } from '../utils/ApiError';
import { verifyAccessToken } from '../utils/jwt';

/** Requires a valid `Authorization: Bearer <accessToken>` for an account that still exists and is active. */
export const authenticate: RequestHandler = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw ApiError.unauthorized();
    const payload = verifyAccessToken(header.slice(7));

    const status = await getAccountStatus(payload.sub);
    if (!status) throw ApiError.unauthorized('This account no longer exists.');
    if (status === 'SUSPENDED') throw new ApiError(403, 'This account has been suspended. Contact support for help.', 'ACCOUNT_SUSPENDED');

    req.auth = { userId: payload.sub, role: payload.role };
    res.setHeader('Cache-Control', 'no-store'); // never cache personal data
    next();
  } catch (e) {
    next(e);
  }
};

/** Role-based access control. Use after `authenticate`. */
export const authorize =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.auth) return next(ApiError.unauthorized());
    if (!roles.includes(req.auth.role)) return next(ApiError.forbidden());
    next();
  };
