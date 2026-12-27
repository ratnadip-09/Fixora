import { prisma } from '../config/prisma';

export const categoryService = {
  /** Public list: active categories and public fields only. */
  listActive: () =>
    prisma.serviceCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, slug: true, description: true, imageUrl: true },
    }),
};
