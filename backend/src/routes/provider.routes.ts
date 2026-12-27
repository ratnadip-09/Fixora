import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller';
import { engagementController as eng } from '../controllers/engagement.controller';
import { providerController } from '../controllers/provider.controller';
import { validate } from '../middleware/validate';
import { availabilitySchema, listBookingsQuery } from '../validators/booking.validators';
import { idParam } from '../validators/common';
import { replySchema } from '../validators/engagement.validators';
import { providerProfileSchema, serviceSchema, serviceUpdateSchema } from '../validators/marketplace.validators';
import { provider, paged100 } from './guards';

const router = Router();

router.get('/provider/profile', ...provider, providerController.getProfile);
router.patch(
  '/provider/profile',
  ...provider,
  validate({ body: providerProfileSchema }),
  providerController.updateProfile,
);
router.get('/provider/availability', ...provider, bookingController.getAvailability);
router.put(
  '/provider/availability',
  ...provider,
  validate({ body: availabilitySchema }),
  bookingController.setAvailability,
);
router.get('/provider/bookings', ...provider, validate({ query: listBookingsQuery }), bookingController.list);
router.get('/provider/bookings/summary', ...provider, bookingController.summary);
router.get('/provider/bookings/:id', ...provider, validate({ params: idParam }), bookingController.get);
router.get('/provider/analytics', ...provider, eng.providerAnalytics);
router.get('/provider/reviews', ...provider, paged100, eng.providerReviews);
router.post(
  '/provider/reviews/:id/reply',
  ...provider,
  validate({ params: idParam, body: replySchema }),
  eng.replyReview,
);
router.get('/provider/services', ...provider, paged100, providerController.listServices);
router.post('/provider/services', ...provider, validate({ body: serviceSchema }), providerController.createService);
router.get('/provider/services/:id', ...provider, validate({ params: idParam }), providerController.getService);
router.patch(
  '/provider/services/:id',
  ...provider,
  validate({ params: idParam, body: serviceUpdateSchema }),
  providerController.updateService,
);
router.delete('/provider/services/:id', ...provider, validate({ params: idParam }), providerController.deleteService);

export default router;
