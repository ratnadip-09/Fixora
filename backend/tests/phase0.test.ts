import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  user: { update: vi.fn(), findUnique: vi.fn() },
  notification: { findMany: vi.fn(async () => []), count: vi.fn(async () => 0) },
  $transaction: vi.fn(async (arg: any) => (typeof arg === 'function' ? arg(db) : Promise.all(arg))),
}));
vi.mock('../src/config/prisma', () => ({ prisma: db }));
vi.mock('../src/services/account-status.service', () => ({ getAccountStatus: vi.fn(async () => 'ACTIVE'), invalidateAccountStatus: vi.fn() }));

import { createApp } from '../src/app';
import { isOwnCloudinaryImage } from '../src/utils/cloudinary';
import { signAccessToken } from '../src/utils/jwt';

const app = createApp();
const tok = `Bearer ${signAccessToken({ sub: 'u1', role: 'CUSTOMER' })}`;
afterEach(() => vi.unstubAllEnvs());

describe('Cloudinary image URL allow-list', () => {
  const ok = 'https://res.cloudinary.com/demo/image/upload/v1699/fixora/avatars/abc.jpg';
  it('accepts only images from our own cloud and folder', () => {
    expect(isOwnCloudinaryImage(ok, 'demo')).toBe(true);
    for (const bad of [
      'https://evil.example/a.jpg',
      'http://res.cloudinary.com/demo/image/upload/v1/fixora/a.jpg', // not https
      'https://res.cloudinary.com/other/image/upload/v1/fixora/a.jpg', // someone else's cloud
      'https://res.cloudinary.com.evil.example/demo/image/upload/v1/fixora/a.jpg', // look-alike host
      'https://user:pw@res.cloudinary.com/demo/image/upload/v1/fixora/a.jpg', // credentials in URL
      'https://res.cloudinary.com/demo/video/upload/v1/fixora/a.mp4', // not an image
      'https://res.cloudinary.com/demo/image/upload/v1/elsewhere/a.jpg', // outside our folder
      'not a url', 'javascript:alert(1)',
    ]) expect(isOwnCloudinaryImage(bad, 'demo'), bad).toBe(false);
  });
  it('accepts nothing when uploads are not configured', () => expect(isOwnCloudinaryImage(ok, undefined)).toBe(false));

  it('validators reject foreign URLs and accept ours (when configured)', async () => {
    vi.resetModules();
    vi.stubEnv('CLOUDINARY_CLOUD_NAME', 'demo');
    const { updateProfileSchema, providerProfileSchema, categorySchema } = await import('../src/validators/marketplace.validators');
    expect(updateProfileSchema.safeParse({ avatarUrl: ok }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ avatarUrl: '' }).success).toBe(true); // clearing is allowed
    expect(updateProfileSchema.safeParse({ avatarUrl: 'https://evil.example/a.jpg' }).success).toBe(false);
    expect(providerProfileSchema.safeParse({ portfolioImages: [ok, 'https://evil.example/x.png'] }).success).toBe(false);
    expect(categorySchema.safeParse({ name: 'Garden', description: 'Lawn care', imageUrl: 'https://evil.example/x.png' }).success).toBe(false);
  });

  it('the API refuses a foreign avatar URL', async () => {
    const res = await request(app).patch('/api/users/me').set('Authorization', tok).send({ avatarUrl: 'https://evil.example/pixel.png' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('avatarUrl');
    expect(db.user.update).not.toHaveBeenCalled();
  });
});

describe('upload signature', () => {
  it('signs allowed formats, folder and timestamp (alphabetical) and returns the same values to the client', async () => {
    vi.resetModules();
    for (const [k, v] of [['CLOUDINARY_CLOUD_NAME', 'demo'], ['CLOUDINARY_API_KEY', 'key123'], ['CLOUDINARY_API_SECRET', 'shh'], ['CLOUDINARY_UPLOAD_PRESET', '']]) vi.stubEnv(k, v);
    const { createHash } = await import('node:crypto');
    const { createUploadSignature } = await import('../src/services/upload.service');
    const r = createUploadSignature('avatars');
    const expected = createHash('sha1').update(`allowed_formats=jpg,jpeg,png,webp&folder=fixora/avatars&timestamp=${r.timestamp}shh`).digest('hex');
    expect(r.signature).toBe(expected);
    expect(r).toMatchObject({ cloudName: 'demo', apiKey: 'key123', folder: 'fixora/avatars', allowedFormats: 'jpg,jpeg,png,webp' });
    expect(JSON.stringify(r)).not.toContain('shh'); // the secret never leaves the server
  });

  it('includes a configured upload preset in the signature', async () => {
    vi.resetModules();
    for (const [k, v] of [['CLOUDINARY_CLOUD_NAME', 'demo'], ['CLOUDINARY_API_KEY', 'k'], ['CLOUDINARY_API_SECRET', 'shh'], ['CLOUDINARY_UPLOAD_PRESET', 'fixora_signed']]) vi.stubEnv(k, v);
    const { createHash } = await import('node:crypto');
    const { createUploadSignature } = await import('../src/services/upload.service');
    const r = createUploadSignature('portfolio');
    const expected = createHash('sha1').update(`allowed_formats=jpg,jpeg,png,webp&folder=fixora/portfolio&timestamp=${r.timestamp}&upload_preset=fixora_signedshh`).digest('hex');
    expect(r.signature).toBe(expected);
    expect(r.uploadPreset).toBe('fixora_signed');
  });
});

describe('request ids and error format', () => {
  it('generates a request id, echoes a safe caller id, and replaces an unsafe one', async () => {
    const a = await request(app).get('/api/health');
    expect(a.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    const b = await request(app).get('/api/health').set('X-Request-Id', 'client-trace-12345');
    expect(b.headers['x-request-id']).toBe('client-trace-12345');
    const c = await request(app).get('/api/health').set('X-Request-Id', 'bad id "with" {injection}');
    expect(c.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('puts the same request id in every error body', async () => {
    const nf = await request(app).get('/api/nope').set('X-Request-Id', 'trace-abcdef123');
    expect(nf.status).toBe(404);
    expect(nf.body.error.requestId).toBe('trace-abcdef123');
    const bad = await request(app).get('/api/notifications?page=0').set('Authorization', tok);
    expect(bad.status).toBe(400);
    expect(bad.body.error.requestId).toBe(bad.headers['x-request-id']);
    const malformed = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('BAD_REQUEST');
  });
});

describe('pagination', () => {
  it('rejects out-of-range paging parameters', async () => {
    for (const q of ['page=0', 'pageSize=0', 'pageSize=101', 'page=abc']) expect((await request(app).get(`/api/notifications?${q}`).set('Authorization', tok)).status, q).toBe(400);
  });
  it('returns the original keys plus paging metadata', async () => {
    db.notification.count.mockResolvedValueOnce(0).mockResolvedValueOnce(45);
    const res = await request(app).get('/api/notifications?page=2&pageSize=20').set('Authorization', tok);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], unread: 0, total: 45, page: 2, pageSize: 20, pages: 3 });
    expect((db.notification.findMany.mock.calls.at(-1) as unknown as [{ skip: number; take: number }])[0]).toMatchObject({ skip: 20, take: 20 });
  });
});
