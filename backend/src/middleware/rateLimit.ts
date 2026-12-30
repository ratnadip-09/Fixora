import rateLimit from 'express-rate-limit';
import { isTest } from '../config/env';

const common = {
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
};

export const apiLimiter = rateLimit({
  ...common,
  // The host's health checks must never be refused, or it would restart a healthy server.
  skip: (req) => isTest || req.path === '/health' || req.path === '/health/ready',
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

/** Counts per signed-in user, so people sharing one network don't use up each other's allowance. Use after `authenticate`. */
const perUser = (limit: number, windowMs: number, message: string) =>
  rateLimit({
    ...common,
    windowMs,
    limit,
    keyGenerator: (req) => req.auth!.userId,
    message: { error: { code: 'RATE_LIMITED', message } },
  });

/** Every complaint notifies all administrators. */
export const complaintLimiter = perUser(10, 60 * 60 * 1000, 'Too many reports. Please try again later.');

/** Each signature allows uploading to the image account. */
export const uploadLimiter = perUser(30, 10 * 60 * 1000, 'Too many uploads. Please wait a few minutes.');
