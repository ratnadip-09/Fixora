import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import { ApiError } from '../utils/ApiError';

/** PostgreSQL text can't store the NUL character: without this check it surfaces as a server error. */
function assertNoNul(value: unknown) {
  if (typeof value === 'string') {
    if (value.includes('\u0000')) throw ApiError.badRequest('Input contains a character that is not allowed');
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach(assertNoNul);
  }
}

interface Schemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/** Parses and replaces req.body / req.query / req.params. ZodErrors are formatted by errorHandler. */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, _res, next) => {
    try {
      assertNoNul(req.body);
      assertNoNul(req.query);
      if (schemas.body) req.body = schemas.body.parse(req.body);
      if (schemas.params) req.params = schemas.params.parse(req.params) as typeof req.params;
      if (schemas.query) Object.assign(req.query, schemas.query.parse(req.query));
      next();
    } catch (err) {
      next(err);
    }
  };
