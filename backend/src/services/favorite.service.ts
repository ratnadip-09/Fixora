import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';

export const favoriteService = {
  async add(customerId: string, providerId: string) {
    const p = await prisma.providerProfile.findFirst({ where: { id: providerId, verificationStatus: 'VERIFIED', user: { status: 'ACTIVE' } }, select: { id: true } });
    if (!p) throw ApiError.notFound('Provider not found');
    // Idempotent: the (customerId, providerId) unique constraint also prevents duplicates under races.
    await prisma.favorite.upsert({ where: { customerId_providerId: { customerId, providerId } }, update: {}, create: { customerId, providerId } });
  },

  remove: (customerId: string, providerId: string) => prisma.favorite.deleteMany({ where: { customerId, providerId } }),

  async list(customerId: string) {
    const rows = await prisma.favorite.findMany({
      where: { customerId, provider: { verificationStatus: 'VERIFIED', user: { status: 'ACTIVE' } } },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, provider: { select: { id: true, businessName: true, city: true, ratingAvg: true, ratingCount: true, user: { select: { avatarUrl: true } }, _count: { select: { services: { where: { isActive: true } } } } } } },
    });
    return rows.map((r) => r.provider);
  },
};
