import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/asyncHandler';

export const categoryController = {
  /** Public: active categories only. Admin CRUD arrives with the admin dashboard. */
  list: asyncHandler(async (_req, res) => {
    const categories = await prisma.serviceCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, slug: true, description: true, imageUrl: true },
    });
    res.json({ categories });
  }),
};
