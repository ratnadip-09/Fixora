import { Router } from 'express';
import { healthController } from '../controllers/health.controller';

const router = Router();

router.get('/health', healthController.live);
router.get('/health/ready', healthController.ready);

export default router;
