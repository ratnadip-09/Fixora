import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/config/prisma';

/**
 * Real-database checks of the relational rules the schema promises.
 * Prerequisites: migrations applied and `npm run db:setup` run.
 *   TEST_DATABASE_URL=postgresql://… npm run test:integration
 */
const tag = `rel-${Date.now()}`;
const created = { users: [] as string[], categories: [] as string[] };

describe.skipIf(!process.env.TEST_DATABASE_URL)('relational integrity (PostgreSQL)', () => {
  let customerId: string, providerUserId: string, providerId: string, categoryId: string, serviceId: string, bookingId: string;

  beforeAll(async () => {
    const category = await prisma.serviceCategory.create({ data: { name: `Cat ${tag}`, slug: `cat-${tag}`, description: 'integration test' } });
    categoryId = category.id;
    created.categories.push(categoryId);
    const customer = await prisma.user.create({ data: { email: `${tag}-c@test.local`, passwordHash: 'x', name: 'C' } });
    customerId = customer.id;
    const provider = await prisma.user.create({
      data: { email: `${tag}-p@test.local`, passwordHash: 'x', name: 'P', role: 'PROVIDER', providerProfile: { create: { businessName: 'Rel Provider' } } },
      include: { providerProfile: true },
    });
    providerUserId = provider.id;
    providerId = provider.providerProfile!.id;
    created.users.push(customerId, providerUserId);
    serviceId = (await prisma.service.create({ data: { providerId, categoryId, title: 'Rel service', description: 'integration test', basePrice: 100 } })).id;
    const start = new Date(Date.now() + 5 * 86_400_000);
    bookingId = (await prisma.booking.create({
      data: { customerId, providerId, serviceId, serviceAddress: 'x', serviceCity: 'x', startsAt: start, endsAt: new Date(start.getTime() + 3_600_000), estimatedPrice: 100, status: 'COMPLETED' },
    })).id;
  });

  afterAll(async () => {
    await prisma.review.deleteMany({ where: { providerId } });
    await prisma.booking.deleteMany({ where: { providerId } });
    await prisma.favorite.deleteMany({ where: { customerId } });
    await prisma.service.deleteMany({ where: { providerId } });
    await prisma.user.deleteMany({ where: { id: { in: created.users } } });
    await prisma.serviceCategory.deleteMany({ where: { id: { in: created.categories } } });
    await prisma.$disconnect();
  });

  it('prevents duplicate favorites', async () => {
    await prisma.favorite.create({ data: { customerId, providerId } });
    await expect(prisma.favorite.create({ data: { customerId, providerId } })).rejects.toThrow(/Unique constraint/i);
  });

  it('allows one review per booking and enforces the 1–5 rating range', async () => {
    await expect(prisma.review.create({ data: { bookingId, customerId, providerId, rating: 6 } })).rejects.toThrow(/review_rating_range|check constraint/i);
    await prisma.review.create({ data: { bookingId, customerId, providerId, rating: 5 } });
    await expect(prisma.review.create({ data: { bookingId, customerId, providerId, rating: 4 } })).rejects.toThrow(/Unique constraint/i);
  });

  it('refuses a review that names someone other than the booking’s customer', async () => {
    await expect(
      prisma.review.create({ data: { bookingId, customerId: 'someone-else', providerId, rating: 3 } }),
    ).rejects.toThrow(/review_booking_mismatch|check constraint|23514/i);
  });

  it('refuses a booking whose provider does not own the service', async () => {
    const start = new Date(Date.now() + 9 * 86_400_000);
    await expect(
      prisma.booking.create({
        data: { customerId, providerId: 'another-provider', serviceId, serviceAddress: 'x', serviceCity: 'x', startsAt: start, endsAt: new Date(start.getTime() + 3_600_000), estimatedPrice: 100 },
      }),
    ).rejects.toThrow(/booking_service_provider_mismatch|check constraint|23514/i);
  });

  it('refuses to delete a category that still has services (Restrict)', async () => {
    await expect(prisma.serviceCategory.delete({ where: { id: categoryId } })).rejects.toThrow();
  });

  it('refuses to delete a customer who has bookings (Restrict) so history is preserved', async () => {
    await expect(prisma.user.delete({ where: { id: customerId } })).rejects.toThrow();
  });

  it('cascades: deleting a provider user removes their profile and availability', async () => {
    const u = await prisma.user.create({ data: { email: `${tag}-tmp@test.local`, passwordHash: 'x', name: 'T', role: 'PROVIDER', providerProfile: { create: { businessName: 'Tmp', availability: { create: { dayOfWeek: 1, startTime: '09:00', endTime: '17:00' } } } } }, include: { providerProfile: true } });
    const pid = u.providerProfile!.id;
    await prisma.user.delete({ where: { id: u.id } });
    expect(await prisma.providerProfile.count({ where: { id: pid } })).toBe(0);
    expect(await prisma.providerAvailability.count({ where: { providerId: pid } })).toBe(0);
  });

  it('rejects inverted availability windows (CHECK constraint)', async () => {
    await expect(prisma.providerAvailability.create({ data: { providerId, dayOfWeek: 2, startTime: '17:00', endTime: '09:00' } })).rejects.toThrow(/availability_valid_range|check constraint/i);
  });
});
