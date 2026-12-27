import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller';
import { categoryController } from '../controllers/category.controller';
import { publicController } from '../controllers/public.controller';
import { validate } from '../middleware/validate';
import { slotsQuery } from '../validators/booking.validators';
import { idParam } from '../validators/common';
import { searchSchema } from '../validators/marketplace.validators';

const router = Router();

router.get('/categories', categoryController.list);
router.get('/search', validate({ query: searchSchema }), publicController.search);
router.get('/services/:id', validate({ params: idParam }), publicController.service);
router.get('/providers/:id', validate({ params: idParam }), publicController.provider);
router.get('/services/:id/slots', validate({ params: idParam, query: slotsQuery }), bookingController.slots);

export default router;
