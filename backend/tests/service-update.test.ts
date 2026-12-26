import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  providerProfile: { findUnique: vi.fn() },
  service: { updateMany: vi.fn(), findFirst: vi.fn() },
}));
vi.mock('../src/config/prisma', () => ({ prisma: db }));

import { createApp } from '../src/app';
import { signAccessToken } from '../src/utils/jwt';
import { serviceSchema } from '../src/validators/marketplace.validators';

const id = '11111111-1111-4111-8111-111111111111';
const patch = (body: object) =>
  request(createApp())
    .patch(`/api/provider/services/${id}`)
    .set('Authorization', `Bearer ${signAccessToken({ sub: 'u1', role: 'PROVIDER' })}`)
    .send(body);

describe('service partial updates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.user.findUnique.mockResolvedValue({ status: 'ACTIVE' });
    db.providerProfile.findUnique.mockResolvedValue({ id: 'p1' });
    db.service.updateMany.mockResolvedValue({ count: 1 });
    db.service.findFirst.mockResolvedValue({ id, basePrice: 500 });
  });

  it.each([{ isActive: false }, { isActive: true }, { title: 'New title' }])('writes only the fields sent: %o', async (body) => {
    const res = await patch(body);
    expect(res.status).toBe(200);
    expect(db.service.updateMany.mock.calls[0][0].data).toStrictEqual(body);
  });

  it('still applies defaults when creating a service', () => {
    const created = serviceSchema.parse({ categoryId: id, title: 'Tap repair', description: 'Fixes leaking taps.', basePrice: 100 });
    expect(created).toMatchObject({ priceUnit: 'FIXED', durationMinutes: 60 });
  });
});
