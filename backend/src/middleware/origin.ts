import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

const trusted = new URL(env.CLIENT_URL).origin;

/**
 * CSRF defence for the only endpoints that rely on a cookie (refresh, logout, change-password):
 * a browser always sends Origin on cross-site POSTs, so a foreign Origin is refused.
 * Requests with no Origin (curl, server-to-server) carry no ambient browser cookies of a victim.
 */
export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.headers.origin;
  if (origin && origin !== trusted) return next(new ApiError(403, 'Request origin not allowed', 'BAD_ORIGIN'));
  next();
};
