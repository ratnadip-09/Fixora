import { createHmac } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export const VERIFY_TOKEN_HOURS = 24;

// Its own derived key, so this token can't be used as a login or password-reset token.
const key = createHmac('sha256', env.JWT_REFRESH_SECRET).update('verify-email').digest('hex');

/** The email is inside the token: a link only ever verifies the address it was sent to. */
export const signVerifyToken = (userId: string, email: string) =>
  jwt.sign({ sub: userId, email }, key, { expiresIn: `${VERIFY_TOKEN_HOURS}h` });

export function readVerifyToken(token: string): { userId: string; email: string } | null {
  try {
    const payload = jwt.verify(token, key, { algorithms: ['HS256'] });
    if (typeof payload !== 'object' || typeof payload.sub !== 'string' || typeof payload.email !== 'string')
      return null;
    return { userId: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}
