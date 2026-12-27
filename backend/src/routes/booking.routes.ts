import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller';
import { bookingLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { bookingStatusSchema, createBookingSchema, listBookingsQuery } from '../validators/booking.validators';
import { idParam } from '../validators/common';
import { customer, party } from './guards';

const router = Router();

router.post(
  '/bookings',
  ...customer,
  bookingLimiter,
  validate({ body: createBookingSchema }),
  bookingController.create,
);
router.get('/bookings', ...customer, validate({ query: listBookingsQuery }), bookingController.list);
router.get('/bookings/summary', ...customer, bookingController.summary);
router.get('/bookings/:id', ...customer, validate({ params: idParam }), bookingController.get);
router.patch(
  '/bookings/:id/status',
  ...party,
  validate({ params: idParam, body: bookingStatusSchema }),
  bookingController.transition,
);

export default router;
