import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { calendarDateIn, dayRangeUtc, generateSlots, isValidDate, isValidZone } from '../utils/slots';

async function providerFor(userId: string) {
  const p = await prisma.providerProfile.findUnique({ where: { userId }, select: { id: true, timeZone: true } });
  if (!p) throw ApiError.forbidden('Only providers can do that');
  return p;
}

export const ACTIVE_STATUSES = ['PENDING', 'ACCEPTED', 'IN_PROGRESS'] as const;

export const availabilityService = {
  async getMine(userId: string) {
    const p = await providerFor(userId);
    const windows = await prisma.providerAvailability.findMany({
      where: { providerId: p.id, isActive: true },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      select: { dayOfWeek: true, startTime: true, endTime: true },
    });
    return { timeZone: p.timeZone, windows };
  },

  /** Replaces the whole weekly schedule atomically. */
  async replaceMine(userId: string, windows: { dayOfWeek: number; startTime: string; endTime: string }[]) {
    const p = await providerFor(userId);
    await prisma.$transaction([
      prisma.providerAvailability.deleteMany({ where: { providerId: p.id } }),
      prisma.providerAvailability.createMany({ data: windows.map((w) => ({ ...w, providerId: p.id })) }),
    ]);
    return this.getMine(userId);
  },

  /** Bookable start times for a service on a date (public). */
  async slotsForService(serviceId: string, date: string) {
    const service = await prisma.service.findFirst({
      where: { id: serviceId, isActive: true, provider: { verificationStatus: 'VERIFIED', user: { status: 'ACTIVE' } } },
      select: { durationMinutes: true, provider: { select: { id: true, timeZone: true } } },
    });
    if (!service) throw ApiError.notFound('Service not found');
    const { id: providerId, timeZone } = service.provider;
    if (!isValidZone(timeZone) || !isValidDate(date, timeZone)) throw ApiError.badRequest('Invalid date');

    const range = dayRangeUtc(date, timeZone);
    const [windows, busy] = await Promise.all([
      prisma.providerAvailability.findMany({ where: { providerId, isActive: true, dayOfWeek: range.dayOfWeek }, select: { dayOfWeek: true, startTime: true, endTime: true } }),
      prisma.booking.findMany({
        where: { providerId, status: { in: [...ACTIVE_STATUSES] }, startsAt: { lt: range.end }, endsAt: { gt: range.start } },
        select: { startsAt: true, endsAt: true },
      }),
    ]);
    const slots = generateSlots({
      date, timeZone, windows, busy, durationMin: service.durationMinutes, now: new Date(),
      minNoticeHours: env.BOOKING_MIN_NOTICE_HOURS, maxAdvanceDays: env.BOOKING_MAX_ADVANCE_DAYS, stepMin: env.SLOT_STEP_MINUTES,
    });
    return { date, timeZone, durationMinutes: service.durationMinutes, slots: slots.map((s) => s.toISOString()) };
  },
};

export { calendarDateIn };
