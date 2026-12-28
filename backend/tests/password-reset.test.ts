import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ users: [] as any[], mails: [] as any[] }));

vi.mock('../src/config/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where }: any) => {
        const user = store.users.find((u) => (where.email ? u.email === where.email : u.id === where.id));
        return user ? { ...user } : null;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const user = store.users.find((u) => u.id === where.id && u.passwordHash === where.passwordHash);
        if (!user) return { count: 0 };
        user.passwordHash = data.passwordHash;
        user.tokenVersion += 1;
        return { count: 1 };
      }),
    },
  },
}));
vi.mock('../src/utils/mailer', () => ({
  canSendMail: () => true,
  sendMail: vi.fn(async (mail: any) => {
    store.mails.push(mail);
  }),
}));

import { createApp } from '../src/app';

const app = createApp();
const forgot = (email: string) => request(app).post('/api/auth/forgot-password').send({ email });
const reset = (token: string, newPassword = 'NewSecret123') =>
  request(app).post('/api/auth/reset-password').send({ token, newPassword });
const tokenFrom = () => /#token=(\S+)/.exec(store.mails[0].text)![1];

beforeEach(async () => {
  store.mails.length = 0;
  store.users.length = 0;
  store.users.push({
    id: 'u1',
    email: 'asha@example.com',
    status: 'ACTIVE',
    tokenVersion: 0,
    passwordHash: await bcrypt.hash('OldSecret123', 4),
  });
});

describe('password reset', () => {
  it('answers the same for known and unknown emails, and only mails the known one', async () => {
    const known = await forgot(' Asha@Example.com ');
    const unknown = await forgot('nobody@example.com');
    expect(known.status).toBe(200);
    expect(unknown.body).toEqual(known.body);
    expect(store.mails).toHaveLength(1);
    expect(store.mails[0].to).toBe('asha@example.com');
  });

  it('sets the new password once and revokes existing sessions', async () => {
    await forgot('asha@example.com');
    const token = tokenFrom();
    expect((await reset(token)).status).toBe(204);
    expect(await bcrypt.compare('NewSecret123', store.users[0].passwordHash)).toBe(true);
    expect(store.users[0].tokenVersion).toBe(1);
    expect((await reset(token, 'Another123')).status).toBe(400);
  });

  it('rejects forged and expired links', async () => {
    const forged = jwt.sign({ sub: 'u1' }, 'some_other_secret');
    expect((await reset(forged)).status).toBe(400);
    expect((await reset('not-a-token')).status).toBe(400);

    await forgot('asha@example.com');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 31 * 60 * 1000);
    expect((await reset(tokenFrom())).status).toBe(400);
    vi.useRealTimers();
  });

  it('applies the password rules', async () => {
    await forgot('asha@example.com');
    expect((await reset(tokenFrom(), 'weak')).status).toBe(400);
    expect(store.users[0].tokenVersion).toBe(0);
  });

  it('sends nothing to a suspended account', async () => {
    store.users[0].status = 'SUSPENDED';
    expect((await forgot('asha@example.com')).status).toBe(200);
    expect(store.mails).toHaveLength(0);
  });
});
