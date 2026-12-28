import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { requireTrustedOrigin } from '../middleware/origin';
import { authLimiter, passwordResetLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/auth.validators';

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
router.post(
  '/auth/forgot-password',
  passwordResetLimiter,
  validate({ body: forgotPasswordSchema }),
  authController.forgotPassword,
);
router.post('/auth/reset-password', authLimiter, validate({ body: resetPasswordSchema }), authController.resetPassword);
router.get('/auth/me', authenticate, authController.me);

export default router;
