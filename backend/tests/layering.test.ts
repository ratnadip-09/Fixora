import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  user: { findUnique: vi.fn(), update: vi.fn(), count: vi.fn() },
  providerProfile: { count: vi.fn() },
  booking: { count: vi.fn() },
  serviceCategory: { findMany: vi.fn() },
}));
vi.mock('../src/config/prisma', () => ({ prisma: db }));

import { createApp } from '../src/app';
import { signAccessToken } from '../src/utils/jwt';

const token = (role: 'CUSTOMER' | 'ADMIN') => `Bearer ${signAccessToken({ sub: 'u1', role })}`;

describe('endpoints whose database access moved into services', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.user.findUnique.mockResolvedValue({
      id: 'u1',
      status: 'ACTIVE',
      name: 'Asha',
      passwordHash: 'x',
      tokenVersion: 0,
    });
  });

  it('reports readiness from the database connection', async () => {
    db.$queryRaw.mockResolvedValueOnce([1]).mockRejectedValueOnce(new Error('down'));
    const app = createApp();
    const up = await request(app).get('/api/health/ready');
    const down = await request(app).get('/api/health/ready');
    expect([up.status, up.body]).toEqual([200, { status: 'ready' }]);
    expect([down.status, down.body]).toEqual([503, { status: 'database unavailable' }]);
  });

  it('lists active categories with public fields only', async () => {
    db.serviceCategory.findMany.mockResolvedValue([{ id: 'c1', name: 'Plumbing' }]);
    const res = await request(createApp()).get('/api/categories');
    expect(res.body).toEqual({ categories: [{ id: 'c1', name: 'Plumbing' }] });
    expect(db.serviceCategory.findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, slug: true, description: true, imageUrl: true },
    });
  });

  it('updates only the signed-in user and never returns secrets', async () => {
    const res = await request(createApp())
      .patch('/api/users/me')
      .set('Authorization', token('CUSTOMER'))
      .send({ name: 'New Name', role: 'ADMIN' });
    expect(res.status).toBe(200);
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { name: 'New Name' } });
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(res.body.user).not.toHaveProperty('tokenVersion');
  });

  it('builds admin statistics from counts', async () => {
    db.user.count.mockResolvedValueOnce(10).mockResolvedValueOnce(4);
    db.providerProfile.count.mockResolvedValueOnce(3).mockResolvedValueOnce(1);
    db.booking.count.mockResolvedValueOnce(20).mockResolvedValueOnce(12).mockResolvedValueOnce(2);
    const res = await request(createApp()).get('/api/admin/stats').set('Authorization', token('ADMIN'));
    expect(res.body).toEqual({
      customers: 10,
      providers: 4,
      verifiedProviders: 3,
      unverifiedProviders: 1,
      pendingProviders: 1,
      bookings: 20,
      completedBookings: 12,
      pendingBookings: 2,
    });
  });
});
