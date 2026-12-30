import { Prisma, type BookingStatus, type Role } from '@prisma/client';
import { DateTime } from 'luxon';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { pageArgs } from '../utils/pagination';
import { calendarDateIn, dayRangeUtc, generateSlots } from '../utils/slots';
import type { BookingStatusInput, CreateBookingInput, ListBookingsQuery } from '../validators/booking.validators';
import { ACTIVE_STATUSES } from './availability.service';
import { publishNotifications } from '../sockets';
import { notificationService } from './notification.service';

const ACTIVE = [...ACTIVE_STATUSES] as BookingStatus[];
const REVEALED: BookingStatus[] = ['ACCEPTED', 'IN_PROGRESS', 'COMPLETED']; // when a provider may see address/phone
const START_EARLY_MIN = 30;
const HOUR = 3_600_000;

const include = {
  service: { select: { id: true, title: true, priceUnit: true, durationMinutes: true, category: { select: { name: true } } } },
  provider: { select: { id: true, businessName: true, timeZone: true, userId: true, user: { select: { phone: true, avatarUrl: true } } } },
  customer: { select: { id: true, name: true, phone: true } },
  review: { select: { id: true } },
} satisfies Prisma.BookingInclude;
type BookingRow = Prisma.BookingGetPayload<{ include: typeof include }>;

const money = (v: Prisma.Decimal | null) => (v === null ? null : Number(v));

/** Shapes a booking for one viewer. Providers don't see the street address or phone until they accept. */
function shape(b: BookingRow, viewer: 'CUSTOMER' | 'PROVIDER') {
  const { provider, customer, ...rest } = b;
  const revealed = REVEALED.includes(b.status);
  const base = { ...rest, estimatedPrice: money(b.estimatedPrice)!, finalPrice: money(b.finalPrice), hasReview: !!b.review, review: undefined };
  if (viewer === 'CUSTOMER') {
    return {
      ...base,
      provider: { id: provider.id, businessName: provider.businessName, timeZone: provider.timeZone, avatarUrl: provider.user.avatarUrl, phone: revealed ? provider.user.phone : null },
    };
  }
  const { serviceAddress, ...noAddress } = base;
  return {
    ...noAddress,
    serviceAddress: revealed ? serviceAddress : null,
    provider: { id: provider.id, businessName: provider.businessName, timeZone: provider.timeZone },
    customer: { name: customer.name, phone: revealed ? customer.phone : null },
  };
}

const isExclusionViolation = (e: unknown) => /booking_no_overlap|23P01|exclusion/i.test(String((e as Error)?.message ?? ''));
const slotTaken = () => new ApiError(409, 'That time slot is no longer available. Please pick another.', 'SLOT_UNAVAILABLE');

/** Lazy expiry: unanswered requests whose start time has passed no longer hold the slot. */
async function expireStale() {
  const now = new Date();
  const cancelReason = 'Expired: the provider did not respond in time';
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.booking.updateMany({
      where: { status: 'PENDING', startsAt: { lt: now } },
      data: { status: 'CANCELLED', cancelledAt: now, cancelReason },
    });
    if (!count) return;
    // The rows just cancelled carry this exact timestamp and reason.
    const expired = await tx.booking.findMany({
      where: { status: 'CANCELLED', cancelledAt: now, cancelReason },
      select: { id: true },
    });
    await tx.bookingStatusHistory.createMany({
      data: expired.map((b) => ({
        bookingId: b.id,
        fromStatus: 'PENDING' as const,
        toStatus: 'CANCELLED' as const,
        reason: cancelReason,
      })),
    });
  });
}

