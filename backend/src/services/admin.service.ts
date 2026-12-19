import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { slugify } from '../utils/slug';
import { notificationService } from './notification.service';

type CategoryInput = { name: string; description: string; imageUrl?: string; isActive?: boolean };

export const adminService = {
  listCategories: () =>
    prisma.serviceCategory.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { services: true } } } }),

  async createCategory(data: CategoryInput) {
    return prisma.serviceCategory.create({ data: { ...data, slug: slugify(data.name) } });
  },

  async updateCategory(id: string, data: Partial<CategoryInput>) {
    try {
      return await prisma.serviceCategory.update({
        where: { id },
        data: { ...data, ...(data.name ? { slug: slugify(data.name) } : {}) },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') throw ApiError.notFound('Category not found');
      throw e;
    }
  },

  async listProviders(status?: 'PENDING' | 'VERIFIED' | 'REJECTED') {
    return prisma.providerProfile.findMany({
      where: status ? { verificationStatus: status } : {},
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, businessName: true, bio: true, city: true, experienceYears: true, verificationStatus: true,
        verificationNote: true, createdAt: true,
        user: { select: { name: true, email: true, phone: true, status: true } },
        _count: { select: { services: true } },
      },
    });
  },

  /** Status change and the provider's notification commit together. */
  async setVerification(id: string, status: 'PENDING' | 'VERIFIED' | 'REJECTED', note?: string) {
    try {
      return await prisma.$transaction(async (tx) => {
        const updated = await tx.providerProfile.update({
          where: { id },
          data: { verificationStatus: status, verificationNote: note ?? null, verifiedAt: status === 'VERIFIED' ? new Date() : null },
          select: { id: true, userId: true, verificationStatus: true, verificationNote: true },
        });
        const text = {
          VERIFIED: 'Your profile is verified. Customers can now find and book you.',
          REJECTED: `Your verification was not approved.${note ? ` Note: ${note}` : ''}`,
          PENDING: 'Your profile is back in the verification queue.',
        }[status];
        await notificationService.create(tx, updated.userId, 'PROVIDER_VERIFICATION', 'Verification update', text);
        const { userId: _u, ...out } = updated;
        return out;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') throw ApiError.notFound('Provider not found');
      throw e;
    }
  },
};
