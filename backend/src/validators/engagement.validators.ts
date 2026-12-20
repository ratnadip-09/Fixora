import { z } from 'zod';
import { emptyToUndefined } from './common';

const optional = <T extends z.ZodTypeAny>(s: T) => z.preprocess(emptyToUndefined, s.optional());

export const createReviewSchema = z.object({
  bookingId: z.string().uuid(),
  rating: z.number().int().min(1, 'Choose a rating').max(5),
  comment: optional(z.string().trim().max(1000, 'Keep your review under 1000 characters')),
});
export const replySchema = z.object({ reply: z.string().trim().min(1, 'Write a reply').max(1000) });

export const createComplaintSchema = z.object({
  bookingId: optional(z.string().uuid()),
  subject: z.string().trim().min(3, 'Enter a short subject').max(120),
  description: z.string().trim().min(10, 'Describe what happened (at least 10 characters)').max(2000),
});
export const complaintUpdateSchema = z.object({
  status: z.enum(['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED']),
  adminResponse: optional(z.string().trim().max(2000)),
});

export const providerIdParam = z.object({ providerId: z.string().uuid() });

const page = { page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20) };
export const adminUsersQuery = z.object({
  q: optional(z.string().trim().max(80)), role: optional(z.enum(['CUSTOMER', 'PROVIDER', 'ADMIN'])), status: optional(z.enum(['ACTIVE', 'SUSPENDED'])), ...page,
});
export const adminServicesQuery = z.object({ q: optional(z.string().trim().max(80)), active: optional(z.enum(['true', 'false'])), ...page });
export const adminBookingsQuery = z.object({
  status: optional(z.enum(['PENDING', 'ACCEPTED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])), ...page,
});
export const adminReviewsQuery = z.object({ hidden: optional(z.enum(['true', 'false'])), ...page });
export const adminComplaintsQuery = z.object({ status: optional(z.enum(['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'])), ...page });

export const userStatusSchema = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) });
export const activeSchema = z.object({ isActive: z.boolean() });
export const hiddenSchema = z.object({ isHidden: z.boolean() });
