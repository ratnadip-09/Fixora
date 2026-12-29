import type { Role } from '@prisma/client';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

/**
 * Who may call every API route. A route that is added, removed or re-guarded without updating
 * this table fails the test.
 */
const db = vi.hoisted(() => ({ notificationWhere: null as unknown }));

vi.mock('../src/config/prisma', () => {
  // Signed-in accounts are active; every other query fails, so handlers can't answer 401/403 by accident.
  const fail = () => Promise.reject(new Error('no database in this test'));
  const model = (name: string) =>
    new Proxy(
      {},
      {
        get: (_t, op) => async (args: any) => {
          if (name === 'user' && op === 'findUnique' && args?.select?.status) return { status: 'ACTIVE' };
          if (name === 'notification' && op === 'updateMany') {
            db.notificationWhere = args.where;
            return { count: 0 };
          }
          return fail();
        },
      },
    );
  return {
    prisma: new Proxy(
      {},
      {
        get: (_t, name: string) => {
          if (name === '$transaction') return (work: unknown) => (Array.isArray(work) ? Promise.all(work) : fail());
          if (name.startsWith('$')) return fail;
          return model(name);
        },
      },
    ),
  };
});

import { createApp } from '../src/app';
import routes from '../src/routes';
import { signAccessToken } from '../src/utils/jwt';

const ROLES: Role[] = ['CUSTOMER', 'PROVIDER', 'ADMIN'];
/** PUBLIC: no sign-in. COOKIE: authorised by the refresh cookie. Otherwise the roles allowed. */
type Access = 'PUBLIC' | 'COOKIE' | Role[];

const any: Access = ROLES;
const customer: Access = ['CUSTOMER'];
const provider: Access = ['PROVIDER'];
const party: Access = ['CUSTOMER', 'PROVIDER'];
const admin: Access = ['ADMIN'];

const ACCESS: Record<string, Access> = {
  'GET /health': 'PUBLIC',
  'GET /health/ready': 'PUBLIC',
  'POST /auth/register': 'PUBLIC',
  'POST /auth/login': 'PUBLIC',
  'POST /auth/forgot-password': 'PUBLIC',
  'POST /auth/reset-password': 'PUBLIC',
  'POST /auth/verify-email': 'PUBLIC',
  'POST /auth/refresh': 'COOKIE',
  'POST /auth/logout': 'COOKIE',
  'POST /auth/change-password': any,
  'POST /auth/resend-verification': any,
  'GET /auth/me': any,
  'PATCH /users/me': any,
  'POST /uploads/signature': any, // folders are restricted by role, checked below
  'GET /notifications': any,
  'POST /notifications/read-all': any,
  'PATCH /notifications/:id/read': any,
  'GET /categories': 'PUBLIC',
  'GET /search': 'PUBLIC',
  'GET /services/:id': 'PUBLIC',
  'GET /providers/:id': 'PUBLIC',
  'GET /services/:id/slots': 'PUBLIC',
  'POST /bookings': customer,
  'GET /bookings': customer,
  'GET /bookings/summary': customer,
  'GET /bookings/:id': customer,
  'PATCH /bookings/:id/status': party,
  'POST /reviews': customer,
  'GET /reviews/mine': customer,
  'GET /favorites': customer,
  'PUT /favorites/:providerId': customer,
  'DELETE /favorites/:providerId': customer,
  'POST /complaints': party,
  'GET /complaints/mine': party,
  'GET /provider/profile': provider,
  'PATCH /provider/profile': provider,
  'GET /provider/availability': provider,
  'PUT /provider/availability': provider,
  'GET /provider/bookings': provider,
  'GET /provider/bookings/summary': provider,
  'GET /provider/bookings/:id': provider,
  'GET /provider/analytics': provider,
  'GET /provider/reviews': provider,
  'POST /provider/reviews/:id/reply': provider,
  'GET /provider/services': provider,
  'POST /provider/services': provider,
  'GET /provider/services/:id': provider,
  'PATCH /provider/services/:id': provider,
  'DELETE /provider/services/:id': provider,
  'GET /admin/stats': admin,
  'GET /admin/categories': admin,
  'POST /admin/categories': admin,
  'PATCH /admin/categories/:id': admin,
  'GET /admin/providers': admin,
  'PATCH /admin/providers/:id/verification': admin,
  'GET /admin/analytics': admin,
  'GET /admin/settings': admin,
  'GET /admin/users': admin,
  'PATCH /admin/users/:id/status': admin,
  'GET /admin/services': admin,
  'PATCH /admin/services/:id': admin,
  'GET /admin/bookings': admin,
  'GET /admin/reviews': admin,
  'PATCH /admin/reviews/:id': admin,
  'GET /admin/complaints': admin,
  'PATCH /admin/complaints/:id': admin,
};

const registered: string[] = (routes as any).stack.flatMap((mounted: any) =>
  mounted.handle.stack.flatMap((layer: any) =>
    Object.keys(layer.route.methods).map((method) => `${method.toUpperCase()} ${layer.route.path}`),
  ),
);

const app = createApp();
const ID = '00000000-0000-4000-8000-000000000001';
const bearer = (role: Role) => ({ Authorization: `Bearer ${signAccessToken({ sub: ID, role })}` });
const call = (route: string, headers: Record<string, string> = {}) => {
  const [method, path] = route.split(' ');
  const url = `/api${path.replace(/:\w+/g, ID)}`;
  return request(app)[method.toLowerCase() as 'get'](url).set(headers);
};

describe('route access', () => {
  it('lists every registered route exactly once', () => {
    expect([...registered].sort()).toEqual(Object.keys(ACCESS).sort());
  });

  it.each(Object.entries(ACCESS))('%s', async (route, access) => {
    if (access === 'COOKIE') {
      const res = await call(route, { Origin: 'https://evil.example' });
      expect(res.status).toBe(403);
      return;
    }
    const anonymous = (await call(route)).status;
    if (access === 'PUBLIC') {
      expect([401, 403]).not.toContain(anonymous);
      return;
    }
    expect(anonymous).toBe(401);
    for (const role of ROLES) {
      const { status } = await call(route, bearer(role));
      if (!access.includes(role)) expect(status, role).toBe(403);
      // A validation error or a failed query is fine here: the guard let the request through.
      else if (route !== 'POST /uploads/signature') expect([401, 403], role).not.toContain(status);
    }
  });

  it.each([
    ['avatars', ['CUSTOMER', 'PROVIDER', 'ADMIN']],
    ['portfolio', ['PROVIDER']],
    ['categories', ['ADMIN']],
  ])('allows uploads to %s only for %s', async (folder, allowed) => {
    for (const role of ROLES) {
      const { status } = await call('POST /uploads/signature', bearer(role)).send({ folder });
      // 503 = permitted, but uploads are not configured in tests.
      expect(status, role).toBe(allowed.includes(role) ? 503 : 403);
    }
  });

  it('only lets people mark their own notifications as read', async () => {
    const res = await call('PATCH /notifications/:id/read', bearer('CUSTOMER'));
    expect(res.status).toBe(404);
    expect(db.notificationWhere).toEqual({ id: ID, userId: ID });
  });
});
