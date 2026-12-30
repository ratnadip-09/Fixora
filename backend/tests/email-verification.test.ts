import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ users: [] as any[], mails: [] as any[] }));

vi.mock('../src/config/prisma', () => {
  const find = (where: any) => store.users.find((u) => (where.email ? u.email === where.email : u.id === where.id));
  return {
    prisma: {
      session: { create: vi.fn(async () => ({})), deleteMany: vi.fn(async () => ({ count: 0 })) },
      user: {
        findUnique: vi.fn(async ({ where }: any) => (find(where) ? { ...find(where) } : null)),
        create: vi.fn(async ({ data }: any) => {
          const user = {
            id: 'u1',
            status: 'ACTIVE',
            tokenVersion: 0,
            emailVerifiedAt: null,
            providerProfile: null,
            ...data,
          };
          store.users.push(user);
          return { ...user };
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const user = find({ id: where.id });
          if (!user || user.email !== where.email || user.emailVerifiedAt) return { count: 0 };
          Object.assign(user, data);
          return { count: 1 };
        }),
      },
    },
  };
});
vi.mock('../src/utils/mailer', () => ({
  canSendMail: () => true,
  sendMail: vi.fn(async (mail: any) => {
    store.mails.push(mail);
  }),
}));

import { createApp } from '../src/app';

const app = createApp();
const register = () =>
  request(app)
    .post('/api/auth/register')
    .send({ name: 'Asha Devi', email: 'asha@example.com', password: 'Secret123', role: 'CUSTOMER' });
const verify = (token: string) => request(app).post('/api/auth/verify-email').send({ token });
const tokenFrom = () => /#token=(\S+)/.exec(store.mails[0].text)![1];

beforeEach(() => {
  store.users.length = 0;
  store.mails.length = 0;
});

describe('email verification', () => {
  it('mails a link on sign-up and marks the account verified', async () => {
    const res = await register();
    expect(res.body.user.emailVerificationPending).toBe(true);
    expect(store.mails[0].to).toBe('asha@example.com');

    expect((await verify(tokenFrom())).status).toBe(204);
    expect(store.users[0].emailVerifiedAt).toBeInstanceOf(Date);
    expect((await verify(tokenFrom())).status).toBe(204); // opening it again is harmless
  });

  it('rejects forged links and links for a different address', async () => {
    await register();
    expect((await verify(jwt.sign({ sub: 'u1', email: 'asha@example.com' }, 'some_other_secret'))).status).toBe(400);
    store.users[0].email = 'changed@example.com';
    expect((await verify(tokenFrom())).status).toBe(400);
    expect(store.users[0].emailVerifiedAt).toBeNull();
  });

  it('resends only to a signed-in, unverified user', async () => {
    const auth = { Authorization: `Bearer ${(await register()).body.accessToken}` };
    expect((await request(app).post('/api/auth/resend-verification')).status).toBe(401);
    await request(app).post('/api/auth/resend-verification').set(auth).expect(200);
    expect(store.mails).toHaveLength(2);
    store.users[0].emailVerifiedAt = new Date();
    await request(app).post('/api/auth/resend-verification').set(auth).expect(200);
    expect(store.mails).toHaveLength(2);
  });
});