export const bookingService = {
  async create(customerId: string, input: CreateBookingInput) {
    const start = new Date(input.startsAt);
    try {
      const booking = await prisma.$transaction(async (tx) => {
        const service = await tx.service.findFirst({
          where: { id: input.serviceId, isActive: true, category: { isActive: true }, provider: { verificationStatus: 'VERIFIED', user: { status: 'ACTIVE' } } },
          include: { provider: { select: { id: true, userId: true, timeZone: true, businessName: true } } },
        });
        if (!service) throw ApiError.notFound('This service is not available for booking');
        const { provider } = service;

        // Serialise concurrent bookings for this provider: the second request waits here,
        // then sees the first booking when it re-checks the slot below.
        await tx.$queryRaw`SELECT id FROM "ProviderProfile" WHERE id = ${provider.id} FOR UPDATE`;

        const end = new Date(start.getTime() + service.durationMinutes * 60_000);
        const date = calendarDateIn(start, provider.timeZone);
        const range = dayRangeUtc(date, provider.timeZone);
        const [windows, busy] = await Promise.all([
          tx.providerAvailability.findMany({ where: { providerId: provider.id, isActive: true, dayOfWeek: range.dayOfWeek }, select: { dayOfWeek: true, startTime: true, endTime: true } }),
          tx.booking.findMany({ where: { providerId: provider.id, status: { in: ACTIVE }, startsAt: { lt: range.end }, endsAt: { gt: range.start } }, select: { startsAt: true, endsAt: true } }),
        ]);
        const valid = generateSlots({
          date, timeZone: provider.timeZone, windows, busy, durationMin: service.durationMinutes, now: new Date(),
          minNoticeHours: env.BOOKING_MIN_NOTICE_HOURS, maxAdvanceDays: env.BOOKING_MAX_ADVANCE_DAYS, stepMin: env.SLOT_STEP_MINUTES,
        });
        if (!valid.some((s) => s.getTime() === start.getTime())) throw slotTaken();

        const a = input.address;
        // Reuse an identical saved address instead of piling up a duplicate row per booking.
        const sameAddress = { userId: customerId, line1: a.line1, line2: a.line2 ?? null, city: a.city, state: a.state ?? null, postalCode: a.postalCode ?? null };
        const address =
          (await tx.address.findFirst({ where: sameAddress, select: { id: true } })) ??
          (await tx.address.create({ data: { ...sameAddress, label: 'Booking' }, select: { id: true } }));
        const base = Number(service.basePrice);
        const estimatedPrice = service.priceUnit === 'HOURLY' ? Math.round(base * (service.durationMinutes / 60) * 100) / 100 : base;

        const created = await tx.booking.create({
          data: {
            customerId, providerId: provider.id, serviceId: service.id, addressId: address.id,
            serviceAddress: [a.line1, a.line2, a.city, a.state, a.postalCode].filter(Boolean).join(', '),
            serviceCity: a.city, startsAt: start, endsAt: end, notes: input.notes, estimatedPrice,
          },
          include,
        });
        await tx.bookingStatusHistory.create({
          data: { bookingId: created.id, toStatus: 'PENDING', changedById: customerId, changedByRole: 'CUSTOMER' },
        });
        const note = await notificationService.create(tx, provider.userId, 'BOOKING_REQUESTED', 'New booking request',
          `${service.title} · ${DateTime.fromJSDate(start, { zone: provider.timeZone }).toFormat('ccc d LLL, h:mm a')}`, { bookingId: created.id });
        return { created, note };
      });
      publishNotifications([booking.note]);
      return shape(booking.created, 'CUSTOMER');
    } catch (e) {
      if (isExclusionViolation(e)) throw slotTaken(); // DB-level backstop fired
      throw e;
    }
  },

  async list(userId: string, viewer: 'CUSTOMER' | 'PROVIDER', q: ListBookingsQuery) {
    await expireStale();
    const now = new Date();
    const who: Prisma.BookingWhereInput = viewer === 'CUSTOMER' ? { customerId: userId } : { provider: { userId } };
    const scope: Prisma.BookingWhereInput =
      q.scope === 'upcoming' ? { status: { in: ACTIVE }, endsAt: { gte: now } }
      : q.scope === 'scheduled' ? { status: { in: ['ACCEPTED', 'IN_PROGRESS'] }, endsAt: { gte: now } }
      : q.scope === 'past' ? { OR: [{ status: { notIn: ACTIVE } }, { endsAt: { lt: now } }] }
      : {};
    const where: Prisma.BookingWhereInput = { AND: [who, scope, q.status ? { status: q.status } : {}] };
    const pageSize = q.pageSize ?? q.limit;
    const [total, rows] = await prisma.$transaction([
      prisma.booking.count({ where }),
      prisma.booking.findMany({ where, include, ...pageArgs({ page: q.page, pageSize }), orderBy: [{ startsAt: q.scope === 'upcoming' || q.scope === 'scheduled' ? 'asc' : 'desc' }, { id: 'asc' }] }),
    ]);
    return { items: rows.map((r) => shape(r, viewer)), total, page: q.page, pageSize };
  },

  async get(userId: string, viewer: 'CUSTOMER' | 'PROVIDER', id: string) {
    const b = await prisma.booking.findUnique({ where: { id }, include });
    // 404 (not 403) so ids of other people's bookings can't be probed.
    const owns = b && (viewer === 'CUSTOMER' ? b.customerId === userId : b.provider.userId === userId);
    if (!b || !owns) throw ApiError.notFound('Booking not found');
    return shape(b, viewer);
  },

  async transition(userId: string, role: Role, id: string, input: BookingStatusInput) {
    if (role !== 'CUSTOMER' && role !== 'PROVIDER') throw ApiError.forbidden();
    const viewer = role;
    const b = await this.get(userId, viewer, id); // ownership check
    const { action } = input;

    if (viewer === 'CUSTOMER' && action !== 'cancel') throw ApiError.forbidden('Customers can only cancel bookings');
    const now = Date.now();
    const start = b.startsAt.getTime();
    const from = b.status;
    let to: BookingStatus;
    const data: Prisma.BookingUpdateManyMutationInput = {};

    switch (action) {
      case 'accept':
        if (from !== 'PENDING') throw ApiError.conflict('Only pending requests can be accepted');
        if (start <= now) throw ApiError.conflict('This request’s start time has already passed');
        to = 'ACCEPTED';
        break;
      case 'reject':
        if (from !== 'PENDING') throw ApiError.conflict('Only pending requests can be rejected');
        to = 'REJECTED';
        data.cancelReason = input.reason ?? null;
        break;
      case 'start':
        if (from !== 'ACCEPTED') throw ApiError.conflict('Only accepted bookings can be started');
        if (now < start - START_EARLY_MIN * 60_000) throw ApiError.conflict(`You can start up to ${START_EARLY_MIN} minutes before the booked time`);
        to = 'IN_PROGRESS';
        break;
      case 'complete':
        if (from !== 'IN_PROGRESS') throw ApiError.conflict('Only jobs in progress can be completed');
        to = 'COMPLETED';
        data.completedAt = new Date();
        data.finalPrice = input.finalPrice ?? b.estimatedPrice;
        break;
      case 'cancel':
        if (viewer === 'CUSTOMER') {
          if (from === 'PENDING') {/* free cancellation */}
          else if (from === 'ACCEPTED') {
            if (start - now < env.CANCEL_CUTOFF_HOURS * HOUR)
              throw ApiError.conflict(`Accepted bookings can only be cancelled at least ${env.CANCEL_CUTOFF_HOURS} hours before the start time. Please contact the provider.`);
          } else throw ApiError.conflict('This booking can no longer be cancelled');
        } else {
          if (from !== 'ACCEPTED') throw ApiError.conflict('Only accepted bookings can be cancelled by a provider. Reject pending requests instead.');
          if (!input.reason) throw ApiError.badRequest('Please give the customer a reason', [{ field: 'reason', message: 'A reason is required' }]);
        }
        to = 'CANCELLED';
        data.cancelReason = input.reason ?? null;
        data.cancelledAt = new Date();
        data.cancelledByRole = viewer;
        break;
    }

    const notify = {
      accept: ['BOOKING_ACCEPTED', 'Booking accepted', 'accepted your booking'],
      reject: ['BOOKING_REJECTED', 'Booking declined', 'declined your booking'],
      start: ['GENERAL', 'Service started', 'has started your service'],
      complete: ['BOOKING_COMPLETED', 'Service completed', 'marked your service as completed. You can now leave a review.'],
      cancel: ['BOOKING_CANCELLED', 'Booking cancelled', 'cancelled the booking'],
    }[action] as ['BOOKING_ACCEPTED' | 'BOOKING_REJECTED' | 'GENERAL' | 'BOOKING_COMPLETED' | 'BOOKING_CANCELLED', string, string];

    let note: { userId: string } | undefined;
    await prisma.$transaction(async (tx) => {
      // Compare-and-set on the status we validated against: a concurrent change makes count 0.
      const { count } = await tx.booking.updateMany({ where: { id, status: from }, data: { ...data, status: to } });
      if (!count) throw ApiError.conflict('This booking was just updated. Refresh and try again.');
      await tx.bookingStatusHistory.create({
        data: {
          bookingId: id,
          fromStatus: from,
          toStatus: to,
          changedById: userId,
          changedByRole: viewer,
          reason: action === 'reject' || action === 'cancel' ? (input.reason ?? null) : null,
        },
      });

      const row = await tx.booking.findUniqueOrThrow({ where: { id }, select: { customerId: true, provider: { select: { userId: true, businessName: true } }, customer: { select: { name: true } }, service: { select: { title: true } } } });
      const actor = viewer === 'PROVIDER' ? row.provider.businessName : row.customer.name;
      const recipient = viewer === 'PROVIDER' ? row.customerId : row.provider.userId;
      note = await notificationService.create(tx, recipient, notify[0], notify[1], `${actor} ${notify[2]}: ${row.service.title}`, { bookingId: id });
    });
    if (note) publishNotifications([note]);

    return this.get(userId, viewer, id);
  },

  async summary(userId: string, viewer: 'CUSTOMER' | 'PROVIDER') {
    await expireStale();
    const now = new Date();
    if (viewer === 'CUSTOMER') {
      const where = { customerId: userId };
      const [total, upcoming, completed, pending] = await Promise.all([
        prisma.booking.count({ where }),
        prisma.booking.count({ where: { ...where, status: { in: ['PENDING', 'ACCEPTED', 'IN_PROGRESS'] }, endsAt: { gte: now } } }),
        prisma.booking.count({ where: { ...where, status: 'COMPLETED' } }),
        prisma.booking.count({ where: { ...where, status: 'PENDING' } }),
      ]);
      return { total, upcoming, completed, pending };
    }
    const where = { provider: { userId } };
    const [total, pending, upcoming, completed, earnings, profile] = await Promise.all([
      prisma.booking.count({ where }),
      prisma.booking.count({ where: { ...where, status: 'PENDING' } }),
      prisma.booking.count({ where: { ...where, status: { in: ['ACCEPTED', 'IN_PROGRESS'] }, endsAt: { gte: now } } }),
      prisma.booking.count({ where: { ...where, status: 'COMPLETED' } }),
      prisma.booking.aggregate({ where: { ...where, status: 'COMPLETED' }, _sum: { finalPrice: true } }),
      prisma.providerProfile.findUnique({ where: { userId }, select: { ratingAvg: true, ratingCount: true } }),
    ]);
    return { total, pending, upcoming, completed, earnings: Number(earnings._sum.finalPrice ?? 0), ratingAvg: profile?.ratingAvg ?? 0, ratingCount: profile?.ratingCount ?? 0 };
  },
};
