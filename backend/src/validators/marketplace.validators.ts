import { z } from 'zod';
import { env } from '../config/env';
import { isOwnCloudinaryImage } from '../utils/cloudinary';
import { slugify } from '../utils/slug';
import { isValidZone } from '../utils/slots';
import { emptyToUndefined } from './common';

const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess(emptyToUndefined, s.optional());
/** An image URL that must come from this app's own Cloudinary account. */
const cloudinaryUrl = z.string().max(500).refine((u) => isOwnCloudinaryImage(u, env.CLOUDINARY_CLOUD_NAME), 'Upload the image through Fixora');
/** Empty string clears the stored value (saved as NULL). */
const clearable = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === '' ? null : v), s.nullable().optional());

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: clearable(z.string().trim().regex(/^\+?[0-9\s-]{7,15}$/, 'Enter a valid phone number')),
  avatarUrl: clearable(cloudinaryUrl),
});

export const providerProfileSchema = z.object({
  businessName: z.string().trim().min(2).max(100).optional(),
  bio: clearable(z.string().trim().max(1500)),
  experienceYears: z.coerce.number().int().min(0).max(70).optional(),
  city: clearable(z.string().trim().max(80)),
  latitude: opt(z.coerce.number().min(-90).max(90)),
  longitude: opt(z.coerce.number().min(-180).max(180)),
  serviceRadiusKm: z.coerce.number().int().min(1).max(200).optional(),
  timeZone: z.string().refine(isValidZone, 'Unknown time zone').optional(),
  portfolioImages: z.array(cloudinaryUrl).max(12).optional(),
});

/** Service fields without defaults, shared by create and update. */
const serviceFields = z.object({
  categoryId: z.string().uuid('Choose a category'),
  title: z.string().trim().min(3, 'Enter at least 3 characters').max(100),
  description: z.string().trim().min(10, 'Describe the service in at least 10 characters').max(1500),
  // At least one paisa: smaller amounts would be stored as 0.00.
  basePrice: z.coerce.number().min(0.01, 'Enter a price above 0').max(1_000_000),
  priceUnit: z.enum(['FIXED', 'HOURLY']),
  durationMinutes: z.coerce.number().int().min(15).max(720),
  isActive: z.boolean().optional(),
});
/** Creating a service: omitted values get defaults. */
export const serviceSchema = serviceFields.extend({
  priceUnit: serviceFields.shape.priceUnit.default('FIXED'),
  durationMinutes: serviceFields.shape.durationMinutes.default(60),
});
/** Updating a service: only the fields that were sent may change, so no defaults here. */
export const serviceUpdateSchema = serviceFields.partial();

export const searchSchema = z
  .object({
    q: opt(z.string().trim().max(80)),
    category: opt(z.string().trim().max(80)), // category slug
    city: opt(z.string().trim().max(80)),
    minPrice: opt(z.coerce.number().min(0)),
    maxPrice: opt(z.coerce.number().min(0)),
    minRating: opt(z.coerce.number().min(0).max(5)),
    lat: opt(z.coerce.number().min(-90).max(90)),
    lng: opt(z.coerce.number().min(-180).max(180)),
    radiusKm: opt(z.coerce.number().min(1).max(200)),
    sort: z.enum(['relevance', 'rating', 'price_asc', 'price_desc', 'distance']).default('relevance'),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(12),
  })
  .refine((d) => (d.lat === undefined) === (d.lng === undefined), { message: 'Provide both lat and lng', path: ['lat'] })
  .refine((d) => d.sort !== 'distance' || d.lat !== undefined, { message: 'Distance sorting needs your location', path: ['sort'] });

export const categorySchema = z.object({
  // The web address (slug) is built from the name, so it must not come out empty.
  name: z.string().trim().min(2).max(60).refine((n) => slugify(n) !== '', 'Use some English letters or numbers'),
  description: z.string().trim().min(5).max(300),
  imageUrl: opt(cloudinaryUrl),
  isActive: z.boolean().optional(),
});

export const verificationSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED', 'PENDING']),
  note: opt(z.string().trim().max(300)),
});

export type SearchInput = z.infer<typeof searchSchema>;
