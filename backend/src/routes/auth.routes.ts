import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { requireTrustedOrigin } from '../middleware/origin';
import { authLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { changePasswordSchema, loginSchema, registerSchema } from '../validators/auth.validators';

const router = Router();

router.post('/auth/register', authLimiter, validate({ body: registerSchema }), authController.register);
router.post('/auth/login', authLimiter, validate({ body: loginSchema }), authController.login);
router.post('/auth/refresh', requireTrustedOrigin, authController.refresh);
router.post('/auth/logout', requireTrustedOrigin, authController.logout);
router.post(
  '/auth/change-password',
  authLimiter,
  requireTrustedOrigin,
  authenticate,
  validate({ body: changePasswordSchema }),
  authController.changePassword,
);
router.get('/auth/me', authenticate, authController.me);

export default router;
