import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory stand-in for Prisma so tests exercise real routing, validation,
// bcrypt, JWT and RBAC without a database. DB-level tests arrive with Level 3.
const store = vi.hoisted(() => ({ users: [] as any[], sessions: [] as any[], counts: { customers: 0 } }));

vi.mock('../src/config/prisma', () => {
  const clone = (u: any) => (u ? { ...u, providerProfile: u.providerProfile ?? null } : null);
  return {
    prisma: {
      user: {
        findUnique: vi.fn(async ({ where }: any) =>
          clone(store.users.find((u) => (where.email ? u.email === where.email : u.id === where.id))),
        ),
        create: vi.fn(async ({ data }: any) => {
          const user = {
            id: `u${store.users.length + 1}`,
            status: 'ACTIVE',
            tokenVersion: 0,
            avatarUrl: null,
            createdAt: new Date(),
            ...data,
            providerProfile: data.providerProfile
              ? { id: 'p1', ...data.providerProfile.create, verificationStatus: 'PENDING', verificationNote: null }
              : null,
          };
          store.users.push(user);
          return clone(user);
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const u = store.users.find((x) => x.id === where.id);
          if (data.passwordHash) u.passwordHash = data.passwordHash;
          if (data.tokenVersion) u.tokenVersion += 1;
          return clone(u);
        }),
        count: vi.fn(async () => 0),
      },
      session: {
        create: vi.fn(async ({ data }: any) => {
          store.sessions.push({ previousTokenHash: null, rotatedAt: null, revokedAt: null, ...data });
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          const s = store.sessions.find((x) => x.id === where.id);
          return s ? { ...s } : null;
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const rows = store.sessions.filter((s) =>
            Object.entries(where).every(([key, value]) => s[key] === value),
          );
          rows.forEach((s) => Object.assign(s, data));
          return { count: rows.length };
        }),
        deleteMany: vi.fn(async () => ({ count: 0 })),
      },
      providerProfile: { count: vi.fn(async () => 0) },
      booking: { count: vi.fn(async () => 0) },
      serviceCategory: { findMany: vi.fn(async () => [{ id: 'c1', name: 'Plumbing', slug: 'plumbing' }]) },
    },
  };
});

import { createApp } from '../src/app';

const app = createApp();
const valid = { name: 'Asha Devi', email: 'Asha@Example.com', password: 'Secret123', role: 'CUSTOMER' };

beforeEach(() => {
  store.users.length = 0;
  store.sessions.length = 0;
});

describe('POST /api/auth/register', () => {
  it('creates a customer, sets an httpOnly refresh cookie and never leaks the hash', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user.email).toBe('asha@example.com');
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(res.body.user).not.toHaveProperty('tokenVersion');
    expect(store.users[0].passwordHash).not.toBe(valid.password);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
  });

  it('rejects weak passwords with field-level errors', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...valid, password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('password');
  });

  it('refuses to self-register as ADMIN', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...valid, role: 'ADMIN' });
    expect(res.status).toBe(400);
  });

  it('requires a business name for providers and creates a pending profile', async () => {
    const bad = await request(app).post('/api/auth/register').send({ ...valid, role: 'PROVIDER' });
    expect(bad.status).toBe(400);
    const ok = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, role: 'PROVIDER', businessName: 'Asha Plumbing' });
    expect(ok.status).toBe(201);
    expect(ok.body.user.providerProfile.verificationStatus).toBe('PENDING');
  });

  it('returns 409 for a duplicate email', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.status).toBe(409);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'Secret123' });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const a = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'Wrong1234' });
    const b = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'Wrong1234' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.error.message).toBe(b.body.error.message);
  });

  it('blocks suspended accounts', async () => {
    await request(app).post('/api/auth/register').send(valid);
    store.users[0].status = 'SUSPENDED';
    const res = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'Secret123' });
    expect(res.status).toBe(403);
  });
});

describe('session handling', () => {
  it('returns an unauthenticated session when no refresh cookie is present', async () => {
    const res = await request(app).post('/api/auth/refresh');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: null, accessToken: null });
  });

  it('GET /me requires a token and returns the user with one', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const reg = await request(app).post('/api/auth/register').send(valid);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${reg.body.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Asha Devi');
  });

  it('refresh works with the cookie and fails after logout (token revoked)', async () => {
    const reg = await request(app).post('/api/auth/register').send(valid);
    const cookie = reg.headers['set-cookie'];
    const ok = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(ok.status).toBe(200);
    await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    const after = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(after.status).toBe(401);
  });
});

