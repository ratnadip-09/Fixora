import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  providerProfile: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
  serviceCategory: { findFirst: vi.fn(), findMany: vi.fn() },
  service: { create: vi.fn(), updateMany: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), deleteMany: vi.fn() },
  booking: { count: vi.fn() },
  notification: { create: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock('../src/config/prisma', () => ({ prisma: db }));
vi.mock('../src/services/account-status.service', () => ({ getAccountStatus: vi.fn(async () => 'ACTIVE'), invalidateAccountStatus: vi.fn() }));

import { createApp } from '../src/app';
import { haversineKm } from '../src/utils/geo';
import { signAccessToken } from '../src/utils/jwt';

const app = createApp();
const as = (role: 'CUSTOMER' | 'PROVIDER' | 'ADMIN') => `Bearer ${signAccessToken({ sub: 'user-1', role })}`;
const uuid = '11111111-1111-4111-8111-111111111111';
const validService = { categoryId: uuid, title: 'Leak repair', description: 'Fix leaking taps and pipes', basePrice: 499, priceUnit: 'FIXED', durationMinutes: 60 };

beforeEach(() => {
  vi.clearAllMocks();
  db.providerProfile.findUnique.mockResolvedValue({ id: 'prov-1' });
  db.serviceCategory.findFirst.mockResolvedValue({ id: uuid });
});

describe('provider service management', () => {
  it('only providers can create services', async () => {
    const res = await request(app).post('/api/provider/services').set('Authorization', as('CUSTOMER')).send(validService);
    expect(res.status).toBe(403);
    expect(db.service.create).not.toHaveBeenCalled();
  });

  it('rejects invalid prices with field errors', async () => {
    const res = await request(app).post('/api/provider/services').set('Authorization', as('PROVIDER')).send({ ...validService, basePrice: -5 });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('basePrice');
  });

  it('creates a service owned by the caller’s provider profile', async () => {
    db.service.create.mockResolvedValue({ id: 's1', ...validService, providerId: 'prov-1' });
    const res = await request(app).post('/api/provider/services').set('Authorization', as('PROVIDER')).send(validService);
    expect(res.status).toBe(201);
    expect(db.service.create.mock.calls[0][0].data.providerId).toBe('prov-1');
  });

  it('refuses to edit or delete another provider’s service (404, scoped by providerId)', async () => {
    db.service.updateMany.mockResolvedValue({ count: 0 });
    const upd = await request(app).patch(`/api/provider/services/${uuid}`).set('Authorization', as('PROVIDER')).send({ title: 'Hacked title' });
    expect(upd.status).toBe(404);
    expect(db.service.updateMany.mock.calls[0][0].where).toEqual({ id: uuid, providerId: 'prov-1' });

    db.booking.count.mockResolvedValue(0);
    db.service.deleteMany.mockResolvedValue({ count: 0 });
    expect((await request(app).delete(`/api/provider/services/${uuid}`).set('Authorization', as('PROVIDER'))).status).toBe(404);
  });

  it('blocks deleting a service that has bookings', async () => {
    db.booking.count.mockResolvedValue(2);
    const res = await request(app).delete(`/api/provider/services/${uuid}`).set('Authorization', as('PROVIDER'));
    expect(res.status).toBe(409);
  });

  it('requires latitude and longitude together', async () => {
    const res = await request(app).patch('/api/provider/profile').set('Authorization', as('PROVIDER')).send({ latitude: 24.8 });
    expect(res.status).toBe(400);
  });
});

describe('public search', () => {
  const row = (id: string, lat: number, lng: number, price: number) => ({
    id, title: id, basePrice: price, category: { id: 'c', name: 'Plumbing', slug: 'plumbing' },
    provider: { id: 'p', businessName: 'X', city: 'Imphal', latitude: lat, longitude: lng, serviceRadiusKm: 10, ratingAvg: 4, ratingCount: 3, verificationStatus: 'VERIFIED', user: { avatarUrl: null } },
  });

  it('is public and only queries active services of verified providers', async () => {
    db.$transaction.mockResolvedValue([0, []]);
    const res = await request(app).get('/api/search?q=tap&minPrice=100&sort=price_asc');
    expect(res.status).toBe(200);
    const where = db.service.findMany.mock.calls[0][0].where;
    expect(where.isActive).toBe(true);
    expect(where.provider.verificationStatus).toBe('VERIFIED');
    expect(where.provider.user.status).toBe('ACTIVE');
    expect(where.basePrice).toEqual({ gte: 100 });
  });

  it('filters by radius, sorts nearest first and never leaks coordinates', async () => {
    db.service.findMany.mockResolvedValue([row('far', 24.9, 93.9, 100), row('near', 24.81, 93.94, 300), row('outside', 26.5, 91.0, 50)]);
    const res = await request(app).get('/api/search?lat=24.8&lng=93.94&radiusKm=30&sort=distance');
    expect(res.status).toBe(200);
    expect(res.body.items.map((i: { id: string }) => i.id)).toEqual(['near', 'far']);
    expect(res.body.items[0].distanceKm).toBeLessThan(res.body.items[1].distanceKm);
    expect(res.body.items[0].provider).not.toHaveProperty('latitude');
  });

  it('validates query params', async () => {
    expect((await request(app).get('/api/search?lat=24.8')).status).toBe(400);
    expect((await request(app).get('/api/search?sort=distance')).status).toBe(400);
    expect((await request(app).get('/api/search?minRating=9')).status).toBe(400);
  });

  it('hides unverified providers’ pages with a 404', async () => {
    db.providerProfile.findFirst.mockResolvedValue(null);
    expect((await request(app).get(`/api/providers/${uuid}`)).status).toBe(404);
  });
});

describe('admin and uploads', () => {
  it('verification is admin-only', async () => {
    const body = { status: 'VERIFIED' };
    expect((await request(app).patch(`/api/admin/providers/${uuid}/verification`).set('Authorization', as('PROVIDER')).send(body)).status).toBe(403);
    db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
    db.providerProfile.update.mockResolvedValue({ id: uuid, userId: 'u9', verificationStatus: 'VERIFIED', verificationNote: null });
    const ok = await request(app).patch(`/api/admin/providers/${uuid}/verification`).set('Authorization', as('ADMIN')).send(body);
    expect(ok.status).toBe(200);
    expect(db.providerProfile.update.mock.calls[0][0].data.verifiedAt).toBeInstanceOf(Date);
    expect(db.notification.create.mock.calls[0][0].data).toMatchObject({ userId: 'u9', type: 'PROVIDER_VERIFICATION' });
  });

  it('category management is admin-only', async () => {
    const res = await request(app).post('/api/admin/categories').set('Authorization', as('CUSTOMER')).send({ name: 'Gardening', description: 'Lawn and garden care' });
    expect(res.status).toBe(403);
  });

  it('upload signing returns 503 until Cloudinary is configured', async () => {
    const res = await request(app).post('/api/uploads/signature').set('Authorization', as('PROVIDER')).send({ folder: 'avatars' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('UPLOADS_DISABLED');
  });
});

describe('geo utils', () => {
  it('computes realistic distances', () => {
    expect(haversineKm(28.6139, 77.209, 19.076, 72.8777)).toBeGreaterThan(1100);
    expect(haversineKm(28.6139, 77.209, 28.6139, 77.209)).toBe(0);
  });
});
