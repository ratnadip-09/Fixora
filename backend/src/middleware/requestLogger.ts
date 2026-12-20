import { randomUUID } from 'node:crypto';
import pinoHttp from 'pino-http';
import { logger } from '../config/logger';

const SAFE_ID = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * Structured access log + a request id on every request/response (`X-Request-Id`).
 * A caller-supplied id is honoured only if it is a harmless token, so it can't be used to inject log content.
 */
export const requestLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  autoLogging: { ignore: (req) => req.url?.startsWith('/api/health') ?? false },
  customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
  customProps: (req) => ({ userId: (req as { auth?: { userId: string } }).auth?.userId }),
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, url: req.url?.split('?')[0], headers: req.headers }),
    res: (res) => ({ statusCode: res.statusCode, headers: res.getHeaders?.() }),
  },
});
