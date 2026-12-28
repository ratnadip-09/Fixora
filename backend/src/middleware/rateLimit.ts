import rateLimit from 'express-rate-limit';
import { isTest } from '../config/env';

const common = {
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
};

export const apiLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again shortly.' } },
});

/** Stricter limiter for login/register to slow down credential stuffing. */
export const authLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again in a few minutes.' } },
});

/** Reset emails are limited harder, so the endpoint can't be used to flood an inbox. */
export const passwordResetLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many reset requests. Try again in a few minutes.' } },
});

export const verificationEmailLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many emails requested. Try again in a few minutes.' } },
});

export const bookingLimiter = rateLimit({
  ...common,
  windowMs: 10 * 60 * 1000,
  limit: 20,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many booking attempts. Please wait a few minutes.' } },
});
