import { Router } from 'express';
import { z } from 'zod';
import { engagementController as eng } from '../controllers/engagement.controller';
import { bookingController } from '../controllers/booking.controller';
import { prisma } from '../config/prisma';
import { adminController } from '../controllers/admin.controller';
import { authController } from '../controllers/auth.controller';
import { categoryController } from '../controllers/category.controller';
import { providerController } from '../controllers/provider.controller';
import { publicController } from '../controllers/public.controller';
import { userController } from '../controllers/user.controller';
import { authenticate, authorize } from '../middleware/auth';
import { requireTrustedOrigin } from '../middleware/origin';
import { authLimiter, bookingLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { changePasswordSchema, loginSchema, registerSchema } from '../validators/auth.validators';
import { availabilitySchema, bookingStatusSchema, createBookingSchema, listBookingsQuery, slotsQuery } from '../validators/booking.validators';
import { paginationQuery } from '../utils/pagination';
import { idParam } from '../validators/common';
import {
  activeSchema, adminBookingsQuery, adminComplaintsQuery, adminReviewsQuery, adminServicesQuery, adminUsersQuery, complaintUpdateSchema,
  createComplaintSchema, createReviewSchema, hiddenSchema, providerIdParam, replySchema, userStatusSchema,
} from '../validators/engagement.validators';
import {
  categorySchema, providerProfileSchema, searchSchema, serviceSchema, serviceUpdateSchema, updateProfileSchema, verificationSchema,
} from '../validators/marketplace.validators';

const router = Router();
const provider = [authenticate, authorize('PROVIDER')] as const;
const admin = [authenticate, authorize('ADMIN')] as const;
const customer = [authenticate, authorize('CUSTOMER')] as const;
// Lists that used to return everything keep generous defaults (100); lists that were capped keep their old caps.
const paged100 = validate({ query: paginationQuery(100) });
const paged30 = validate({ query: paginationQuery(30) });
const party = [authenticate, authorize('CUSTOMER', 'PROVIDER')] as const;

router.get('/health', (_req, res) => res.json({ status: 'ok' }));
// Readiness: also proves the database connection works (used by the host's health check).
router.get('/health/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ready' });
  } catch {
    res.status(503).json({ status: 'database unavailable' });
  }
});

// ── Auth
router.post('/auth/register', authLimiter, validate({ body: registerSchema }), authController.register);
router.post('/auth/login', authLimiter, validate({ body: loginSchema }), authController.login);
router.post('/auth/refresh', requireTrustedOrigin, authController.refresh);
router.post('/auth/logout', requireTrustedOrigin, authController.logout);
router.post('/auth/change-password', authLimiter, requireTrustedOrigin, authenticate, validate({ body: changePasswordSchema }), authController.changePassword);
router.get('/auth/me', authenticate, authController.me);

// ── Current user
router.patch('/users/me', authenticate, validate({ body: updateProfileSchema }), userController.updateMe);
router.post(
  '/uploads/signature',
  authenticate,
  validate({ body: z.object({ folder: z.enum(['avatars', 'portfolio', 'categories']) }) }),
  userController.uploadSignature,
);

// ── Public discovery (verified providers only)
router.get('/categories', categoryController.list);
router.get('/search', validate({ query: searchSchema }), publicController.search);
router.get('/services/:id', validate({ params: idParam }), publicController.service);
router.get('/providers/:id', validate({ params: idParam }), publicController.provider);

router.get('/services/:id/slots', validate({ params: idParam, query: slotsQuery }), bookingController.slots);

// ── Customer bookings
router.post('/bookings', ...customer, bookingLimiter, validate({ body: createBookingSchema }), bookingController.create);
router.get('/bookings', ...customer, validate({ query: listBookingsQuery }), bookingController.list);
router.get('/bookings/summary', ...customer, bookingController.summary);
router.get('/bookings/:id', ...customer, validate({ params: idParam }), bookingController.get);
// Shared status transitions: the service decides which actions each role may take.
router.patch('/bookings/:id/status', ...party, validate({ params: idParam, body: bookingStatusSchema }), bookingController.transition);

