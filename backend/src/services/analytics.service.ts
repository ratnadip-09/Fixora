import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';

/** "YYYY-MM" keys for the last `n` calendar months (UTC), oldest first. */
export function monthKeys(n: number, now = new Date()) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}
export const monthOf = (d: Date) => d.toISOString().slice(0, 7);
export const monthsAgoStart = (n: number, now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1), 1));

const MONTHS = 12;

export const analyticsService = {
  async provider(userId: string, now = new Date()) {
    const profile = await prisma.providerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) throw ApiError.forbidden('Only providers can do that');
    const rows = await prisma.booking.findMany({
      where: { providerId: profile.id, startsAt: { gte: monthsAgoStart(MONTHS, now) } },
      select: { status: true, startsAt: true, finalPrice: true },
    });
    const keys = monthKeys(MONTHS, now);
    const monthly = Object.fromEntries(keys.map((k) => [k, { month: k, bookings: 0, completed: 0, earnings: 0 }]));
    const distribution: Record<string, number> = {};
    for (const r of rows) {
      const m = monthly[monthOf(r.startsAt)];
      distribution[r.status] = (distribution[r.status] ?? 0) + 1;
      if (!m) continue;
      if (r.status !== 'CANCELLED' && r.status !== 'REJECTED') m.bookings++;
      if (r.status === 'COMPLETED') { m.completed++; m.earnings += Number(r.finalPrice ?? 0); }
    }
    const months = keys.map((k) => monthly[k]);
    const thisMonth = monthly[monthOf(now)];
    const completed = months.reduce((a, m) => a + m.completed, 0);
    const earnings = months.reduce((a, m) => a + m.earnings, 0);
    return {
      months,
      distribution: Object.entries(distribution).map(([status, count]) => ({ status, count })),
      thisMonthEarnings: thisMonth?.earnings ?? 0,
      last12Earnings: earnings,
      averageJobValue: completed ? Math.round((earnings / completed) * 100) / 100 : 0,
    };
  },

  async admin(now = new Date()) {
    const from = monthsAgoStart(MONTHS, now);
    const [users, bookings, distribution, recentBookings, recentUsers] = await Promise.all([
      prisma.user.findMany({ where: { createdAt: { gte: from }, role: { not: 'ADMIN' } }, select: { role: true, createdAt: true } }),
      prisma.booking.findMany({ where: { createdAt: { gte: from } }, select: { status: true, createdAt: true } }),
      prisma.booking.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.booking.findMany({ orderBy: { createdAt: 'desc' }, take: 8, select: { createdAt: true, status: true, service: { select: { title: true } }, customer: { select: { name: true } } } }),
      prisma.user.findMany({ where: { role: { not: 'ADMIN' } }, orderBy: { createdAt: 'desc' }, take: 6, select: { createdAt: true, role: true, name: true } }),
    ]);
    const keys = monthKeys(MONTHS, now);
    const reg = Object.fromEntries(keys.map((k) => [k, { month: k, customers: 0, providers: 0 }]));
    const bk = Object.fromEntries(keys.map((k) => [k, { month: k, bookings: 0, completed: 0 }]));
    users.forEach((u) => {
      const m = reg[monthOf(u.createdAt)];
      if (!m) return;
      if (u.role === 'PROVIDER') m.providers++;
      else m.customers++;
    });
    bookings.forEach((b) => { const m = bk[monthOf(b.createdAt)]; if (m) { m.bookings++; if (b.status === 'COMPLETED') m.completed++; } });

    const activity = [
      ...recentBookings.map((b) => ({ at: b.createdAt, type: 'booking' as const, text: `${b.customer.name} booked “${b.service.title}” (${b.status.toLowerCase().replace('_', ' ')})` })),
      ...recentUsers.map((u) => ({ at: u.createdAt, type: 'signup' as const, text: `${u.name} joined as a ${u.role.toLowerCase()}` })),
    ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 10);

    return {
      registrations: keys.map((k) => reg[k]),
      bookingsByMonth: keys.map((k) => bk[k]),
      statusDistribution: distribution.map((d) => ({ status: d.status, count: d._count._all })),
      activity,
    };
  },
};
