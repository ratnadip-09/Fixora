import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

// Limiters are switched off in other tests; this file runs them.
vi.mock('../src/config/env', async (original) => ({ ...(await original<object>()), isTest: false }));
vi.mock('../src/config/logger', async () => ({ logger: (await import('pino')).pino({ level: 'silent' }) }));
vi.mock('../src/config/prisma', () => ({
  prisma: {
    user: { findUnique: vi.fn(async () => ({ status: 'ACTIVE' })) },
    serviceCategory: { findMany: vi.fn(async () => []) },
  },
}));

import { createApp } from '../src/app';
import { signAccessToken } from '../src/utils/jwt';

const app = createApp();

describe('rate limits', () => {
  it('limits the API but never the health check', async () => {
    expect((await request(app).get('/api/categories')).headers['ratelimit-limit']).toBe('300');
    expect((await request(app).get('/api/health')).headers['ratelimit-limit']).toBeUndefined();
  });

  it('counts uploads per user, not per network', async () => {
    const as = (sub: string) => ({ Authorization: `Bearer ${signAccessToken({ sub, role: 'CUSTOMER' })}` });
    // 503 = allowed through, but uploads are not configured here.
    const upload = (user: string) =>
      request(app).post('/api/uploads/signature').set(as(user)).send({ folder: 'avatars' });
    for (let i = 0; i < 30; i++) expect((await upload('first')).status).toBe(503);
    expect((await upload('first')).status).toBe(429);
    expect((await upload('second')).status).toBe(503);
  });
});
