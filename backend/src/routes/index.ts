import { Router } from 'express';
import accountRoutes from './account.routes';
import adminRoutes from './admin.routes';
import authRoutes from './auth.routes';
import bookingRoutes from './booking.routes';
import discoveryRoutes from './discovery.routes';
import engagementRoutes from './engagement.routes';
import healthRoutes from './health.routes';
import providerRoutes from './provider.routes';

/** Each feature router declares full paths under /api and applies its own guards. */
const router = Router();

router.use(healthRoutes);
router.use(authRoutes);
router.use(accountRoutes);
router.use(discoveryRoutes);
router.use(bookingRoutes);
router.use(engagementRoutes);
router.use(providerRoutes);
router.use(adminRoutes);

export default router;
