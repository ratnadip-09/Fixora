import { DateTime } from 'luxon';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/config/prisma';
import { bookingService } from '../../src/services/booking.service';

/**
 * Real-database proof that double-booking is impossible.
 * Prerequisites: migrations applied AND `npm run db:constraints` run (exclusion constraint).
 */
const ZONE = 'Asia/Kolkata';
const tag = `int-${Date.now()}`;
const ids: { users: string[]; provider?: string; category?: string; service?: string } = { users: [] };
let customers: string[] = [];

const start = () => DateTime.now().setZone(ZONE).plus({ days: 4 }).set({ hour: 10, minute: 0, second: 0, millisecond: 0 });
const input = (s: DateTime, serviceId: string) => ({ serviceId, startsAt: s.toUTC().toISO()!, address: { line1: '1 Test Street', city: 'Imphal' } });

describe.skipIf(!process.env.TEST_DATABASE_URL)('booking concurrency (PostgreSQL)', () => {
  beforeAll(async () => {
    const category = await prisma.serviceCategory.create({ data: { name: `Cat ${tag}`, slug: `cat-${tag}`, description: 'integration test' } });
    const owner = await prisma.user.create({
      data: {
        email: `${tag}-prov@test.local`, passwordHash: 'x', name: 'Prov', role: 'PROVIDER',
        providerProfile: { create: { businessName: 'Int Provider', verificationStatus: 'VERIFIED', timeZone: ZONE } },
      },
      include: { providerProfile: true },
    });
    const providerId = owner.providerProfile!.id;
    await prisma.providerAvailability.createMany({ data: Array.from({ length: 7 }, (_, d) => ({ providerId, dayOfWeek: d, startTime: '09:00', endTime: '17:00' })) });
    const service = await prisma.service.create({ data: { providerId, categoryId: category.id, title: 'Int service', description: 'integration test', basePrice: 100, durationMinutes: 60 } });
    const cs = await Promise.all(Array.from({ length: 10 }, (_, i) => prisma.user.create({ data: { email: `${tag}-c${i}@test.local`, passwordHash: 'x', name: `C${i}` } })));
    customers = cs.map((c) => c.id);
    Object.assign(ids, { users: [owner.id, ...customers], provider: providerId, category: category.id, service: service.id });
  });

  afterAll(async () => {
    await prisma.booking.deleteMany({ where: { providerId: ids.provider } });
    await prisma.address.deleteMany({ where: { userId: { in: customers } } });
    await prisma.notification.deleteMany({ where: { userId: { in: ids.users } } });
    await prisma.service.deleteMany({ where: { id: ids.service } });
    await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
    await prisma.serviceCategory.deleteMany({ where: { id: ids.category } });
    await prisma.$disconnect();
  });

  it('10 simultaneous requests for one slot produce exactly one booking', async () => {
    const results = await Promise.allSettled(customers.map((c) => bookingService.create(c, input(start(), ids.service!))));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await prisma.booking.count({ where: { providerId: ids.provider } })).toBe(1);
  });

  it('the database itself rejects an overlapping row that bypasses the API', async () => {
    const s = start().plus({ minutes: 30 }).toUTC().toJSDate();
    await expect(
      prisma.booking.create({
        data: {
          customerId: customers[0], providerId: ids.provider!, serviceId: ids.service!, serviceAddress: 'x', serviceCity: 'x',
          startsAt: s, endsAt: new Date(s.getTime() + 3_600_000), estimatedPrice: 100,
        },
      }),
    ).rejects.toThrow(/booking_no_overlap|exclusion|23P01/i);
  });
});
