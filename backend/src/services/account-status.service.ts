import type { AccountStatus } from '@prisma/client';
import { isTest } from '../config/env';
import { prisma } from '../config/prisma';

/**
 * Access tokens live 15 minutes, so suspension must not wait for them to expire.
 * Every authenticated request (and socket handshake) checks the account status;
 * a tiny TTL cache keeps that from being a database query per request.
 */
const TTL_MS = isTest ? 0 : 15_000;
const cache = new Map<string, { status: AccountStatus | null; exp: number }>();

export async function getAccountStatus(userId: string): Promise<AccountStatus | null> {
  const hit = cache.get(userId);
  if (hit && hit.exp > Date.now()) return hit.status;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { status: true } });
  const status = user?.status ?? null; // null = account no longer exists
  if (TTL_MS) cache.set(userId, { status, exp: Date.now() + TTL_MS });
  return status;
}

/** Call whenever a status changes so the new value applies immediately on this instance. */
export const invalidateAccountStatus = (userId: string) => cache.delete(userId);
