import { Router } from 'express';
import { z } from 'zod';
import { adminController } from '../controllers/admin.controller';
import { engagementController as eng } from '../controllers/engagement.controller';
import { validate } from '../middleware/validate';
import { idParam } from '../validators/common';
import {
  activeSchema,
  adminBookingsQuery,
  adminComplaintsQuery,
  adminReviewsQuery,
  adminServicesQuery,
  adminUsersQuery,
  complaintUpdateSchema,
  hiddenSchema,
  userStatusSchema,
} from '../validators/engagement.validators';
import { categorySchema, verificationSchema } from '../validators/marketplace.validators';
import { admin } from './guards';

const router = Router();

router.get('/admin/stats', ...admin, adminController.stats);
router.get('/admin/categories', ...admin, adminController.listCategories);
router.post('/admin/categories', ...admin, validate({ body: categorySchema }), adminController.createCategory);
router.patch(
  '/admin/categories/:id',
  ...admin,
  validate({ params: idParam, body: categorySchema.partial() }),
  adminController.updateCategory,
);
router.get(
  '/admin/providers',
  ...admin,
  validate({ query: z.object({ status: z.enum(['PENDING', 'VERIFIED', 'REJECTED']).optional() }) }),
  adminController.listProviders,
);
router.patch(
  '/admin/providers/:id/verification',
  ...admin,
  validate({ params: idParam, body: verificationSchema }),
  adminController.setVerification,
);
router.get('/admin/analytics', ...admin, eng.adminAnalytics);
router.get('/admin/settings', ...admin, eng.adminSettings);
router.get('/admin/users', ...admin, validate({ query: adminUsersQuery }), eng.adminUsers);
router.patch(
  '/admin/users/:id/status',
  ...admin,
  validate({ params: idParam, body: userStatusSchema }),
  eng.adminSetUserStatus,
);
router.get('/admin/services', ...admin, validate({ query: adminServicesQuery }), eng.adminServices);
router.patch(
  '/admin/services/:id',
  ...admin,
  validate({ params: idParam, body: activeSchema }),
  eng.adminSetServiceActive,
);
router.get('/admin/bookings', ...admin, validate({ query: adminBookingsQuery }), eng.adminBookings);
router.get('/admin/reviews', ...admin, validate({ query: adminReviewsQuery }), eng.adminReviews);
router.patch(
  '/admin/reviews/:id',
  ...admin,
  validate({ params: idParam, body: hiddenSchema }),
  eng.adminSetReviewHidden,
);
router.get('/admin/complaints', ...admin, validate({ query: adminComplaintsQuery }), eng.adminComplaints);
router.patch(
  '/admin/complaints/:id',
  ...admin,
  validate({ params: idParam, body: complaintUpdateSchema }),
  eng.adminUpdateComplaint,
);

export default router;
