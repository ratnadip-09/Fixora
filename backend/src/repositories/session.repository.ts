import { prisma } from '../config/prisma';

export const sessionRepository = {
  create: (data: { id: string; userId: string; tokenHash: string; userAgent?: string; expiresAt: Date }) =>
    prisma.session.create({ data }),

  findById: (id: string) => prisma.session.findUnique({ where: { id } }),

  /** Conditional on the current hash, so only one of two simultaneous refreshes can rotate the token. */
  rotate: (id: string, currentHash: string, nextHash: string, expiresAt: Date) => {
    const now = new Date();
    return prisma.session.updateMany({
      where: { id, tokenHash: currentHash, revokedAt: null },
      data: { tokenHash: nextHash, previousTokenHash: currentHash, rotatedAt: now, lastUsedAt: now, expiresAt },
    });
  },

  revoke: (id: string, userId: string) =>
    prisma.session.updateMany({ where: { id, userId, revokedAt: null }, data: { revokedAt: new Date() } }),

  revokeAll: (userId: string) =>
    prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),

  deleteExpired: (userId: string) => prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } }),
};
