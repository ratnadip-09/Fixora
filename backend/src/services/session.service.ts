import { createHash, randomUUID } from 'node:crypto';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { sessionRepository } from '../repositories/session.repository';
import { ApiError } from '../utils/ApiError';
import { signRefreshToken, verifyRefreshToken, type RefreshPayload } from '../utils/jwt';

/** How long the just-replaced token is tolerated: two tabs can refresh at the same moment. */
const REUSE_GRACE_MS = 10_000;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const expiry = () => new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
// `jti` makes every token unique, even two issued within the same second.
const newToken = (sub: string, tv: number, sid: string) => signRefreshToken({ sub, tv, sid, jti: randomUUID() });
const expired = () => ApiError.unauthorized('Session expired. Please sign in again.');

export const sessionService = {
  /** Starts a session for one device and returns its refresh token. */
  async start(user: { id: string; tokenVersion: number }, userAgent?: string) {
    const id = randomUUID();
    const token = newToken(user.id, user.tokenVersion, id);
    await sessionRepository.deleteExpired(user.id);
    await sessionRepository.create({
      id,
      userId: user.id,
      tokenHash: hash(token),
      userAgent: userAgent?.slice(0, 200),
      expiresAt: expiry(),
    });
    return token;
  },

  /**
   * Replaces the token of a session. Returns no token when another request has only just rotated it:
   * that request is setting the new cookie, and this one must not overwrite it.
   */
  async rotate(token: string, payload: RefreshPayload): Promise<string | undefined> {
    const session = await sessionRepository.findById(payload.sid);
    if (!session || session.userId !== payload.sub || session.revokedAt || session.expiresAt <= new Date()) {
      throw expired();
    }

    const presented = hash(token);
    if (presented === session.tokenHash) {
      const next = newToken(payload.sub, payload.tv, session.id);
      const { count } = await sessionRepository.rotate(session.id, presented, hash(next), expiry());
      // Lost the race with a simultaneous refresh of the same token.
      return count === 1 ? next : undefined;
    }

    const justReplaced =
      presented === session.previousTokenHash &&
      !!session.rotatedAt &&
      Date.now() - session.rotatedAt.getTime() < REUSE_GRACE_MS;
    if (justReplaced) return undefined;

    // An old token came back: someone holds a copy. End this device's session.
    await sessionRepository.revoke(session.id, session.userId);
    logger.warn({ userId: session.userId, sessionId: session.id }, 'Refresh token reuse: session revoked');
    throw expired();
  },

  /** Signs out the device that holds this token. Other devices stay signed in. */
  async end(token: string) {
    const { sid, sub } = verifyRefreshToken(token);
    if (sid) await sessionRepository.revoke(sid, sub);
  },

  endAll: (userId: string) => sessionRepository.revokeAll(userId),
};
