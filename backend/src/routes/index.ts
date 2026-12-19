import { Router } from 'express';
import { adminController } from '../controllers/admin.controller';
import { authController } from '../controllers/auth.controller';
import { categoryController } from '../controllers/category.controller';
import { authenticate, authorize } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { loginSchema, registerSchema } from '../validators/auth.validators';

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Auth
router.post('/auth/register', authLimiter, validate({ body: registerSchema }), authController.register);
router.post('/auth/login', authLimiter, validate({ body: loginSchema }), authController.login);
router.post('/auth/refresh', authController.refresh);
router.post('/auth/logout', authController.logout);
router.get('/auth/me', authenticate, authController.me);

// Public catalogue
router.get('/categories', categoryController.list);

// Admin (role-protected)
router.get('/admin/stats', authenticate, authorize('ADMIN'), adminController.stats);

export default router;
