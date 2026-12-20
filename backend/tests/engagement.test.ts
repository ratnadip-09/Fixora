import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => {
  const m = () => vi.fn();
  const d: Record<string, any> = {
    booking: { findUnique: m(), findMany: m(), groupBy: m() },
    review: { create: m(), aggregate: m(), update: m(), updateMany: m() },
    providerProfile: { update: m(), findFirst: m(), findUnique: m() },
    notification: { create: m() },
    favorite: { upsert: m(), deleteMany: m() },
    complaint: { create: m() },
    user: { findMany: m(), findUnique: m(), update: m() },
  };
  d.$transaction = vi.fn(async (arg: any) => (typeof arg === 'function' ? arg(d) : Promise.all(arg)));
  return d;
});
vi.mock('../src/config/prisma', () => ({ prisma: db }));
vi.mock('../src/services/account-status.service', () => ({ getAccountStatus: vi.fn(async () => 'ACTIVE'), invalidateAccountStatus: vi.fn() }));

import { createApp } from '../src/app';
import { monthKeys } from '../src/services/analytics.service';
import { signAccessToken } from '../src/utils/jwt';

const app = createApp();
const as = (sub: string, role: 'CUSTOMER' | 'PROVIDER' | 'ADMIN') => `Bearer ${signAccessToken({ sub, role })}`;
const cust = as('cust-1', 'CUSTOMER'), prov = as('prov-user', 'PROVIDER'), admin = as('admin-1', 'ADMIN');
const id = '33333333-3333-4333-8333-333333333333';

const completedBooking = (over: object = {}) => ({
  customerId: 'cust-1', providerId: 'prov-1', status: 'COMPLETED', review: null, provider: { userId: 'prov-user' },
  service: { title: 'Leak repair' }, customer: { name: 'Ravi Kumar' }, ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  db.notification.create.mockImplementation(async ({ data }: any) => data);
  db.review.create.mockResolvedValue({ id: 'r1' });
  db.review.aggregate.mockResolvedValue({ _avg: { rating: 4.5 }, _count: { rating: 2 } });
});

describe('reviews', () => {
  const post = (auth: string, body: object = {}) => request(app).post('/api/reviews').set('Authorization', auth).send({ bookingId: id, rating: 5, comment: 'Great', ...body });

  it('lets the customer review a completed booking and updates the provider rating in the same transaction', async () => {
    db.booking.findUnique.mockResolvedValue(completedBooking());
    const res = await post(cust);
    expect(res.status).toBe(201);
    expect(db.review.create.mock.calls[0][0].data).toMatchObject({ bookingId: id, customerId: 'cust-1', providerId: 'prov-1', rating: 5 });
    expect(db.review.aggregate.mock.calls[0][0].where).toEqual({ providerId: 'prov-1', isHidden: false });
    expect(db.providerProfile.update.mock.calls[0][0].data).toEqual({ ratingAvg: 4.5, ratingCount: 2 });
    expect(db.notification.create.mock.calls[0][0].data).toMatchObject({ userId: 'prov-user', type: 'REVIEW_RECEIVED' });
  });

  it('refuses reviews for bookings that are not completed', async () => {
    db.booking.findUnique.mockResolvedValue(completedBooking({ status: 'ACCEPTED' }));
    expect((await post(cust)).status).toBe(409);
    expect(db.review.create).not.toHaveBeenCalled();
  });

  it('refuses a second review and reviews of other people’s bookings', async () => {
    db.booking.findUnique.mockResolvedValue(completedBooking({ review: { id: 'old' } }));
    expect((await post(cust)).status).toBe(409);
    db.booking.findUnique.mockResolvedValue(completedBooking({ customerId: 'someone-else' }));
    expect((await post(cust)).status).toBe(404);
  });

  it('validates the rating range and role', async () => {
    expect((await post(cust, { rating: 6 })).status).toBe(400);
    expect((await post(cust, { rating: 0 })).status).toBe(400);
    expect((await post(prov)).status).toBe(403);
  });

  it('providers reply only to their own reviews', async () => {
    db.review.updateMany.mockResolvedValue({ count: 0 });
    const miss = await request(app).post(`/api/provider/reviews/${id}/reply`).set('Authorization', prov).send({ reply: 'Thanks!' });
    expect(miss.status).toBe(404);
    expect(db.review.updateMany.mock.calls[0][0].where).toEqual({ id, provider: { userId: 'prov-user' } });
    db.review.updateMany.mockResolvedValue({ count: 1 });
    expect((await request(app).post(`/api/provider/reviews/${id}/reply`).set('Authorization', prov).send({ reply: 'Thanks!' })).status).toBe(204);
  });

  it('hiding a review recalculates the provider rating', async () => {
    db.review.update.mockReturnValue(Promise.resolve({ id, isHidden: true, providerId: 'prov-1' }));
    const res = await request(app).patch(`/api/admin/reviews/${id}`).set('Authorization', admin).send({ isHidden: true });
    expect(res.status).toBe(200);
    expect(db.providerProfile.update).toHaveBeenCalledOnce();
    expect((await request(app).patch(`/api/admin/reviews/${id}`).set('Authorization', cust).send({ isHidden: true })).status).toBe(403);
  });
});

