import { z } from 'zod';

export const PASSWORD_HINT = 'At least 8 characters with upper- and lowercase letters and a number.';

/** Rules for a NEW password. Mirrors backend/src/validators/auth.validators.ts, which is what enforces them. */
export const newPasswordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[0-9]/, 'Include a number');
