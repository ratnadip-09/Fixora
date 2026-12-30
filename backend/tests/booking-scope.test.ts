import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  booking: { updateMany: vi.fn(), count: vi.fn(), findMany: vi.fn() },
  // Both forms: the batch used for lists and the callback used to expire stale requests.
  $transaction: vi.fn((work: any): Promise<unknown> => (Array.isArray(work) ? Promise.all(work) : work(db))),
}));
vi.mock('../src/config/prisma', () => ({ prisma: db }));

import { createApp } from '../src/app';
import { signAccessToken } from '../src/utils/jwt';

describe('booking list scope "scheduled"', () => {
  it('returns confirmed future work only, soonest first, so pages are counted correctly', async () => {
    db.user.findUnique.mockResolvedValue({ status: 'ACTIVE' });
    db.booking.updateMany.mockResolvedValue({ count: 0 });
    db.booking.count.mockResolvedValue(0);
    db.booking.findMany.mockResolvedValue([]);

    const res = await request(createApp())
      .get('/api/provider/bookings?scope=scheduled&page=2&pageSize=20')
      .set('Authorization', `Bearer ${signAccessToken({ sub: 'u1', role: 'PROVIDER' })}`);

    expect(res.status).toBe(200);
    const args = db.booking.findMany.mock.calls[0][0];
    expect(args.where.AND[1]).toEqual({ status: { in: ['ACCEPTED', 'IN_PROGRESS'] }, endsAt: { gte: expect.any(Date) } });
    expect(args.orderBy[0]).toEqual({ startsAt: 'asc' });
    expect([args.skip, args.take]).toEqual([20, 20]);
    expect(db.booking.count).toHaveBeenCalledWith({ where: args.where });
  });
});
