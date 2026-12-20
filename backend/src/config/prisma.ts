import { PrismaClient } from '@prisma/client';
import { env } from './env';
import { logger } from './logger';

const client = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'warn' },
    { emit: 'event', level: 'error' },
  ],
});

// Slow-query monitoring. Only the SQL text and timing are logged, never bound parameters (they can hold personal data).
client.$on('query', (e) => {
  if (e.duration >= env.SLOW_QUERY_MS) logger.warn({ durationMs: e.duration, query: e.query.slice(0, 500) }, 'slow database query');
});
client.$on('warn', (e) => logger.warn({ target: e.target }, e.message));
client.$on('error', (e) => logger.error({ target: e.target }, e.message));

export const prisma = client;
