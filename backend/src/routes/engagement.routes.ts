import { Router } from 'express';
import { engagementController as eng } from '../controllers/engagement.controller';
import { complaintLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { createComplaintSchema, createReviewSchema, providerIdParam } from '../validators/engagement.validators';
import { customer, party, paged100 } from './guards';

const router = Router();

router.post('/reviews', ...customer, validate({ body: createReviewSchema }), eng.createReview);
router.get('/reviews/mine', ...customer, paged100, eng.myReviews);
router.get('/favorites', ...customer, paged100, eng.listFavorites);
router.put('/favorites/:providerId', ...customer, validate({ params: providerIdParam }), eng.addFavorite);
router.delete('/favorites/:providerId', ...customer, validate({ params: providerIdParam }), eng.removeFavorite);
router.post('/complaints', ...party, complaintLimiter, validate({ body: createComplaintSchema }), eng.createComplaint);
router.get('/complaints/mine', ...party, paged100, eng.myComplaints);

export default router;
