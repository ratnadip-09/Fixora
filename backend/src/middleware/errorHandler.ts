import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { isProd } from '../config/env';
import { ApiError } from '../utils/ApiError';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
};

/**
 * Single place where every error becomes a consistent JSON response:
 * `{ error: { code, message, details?, requestId } }`. The request id matches the `X-Request-Id`
 * header and the server log line, so a user's screenshot is enough to find what happened.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = req.id === undefined ? undefined : String(req.id);
  const send = (status: number, code: string, message: string, details?: unknown) =>
    (res as Response).status(status).json({ error: { code, message, details, requestId } });

  if (err instanceof ZodError) {
    return send(400, 'VALIDATION_ERROR', 'Some fields are invalid', err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
  }
  if (err instanceof ApiError) return send(err.statusCode, err.code, err.message, err.details);

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return send(409, 'CONFLICT', 'That record already exists');
    if (err.code === 'P2025') return send(404, 'NOT_FOUND', 'Record not found');
  }
  if ((err as { type?: string })?.type === 'entity.parse.failed') return send(400, 'BAD_REQUEST', 'Malformed JSON body');
  if ((err as { type?: string })?.type === 'entity.too.large') return send(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  // Other bad requests rejected by Express itself (bad %-encoding, unsupported charset) are not server faults.
  const status = (err as { status?: number })?.status;
  if (status && status >= 400 && status < 500) return send(status, 'BAD_REQUEST', 'The request could not be read');

  req.log?.error({ err }, 'unhandled error');
  return send(500, 'INTERNAL_ERROR', isProd ? 'Something went wrong on our side' : String((err as Error)?.message ?? err));
};
