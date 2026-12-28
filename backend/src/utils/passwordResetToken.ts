import { createHmac } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export const RESET_TOKEN_MINUTES = 30;

/**
 * The signing key includes the current password hash, so a link stops working as soon as the
 * password changes: single use, with nothing extra to store in the database.
 */
const key = (passwordHash: string) =>
  createHmac('sha256', env.JWT_REFRESH_SECRET).update(`password-reset:${passwordHash}`).digest('hex');

export const signResetToken = (userId: string, passwordHash: string) =>
  jwt.sign({ sub: userId }, key(passwordHash), { expiresIn: `${RESET_TOKEN_MINUTES}m` });

/** Reads the user id WITHOUT trusting it; only used to look up the hash needed for verification. */
export function readResetTokenUser(token: string): string | null {
  const payload = jwt.decode(token);
  return payload && typeof payload === 'object' && typeof payload.sub === 'string' ? payload.sub : null;
}

export function isValidResetToken(token: string, passwordHash: string) {
  try {
    jwt.verify(token, key(passwordHash), { algorithms: ['HS256'] });
    return true;
  } catch {
    return false;
  }
}
