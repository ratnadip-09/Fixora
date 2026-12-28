import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

const withProfile = {
  providerProfile: {
    select: { id: true, businessName: true, verificationStatus: true, verificationNote: true },
  },
} satisfies Prisma.UserInclude;

export const userRepository = {
  findByEmail: (email: string) =>
    prisma.user.findUnique({ where: { email }, include: withProfile }),

  findById: (id: string) => prisma.user.findUnique({ where: { id }, include: withProfile }),

  /** Nested create => user and provider profile are written atomically. */
  create: (data: {
    email: string;
    passwordHash: string;
    name: string;
    phone?: string;
    role: 'CUSTOMER' | 'PROVIDER';
    businessName?: string;
  }) =>
    prisma.user.create({
      data: {
        email: data.email,
        passwordHash: data.passwordHash,
        name: data.name,
        phone: data.phone,
        role: data.role,
        ...(data.role === 'PROVIDER' && data.businessName
          ? { providerProfile: { create: { businessName: data.businessName } } }
          : {}),
      },
      include: withProfile,
    }),

  /** New hash + tokenVersion bump: every other session's refresh token stops working. */
  updatePassword: (id: string, passwordHash: string) =>
    prisma.user.update({ where: { id }, data: { passwordHash, tokenVersion: { increment: 1 } }, include: withProfile }),

  /** Password reset: changes nothing unless the hash is still the one the reset link was issued for. */
  replacePassword: (id: string, currentHash: string, passwordHash: string, emailVerifiedAt: Date) =>
    prisma.user.updateMany({
      where: { id, passwordHash: currentHash },
      data: { passwordHash, emailVerifiedAt, tokenVersion: { increment: 1 } },
    }),

  markEmailVerified: (id: string, email: string) =>
    prisma.user.updateMany({ where: { id, email, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } }),

  bumpTokenVersion: (id: string) =>
    prisma.user.update({ where: { id }, data: { tokenVersion: { increment: 1 } } }),
};
