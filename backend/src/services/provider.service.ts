import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { pageArgs, type PageParams } from '../utils/pagination';
import type { z } from 'zod';
import type { providerProfileSchema, serviceSchema, serviceUpdateSchema } from '../validators/marketplace.validators';

type ProfileInput = z.infer<typeof providerProfileSchema>;
type ServiceInput = z.infer<typeof serviceSchema>;
type ServiceUpdate = z.infer<typeof serviceUpdateSchema>;

async function profileIdFor(userId: string) {
  const p = await prisma.providerProfile.findUnique({ where: { userId }, select: { id: true } });
  if (!p) throw ApiError.forbidden('Only providers can do that');
  return p.id;
}

async function assertCategory(categoryId: string) {
  const c = await prisma.serviceCategory.findFirst({ where: { id: categoryId, isActive: true }, select: { id: true } });
  if (!c) throw ApiError.badRequest('That category is not available', [{ field: 'categoryId', message: 'Choose an available category' }]);
}

const serialize = <T extends { basePrice: unknown }>(s: T) => ({ ...s, basePrice: Number(s.basePrice) });

export const providerService = {
  async getMyProfile(userId: string) {
    const p = await prisma.providerProfile.findUnique({ where: { userId } });
    if (!p) throw ApiError.notFound('Provider profile not found');
    return p;
  },

  async updateMyProfile(userId: string, data: ProfileInput) {
    const id = await profileIdFor(userId);
    // Coordinates must be set or cleared together.
    if ((data.latitude === undefined) !== (data.longitude === undefined)) {
      throw ApiError.badRequest('Provide both latitude and longitude', [{ field: 'latitude', message: 'Latitude and longitude go together' }]);
    }
    return prisma.providerProfile.update({ where: { id }, data });
  },

  async listMyServices(userId: string, p: PageParams) {
    const providerId = await profileIdFor(userId);
    const [total, rows] = await prisma.$transaction([
      prisma.service.count({ where: { providerId } }),
      prisma.service.findMany({
        where: { providerId },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageArgs(p),
        include: { category: { select: { id: true, name: true, slug: true } } },
      }),
    ]);
    return { items: rows.map(serialize), total };
  },

  async getMyService(userId: string, id: string) {
    const providerId = await profileIdFor(userId);
    const s = await prisma.service.findFirst({ where: { id, providerId } }); // ownership check
    if (!s) throw ApiError.notFound('Service not found');
    return serialize(s);
  },

  async createService(userId: string, data: ServiceInput) {
    const providerId = await profileIdFor(userId);
    await assertCategory(data.categoryId);
    return serialize(await prisma.service.create({ data: { ...data, providerId } }));
  },

  async updateService(userId: string, id: string, data: ServiceUpdate) {
    const providerId = await profileIdFor(userId);
    if (data.categoryId) await assertCategory(data.categoryId);
    const { count } = await prisma.service.updateMany({ where: { id, providerId }, data });
    if (!count) throw ApiError.notFound('Service not found');
    return this.getMyService(userId, id);
  },

  async deleteService(userId: string, id: string) {
    const providerId = await profileIdFor(userId);
    const hasBookings = await prisma.booking.count({ where: { serviceId: id, providerId } });
    if (hasBookings) throw ApiError.conflict('This service has bookings, so it can’t be deleted. Deactivate it instead.');
    const { count } = await prisma.service.deleteMany({ where: { id, providerId } });
    if (!count) throw ApiError.notFound('Service not found');
  },
};
