import { prisma } from '../config/prisma';
import { adminService } from '../services/admin.service';
import { asyncHandler } from '../utils/asyncHandler';

export const adminController = {
  /** Real counts from PostgreSQL – no hardcoded numbers. */
  stats: asyncHandler(async (_req, res) => {
    const [customers, providers, verifiedProviders, pendingProviders, bookings, completedBookings, pendingBookings] = await Promise.all([
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.user.count({ where: { role: 'PROVIDER' } }),
      prisma.providerProfile.count({ where: { verificationStatus: 'VERIFIED' } }),
      prisma.providerProfile.count({ where: { verificationStatus: 'PENDING' } }),
      prisma.booking.count(),
      prisma.booking.count({ where: { status: 'COMPLETED' } }),
      prisma.booking.count({ where: { status: 'PENDING' } }),
    ]);
    res.json({ customers, providers, verifiedProviders, unverifiedProviders: providers - verifiedProviders, pendingProviders, bookings, completedBookings, pendingBookings });
  }),
  listCategories: asyncHandler(async (_req, res) => res.json({ categories: await adminService.listCategories() })),
  createCategory: asyncHandler(async (req, res) => res.status(201).json({ category: await adminService.createCategory(req.body) })),
  updateCategory: asyncHandler(async (req, res) => res.json({ category: await adminService.updateCategory(req.params.id, req.body) })),
  listProviders: asyncHandler(async (req, res) =>
    res.json({ providers: await adminService.listProviders(req.query.status as 'PENDING' | 'VERIFIED' | 'REJECTED' | undefined) }),
  ),
  setVerification: asyncHandler(async (req, res) =>
    res.json({ provider: await adminService.setVerification(req.params.id, req.body.status, req.body.note) }),
  ),
};
