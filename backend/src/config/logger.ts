import pino from 'pino';
import { env, isProd, isTest } from './env';

/**
 * One JSON logger for the whole API (Render/any log drain can index it).
 * Credentials never reach the logs: auth headers and cookies are redacted.
 */
export const logger = pino({
  level: env.LOG_LEVEL ?? (isTest ? 'silent' : 'info'),
  redact: { paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'], censor: '[redacted]' },
  ...(isProd || isTest ? {} : { transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } } }),
});
