import { healthService } from '../services/health.service';
import { asyncHandler } from '../utils/asyncHandler';

export const healthController = {
  live: asyncHandler(async (_req, res) => res.json({ status: 'ok' })),
  /** Readiness: also proves the database connection works (used by the host's health check). */
  ready: asyncHandler(async (_req, res) => {
    if (await healthService.isDatabaseUp()) return res.json({ status: 'ready' });
    return res.status(503).json({ status: 'database unavailable' });
  }),
};
