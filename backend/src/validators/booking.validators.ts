import { z } from 'zod';
import { emptyToUndefined } from './common';

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24-hour)');
const optional = <T extends z.ZodTypeAny>(s: T) => z.preprocess(emptyToUndefined, s.optional());

export const availabilitySchema = z
  .object({
    windows: z
      .array(z.object({ dayOfWeek: z.number().int().min(0).max(6), startTime: hhmm, endTime: hhmm }))
      .max(28),
  })
  .superRefine((d, ctx) => {
    d.windows.forEach((w, i) => {
      if (w.endTime <= w.startTime) ctx.addIssue({ code: 'custom', path: ['windows', i, 'endTime'], message: 'End time must be after start time' });
    });
    for (let day = 0; day < 7; day++) {
      const ws = d.windows.map((w, i) => ({ ...w, i })).filter((w) => w.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
      for (let k = 1; k < ws.length; k++) {
        if (ws[k].startTime < ws[k - 1].endTime) ctx.addIssue({ code: 'custom', path: ['windows', ws[k].i, 'startTime'], message: 'Time ranges on the same day can’t overlap' });
      }
    }
  });

export const slotsQuery = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD') });

export const createBookingSchema = z.object({
  serviceId: z.string().uuid(),
  startsAt: z.string().datetime({ message: 'Choose a time slot' }),
  address: z.object({
    line1: z.string().trim().min(3, 'Enter the street address').max(200),
    line2: optional(z.string().trim().max(200)),
    city: z.string().trim().min(2, 'Enter the city').max(80),
    state: optional(z.string().trim().max(80)),
    postalCode: optional(z.string().trim().max(12)),
  }),
  notes: optional(z.string().trim().max(1000)),
});

export const bookingStatusSchema = z.object({
  action: z.enum(['accept', 'reject', 'start', 'complete', 'cancel']),
  reason: optional(z.string().trim().max(500)),
  finalPrice: optional(z.coerce.number().positive().max(1_000_000)),
});

export const listBookingsQuery = z.object({
  scope: z.enum(['upcoming', 'scheduled', 'past', 'all']).default('all'),
  status: optional(z.enum(['PENDING', 'ACCEPTED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])),
  // `limit` is the original page-size parameter and stays supported; `pageSize` takes precedence.
  limit: z.coerce.number().int().min(1).max(100).default(50),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: optional(z.coerce.number().int().min(1).max(100)),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type BookingStatusInput = z.infer<typeof bookingStatusSchema>;
export type ListBookingsQuery = z.infer<typeof listBookingsQuery>;
