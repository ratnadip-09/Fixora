import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { apiLimiter } from './middleware/rateLimit';
import { requestLogger } from './middleware/requestLogger';
import routes from './routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY_HOPS); // correct client IPs for rate limiting behind the host's proxies
  app.use(requestLogger); // first, so every later log line carries the request id
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL, // single trusted origin, never "*" with credentials
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api', apiLimiter, routes);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
