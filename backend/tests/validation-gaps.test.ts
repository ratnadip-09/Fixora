import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/prisma', () => ({ prisma: {} }));

import { createApp } from '../src/app';
import { passwordSchema } from '../src/validators/auth.validators';
import { categorySchema, serviceUpdateSchema } from '../src/validators/marketplace.validators';

const app = createApp();

describe('input validation', () => {
  it('rejects NUL characters in bodies and query strings', async () => {
    const body = await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'a\u0000b' });
    const query = await request(app).get('/api/search?q=pipe%00');
    expect(body.status).toBe(400);
    expect(query.status).toBe(400);
  });

  it('answers 400, not 500, to requests Express cannot read', async () => {
    const encoding = await request(app).get('/api/services/%E0%A4%A');
    const charset = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json; charset=klingon')
      .send('{}');
    expect(encoding.status).toBe(400);
    expect(charset.status).toBe(415);
  });

  it('limits new passwords to the 72 bytes bcrypt reads', () => {
    expect(passwordSchema.safeParse(`Aa1${'x'.repeat(69)}`).success).toBe(true);
    expect(passwordSchema.safeParse(`Aa1${'é'.repeat(40)}`).success).toBe(false); // 43 characters, 83 bytes
  });

  it('refuses a category name that would give an empty web address', () => {
    const category = { description: 'A useful description' };
    expect(categorySchema.safeParse({ ...category, name: '!!!' }).success).toBe(false);
    expect(categorySchema.safeParse({ ...category, name: 'AC Repair' }).success).toBe(true);
  });

  it('refuses a price that would be stored as zero', () => {
    expect(serviceUpdateSchema.safeParse({ basePrice: 0.001 }).success).toBe(false);
    expect(serviceUpdateSchema.safeParse({ basePrice: 0.01 }).success).toBe(true);
  });
});
