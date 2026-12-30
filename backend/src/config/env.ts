import 'dotenv/config';
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  // Number of reverse proxies in front of the API. Too low: visitors share one rate limit. Too high: limits can be dodged.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  // Reduced to the bare origin: CORS compares it exactly with the browser's Origin header (no trailing slash or path).
  CLIENT_URL: z
    .string()
    .url()
    .default('http://localhost:5173')
    .transform((url) => new URL(url).origin),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  // Observability
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
  SLOW_QUERY_MS: z.coerce.number().int().positive().default(500),
  // Booking rules
  BOOKING_MIN_NOTICE_HOURS: z.coerce.number().min(0).default(2),
  BOOKING_MAX_ADVANCE_DAYS: z.coerce.number().int().positive().default(60),
  CANCEL_CUTOFF_HOURS: z.coerce.number().min(0).default(2),
  SLOT_STEP_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  // Optional: image uploads are disabled (HTTP 503) until all three are set.
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  // Optional: in production, password reset returns HTTP 503 until both are set.
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  // Optional signed upload preset (configure size limits and moderation in the Cloudinary console).
  CLOUDINARY_UPLOAD_PRESET: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