// ── Notifications (any signed-in user)
router.get('/notifications', authenticate, paged30, bookingController.notifications);
router.post('/notifications/read-all', authenticate, bookingController.markAllRead);
router.patch('/notifications/:id/read', authenticate, validate({ params: idParam }), bookingController.markRead);

// ── Reviews, favorites, complaints
router.post('/reviews', ...customer, validate({ body: createReviewSchema }), eng.createReview);
router.get('/reviews/mine', ...customer, paged100, eng.myReviews);
router.get('/favorites', ...customer, paged100, eng.listFavorites);
router.put('/favorites/:providerId', ...customer, validate({ params: providerIdParam }), eng.addFavorite);
router.delete('/favorites/:providerId', ...customer, validate({ params: providerIdParam }), eng.removeFavorite);
router.post('/complaints', ...party, validate({ body: createComplaintSchema }), eng.createComplaint);
router.get('/complaints/mine', ...party, paged100, eng.myComplaints);

// ── Provider workspace
router.get('/provider/profile', ...provider, providerController.getProfile);
router.patch('/provider/profile', ...provider, validate({ body: providerProfileSchema }), providerController.updateProfile);
router.get('/provider/availability', ...provider, bookingController.getAvailability);
router.put('/provider/availability', ...provider, validate({ body: availabilitySchema }), bookingController.setAvailability);
router.get('/provider/bookings', ...provider, validate({ query: listBookingsQuery }), bookingController.list);
router.get('/provider/bookings/summary', ...provider, bookingController.summary);
router.get('/provider/bookings/:id', ...provider, validate({ params: idParam }), bookingController.get);
router.get('/provider/analytics', ...provider, eng.providerAnalytics);
router.get('/provider/reviews', ...provider, paged100, eng.providerReviews);
router.post('/provider/reviews/:id/reply', ...provider, validate({ params: idParam, body: replySchema }), eng.replyReview);
router.get('/provider/services', ...provider, paged100, providerController.listServices);
router.post('/provider/services', ...provider, validate({ body: serviceSchema }), providerController.createService);
router.get('/provider/services/:id', ...provider, validate({ params: idParam }), providerController.getService);
router.patch('/provider/services/:id', ...provider, validate({ params: idParam, body: serviceUpdateSchema }), providerController.updateService);
router.delete('/provider/services/:id', ...provider, validate({ params: idParam }), providerController.deleteService);

// ── Admin
router.get('/admin/stats', ...admin, adminController.stats);
router.get('/admin/categories', ...admin, adminController.listCategories);
router.post('/admin/categories', ...admin, validate({ body: categorySchema }), adminController.createCategory);
router.patch('/admin/categories/:id', ...admin, validate({ params: idParam, body: categorySchema.partial() }), adminController.updateCategory);
router.get(
  '/admin/providers',
  ...admin,
  validate({ query: z.object({ status: z.enum(['PENDING', 'VERIFIED', 'REJECTED']).optional() }) }),
  adminController.listProviders,
);
router.patch('/admin/providers/:id/verification', ...admin, validate({ params: idParam, body: verificationSchema }), adminController.setVerification);

router.get('/admin/analytics', ...admin, eng.adminAnalytics);
router.get('/admin/settings', ...admin, eng.adminSettings);
router.get('/admin/users', ...admin, validate({ query: adminUsersQuery }), eng.adminUsers);
router.patch('/admin/users/:id/status', ...admin, validate({ params: idParam, body: userStatusSchema }), eng.adminSetUserStatus);
router.get('/admin/services', ...admin, validate({ query: adminServicesQuery }), eng.adminServices);
router.patch('/admin/services/:id', ...admin, validate({ params: idParam, body: activeSchema }), eng.adminSetServiceActive);
router.get('/admin/bookings', ...admin, validate({ query: adminBookingsQuery }), eng.adminBookings);
router.get('/admin/reviews', ...admin, validate({ query: adminReviewsQuery }), eng.adminReviews);
router.patch('/admin/reviews/:id', ...admin, validate({ params: idParam, body: hiddenSchema }), eng.adminSetReviewHidden);
router.get('/admin/complaints', ...admin, validate({ query: adminComplaintsQuery }), eng.adminComplaints);
router.patch('/admin/complaints/:id', ...admin, validate({ params: idParam, body: complaintUpdateSchema }), eng.adminUpdateComplaint);

export default router;
