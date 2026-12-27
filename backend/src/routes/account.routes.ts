import { Router } from 'express';
import { z } from 'zod';
import { bookingController } from '../controllers/booking.controller';
import { userController } from '../controllers/user.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParam } from '../validators/common';
import { updateProfileSchema } from '../validators/marketplace.validators';
import { paged30 } from './guards';

const router = Router();

router.patch('/users/me', authenticate, validate({ body: updateProfileSchema }), userController.updateMe);
router.post(
  '/uploads/signature',
  authenticate,
  validate({ body: z.object({ folder: z.enum(['avatars', 'portfolio', 'categories']) }) }),
  userController.uploadSignature,
);
router.get('/notifications', authenticate, paged30, bookingController.notifications);
router.post('/notifications/read-all', authenticate, bookingController.markAllRead);
router.patch('/notifications/:id/read', authenticate, validate({ params: idParam }), bookingController.markRead);

export default router;