describe('role-based access control', () => {
  it('blocks customers from admin routes and allows admins', async () => {
    const cust = await request(app).post('/api/auth/register').send(valid);
    const denied = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${cust.body.accessToken}`);
    expect(denied.status).toBe(403);

    store.users[0].role = 'ADMIN';
    const login = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'Secret123' });
    const allowed = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body).toHaveProperty('customers');
  });

  it('serves categories publicly and returns JSON 404s', async () => {
    expect((await request(app).get('/api/categories')).body.categories).toHaveLength(1);
    const nf = await request(app).get('/api/nope');
    expect(nf.status).toBe(404);
    expect(nf.body.error.code).toBe('NOT_FOUND');
  });
});


describe('hardening', () => {
  const register = () => request(app).post('/api/auth/register').send(valid);

  it('locks out a suspended user immediately, even with a still-valid access token', async () => {
    const reg = await register();
    const auth = { Authorization: `Bearer ${reg.body.accessToken}` };
    expect((await request(app).get('/api/auth/me').set(auth)).status).toBe(200);
    store.users[0].status = 'SUSPENDED';
    const res = await request(app).get('/api/auth/me').set(auth);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
  });

  it('rejects tokens for accounts that no longer exist', async () => {
    const reg = await register();
    store.users.length = 0;
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${reg.body.accessToken}`)).status).toBe(401);
  });

  it('refuses cookie-based endpoints called from a foreign origin (CSRF)', async () => {
    const reg = await register();
    const cookie = reg.headers['set-cookie'];
    const evil = await request(app).post('/api/auth/refresh').set('Cookie', cookie).set('Origin', 'https://evil.example');
    expect(evil.status).toBe(403);
    expect(evil.body.error.code).toBe('BAD_ORIGIN');
    expect((await request(app).post('/api/auth/refresh').set('Cookie', cookie).set('Origin', 'http://localhost:5173')).status).toBe(200);
  });

  it('marks authenticated responses as non-cacheable', async () => {
    const reg = await register();
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${reg.body.accessToken}`);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('changes the password: wrong current password fails, success revokes other sessions', async () => {
    const reg = await register();
    const auth = { Authorization: `Bearer ${reg.body.accessToken}` };
    const bad = await request(app).post('/api/auth/change-password').set(auth).send({ currentPassword: 'Wrong1234', newPassword: 'Brand9New' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details[0].field).toBe('currentPassword');

    expect((await request(app).post('/api/auth/change-password').set(auth).send({ currentPassword: 'Secret123', newPassword: 'Secret123' })).status).toBe(400);
    expect((await request(app).post('/api/auth/change-password').set(auth).send({ currentPassword: 'Secret123', newPassword: 'weak' })).status).toBe(400);

    const ok = await request(app).post('/api/auth/change-password').set(auth).send({ currentPassword: 'Secret123', newPassword: 'Brand9New' });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();
    expect(ok.body.user).not.toHaveProperty('passwordHash');

    // the old session's refresh cookie is dead, the new one works
    expect((await request(app).post('/api/auth/refresh').set('Cookie', reg.headers['set-cookie'])).status).toBe(401);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', ok.headers['set-cookie'])).status).toBe(200);
    // and only the new password signs in
    expect((await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'Secret123' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'Brand9New' })).status).toBe(200);
  });

  it('requires sign-in to change a password', async () => {
    expect((await request(app).post('/api/auth/change-password').send({ currentPassword: 'a', newPassword: 'Brand9New' })).status).toBe(401);
  });
});

describe('device sessions', () => {
  const register = () => request(app).post('/api/auth/register').send(valid);
  const login = () => request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'Secret123' });
  const refresh = (cookie: any) => request(app).post('/api/auth/refresh').set('Cookie', cookie);
  const later = () => store.sessions.forEach((s) => s.rotatedAt && (s.rotatedAt = new Date(Date.now() - 60_000)));

  it('rotates the token and stores only its hash', async () => {
    const first = (await register()).headers['set-cookie'];
    const second = (await refresh(first)).headers['set-cookie'];
    expect(second[0]).not.toBe(first[0]);
    expect(store.sessions).toHaveLength(1);
    expect(store.sessions[0].tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('ends the session when an old token is replayed, without touching other devices', async () => {
    const stolen = (await register()).headers['set-cookie'];
    const other = (await login()).headers['set-cookie'];
    const current = (await refresh(stolen)).headers['set-cookie'];
    later();
    expect((await refresh(stolen)).status).toBe(401);
    expect((await refresh(current)).status).toBe(401);
    expect((await refresh(other)).status).toBe(200);
  });

  it('tolerates two tabs refreshing at once, without issuing a second cookie', async () => {
    const first = (await register()).headers['set-cookie'];
    const winner = await refresh(first);
    const loser = await refresh(first);
    expect(loser.status).toBe(200);
    expect(loser.body.accessToken).toBeTruthy();
    expect(loser.headers['set-cookie']).toBeUndefined();
    expect((await refresh(winner.headers['set-cookie'])).status).toBe(200);
  });

  it('signs out only the current device', async () => {
    const phone = (await register()).headers['set-cookie'];
    const laptop = (await login()).headers['set-cookie'];
    await request(app).post('/api/auth/logout').set('Cookie', phone).expect(204);
    expect((await refresh(phone)).status).toBe(401);
    expect((await refresh(laptop)).status).toBe(200);
  });

  it('refuses an expired session', async () => {
    const cookie = (await register()).headers['set-cookie'];
    store.sessions[0].expiresAt = new Date(Date.now() - 1000);
    expect((await refresh(cookie)).status).toBe(401);
  });
});