describe('favorites', () => {
  it('adds idempotently and only for verified providers', async () => {
    db.providerProfile.findFirst.mockResolvedValue(null);
    expect((await request(app).put(`/api/favorites/${id}`).set('Authorization', cust)).status).toBe(404);
    db.providerProfile.findFirst.mockResolvedValue({ id });
    expect((await request(app).put(`/api/favorites/${id}`).set('Authorization', cust)).status).toBe(204);
    expect(db.favorite.upsert.mock.calls[0][0].where).toEqual({ customerId_providerId: { customerId: 'cust-1', providerId: id } });
  });

  it('is customer-only and removal is scoped to the caller', async () => {
    expect((await request(app).put(`/api/favorites/${id}`).set('Authorization', prov)).status).toBe(403);
    db.favorite.deleteMany.mockResolvedValue({ count: 1 });
    await request(app).delete(`/api/favorites/${id}`).set('Authorization', cust).expect(204);
    expect(db.favorite.deleteMany.mock.calls[0][0].where).toEqual({ customerId: 'cust-1', providerId: id });
  });
});

describe('complaints', () => {
  const body = { subject: 'No show', description: 'Provider never arrived', bookingId: id };

  it('records who the complaint is against and notifies admins', async () => {
    db.booking.findUnique.mockResolvedValue({ customerId: 'cust-1', provider: { userId: 'prov-user' } });
    db.complaint.create.mockResolvedValue({ id: 'c1', status: 'OPEN' });
    db.user.findMany.mockResolvedValue([{ id: 'admin-1' }, { id: 'admin-2' }]);
    const res = await request(app).post('/api/complaints').set('Authorization', cust).send(body);
    expect(res.status).toBe(201);
    expect(db.complaint.create.mock.calls[0][0].data).toMatchObject({ authorId: 'cust-1', againstUserId: 'prov-user', bookingId: id });
    expect(db.notification.create).toHaveBeenCalledTimes(2);
  });

  it('rejects complaints about bookings the user is not part of', async () => {
    db.booking.findUnique.mockResolvedValue({ customerId: 'other', provider: { userId: 'other-prov' } });
    expect((await request(app).post('/api/complaints').set('Authorization', cust).send(body)).status).toBe(404);
  });
});

describe('admin user management', () => {
  const suspend = (target: string) => request(app).patch(`/api/admin/users/${target}/status`).set('Authorization', admin).send({ status: 'SUSPENDED' });

  it('suspends customers and revokes their sessions', async () => {
    db.user.findUnique.mockResolvedValue({ id, role: 'CUSTOMER' });
    db.user.update.mockResolvedValue({ id, status: 'SUSPENDED' });
    expect((await suspend(id)).status).toBe(200);
    expect(db.user.update.mock.calls[0][0].data).toEqual({ status: 'SUSPENDED', tokenVersion: { increment: 1 } });
  });

  it('never lets an admin be suspended, including themselves', async () => {
    db.user.findUnique.mockResolvedValue({ id, role: 'ADMIN' });
    expect((await suspend(id)).status).toBe(403);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it('is admin-only', async () => {
    expect((await request(app).get('/api/admin/users').set('Authorization', cust)).status).toBe(403);
    expect((await request(app).get('/api/admin/analytics').set('Authorization', prov)).status).toBe(403);
  });
});

describe('analytics', () => {
  it('builds 12 UTC month keys ending in the current month', () => {
    const keys = monthKeys(12, new Date('2030-03-15T10:00:00Z'));
    expect(keys).toHaveLength(12);
    expect(keys[0]).toBe('2029-04');
    expect(keys[11]).toBe('2030-03');
  });

  it('aggregates provider earnings and bookings per month from real rows', async () => {
    const now = new Date();
    const thisMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 2, 10));
    db.providerProfile.findUnique.mockResolvedValue({ id: 'prov-1' });
    db.booking.findMany.mockResolvedValue([
      { status: 'COMPLETED', startsAt: thisMonth, finalPrice: 500 },
      { status: 'COMPLETED', startsAt: thisMonth, finalPrice: 300 },
      { status: 'CANCELLED', startsAt: thisMonth, finalPrice: null },
      { status: 'PENDING', startsAt: thisMonth, finalPrice: null },
    ]);
    const res = await request(app).get('/api/provider/analytics').set('Authorization', prov);
    expect(res.status).toBe(200);
    const current = res.body.months.at(-1);
    expect(current).toMatchObject({ bookings: 3, completed: 2, earnings: 800 });
    expect(res.body.thisMonthEarnings).toBe(800);
    expect(res.body.averageJobValue).toBe(400);
    expect(res.body.months).toHaveLength(12);
  });
});
