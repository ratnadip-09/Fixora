import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { pageArgs, type PageParams } from '../utils/pagination';

export const favoriteService = {
  async add(customerId: string, providerId: string) {
    const p = await prisma.providerProfile.findFirst({ where: { id: providerId, verificationStatus: 'VERIFIED', user: { status: 'ACTIVE' } }, select: { id: true } });
    if (!p) throw ApiError.notFound('Provider not found');
    // Idempotent: the (customerId, providerId) unique constraint also prevents duplicates under races.
    await prisma.favorite.upsert({ where: { customerId_providerId: { customerId, providerId } }, update: {}, create: { customerId, providerId } });
  },

  remove: (customerId: string, providerId: string) => prisma.favorite.deleteMany({ where: { customerId, providerId } }),

  async list(customerId: string, p: PageParams) {
    const where = { customerId, provider: { verificationStatus: 'VERIFIED' as const, user: { status: 'ACTIVE' as const } } };
    const [total, rows] = await prisma.$transaction([
      prisma.favorite.count({ where }),
      prisma.favorite.findMany({
      where,
      ...pageArgs(p),
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      select: { createdAt: true, provider: { select: { id: true, businessName: true, city: true, ratingAvg: true, ratingCount: true, user: { select: { avatarUrl: true } }, _count: { select: { services: { where: { isActive: true } } } } } } },
      }),
    ]);
    return { items: rows.map((r) => r.provider), total };
  },
};
