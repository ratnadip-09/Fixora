import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/asyncHandler';

export const adminController = {
  /** Real counts from PostgreSQL – no hardcoded numbers. */
  stats: asyncHandler(async (_req, res) => {
    const [customers, providers, verifiedProviders, pendingProviders] = await Promise.all([
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.user.count({ where: { role: 'PROVIDER' } }),
      prisma.providerProfile.count({ where: { verificationStatus: 'VERIFIED' } }),
      prisma.providerProfile.count({ where: { verificationStatus: 'PENDING' } }),
    ]);
    res.json({ customers, providers, verifiedProviders, unverifiedProviders: providers - verifiedProviders, pendingProviders });
  }),
};
