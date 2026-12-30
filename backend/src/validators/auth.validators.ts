import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters')
  // bcrypt ignores everything after 72 BYTES, and one character can take up to four.
  .refine((p) => Buffer.byteLength(p) <= 72, 'This password is too long. Use a shorter one.')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[0-9]/, 'Include a number');

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name').max(80),
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    password: passwordSchema,
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-]{7,15}$/, 'Enter a valid phone number')
      .optional()
      .or(z.literal('').transform(() => undefined)),
    // Admins can never self-register.
    role: z.enum(['CUSTOMER', 'PROVIDER']),
    businessName: z.string().trim().min(2).max(100).optional(),
  })
  .refine((d) => d.role !== 'PROVIDER' || !!d.businessName, {
    path: ['businessName'],
    message: 'Enter your business or professional name',
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password').max(72),
});

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, 'Enter your current password').max(72), newPassword: passwordSchema })
  .refine((d) => d.currentPassword !== d.newPassword, { path: ['newPassword'], message: 'Choose a password different from your current one' });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'The reset link is incomplete').max(1000),
  newPassword: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, 'The verification link is incomplete').max(1000),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
