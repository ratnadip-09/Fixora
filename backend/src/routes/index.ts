import { Router } from 'express';
import { z } from 'zod';
import { adminController } from '../controllers/admin.controller';
import { authController } from '../controllers/auth.controller';
import { categoryController } from '../controllers/category.controller';
import { providerController } from '../controllers/provider.controller';
import { publicController } from '../controllers/public.controller';
import { userController } from '../controllers/user.controller';
import { authenticate, authorize } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { loginSchema, registerSchema } from '../validators/auth.validators';
import { idParam } from '../validators/common';
import {
  categorySchema, providerProfileSchema, searchSchema, serviceSchema, serviceUpdateSchema, updateProfileSchema, verificationSchema,
} from '../validators/marketplace.validators';

const router = Router();
const provider = [authenticate, authorize('PROVIDER')] as const;
const admin = [authenticate, authorize('ADMIN')] as const;

router.get('/health', (_req, res) => res.json({ status: 'ok' }));

// ── Auth
router.post('/auth/register', authLimiter, validate({ body: registerSchema }), authController.register);
router.post('/auth/login', authLimiter, validate({ body: loginSchema }), authController.login);
router.post('/auth/refresh', authController.refresh);
router.post('/auth/logout', authController.logout);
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

// ── Provider workspace
router.get('/provider/profile', ...provider, providerController.getProfile);
router.patch('/provider/profile', ...provider, validate({ body: providerProfileSchema }), providerController.updateProfile);
router.get('/provider/services', ...provider, providerController.listServices);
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

export default router;
