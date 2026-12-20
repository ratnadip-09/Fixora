import bcrypt from 'bcrypt';
import { DateTime } from 'luxon';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';

/**
 * End-to-end journey over HTTP against a REAL PostgreSQL: every step runs real SQL, so this
 * catches what mocked tests cannot (invalid Prisma queries, transaction behaviour, locking, decimals).
 *   TEST_DATABASE_URL=postgresql://… npm run test:integration
 */
const app = createApp();
const tag = `flow${Date.now()}`;
const ZONE = 'Asia/Kolkata';
const pw = 'Secret123';
const email = (n: string) => `${tag}-${n}@test.local`;
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

const ctx: Record<string, any> = {};
const userIds: string[] = [];

async function signUp(name: string, role: 'CUSTOMER' | 'PROVIDER') {
  const res = await request(app).post('/api/auth/register').send({ name, email: email(name), password: pw, role, ...(role === 'PROVIDER' ? { businessName: `${tag} Plumbing` } : {}) });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  userIds.push(res.body.user.id);
  return { token: res.body.accessToken as string, user: res.body.user, cookie: res.headers['set-cookie'] };
}
const slot = (h: number, m = 0) => DateTime.now().setZone(ZONE).plus({ days: 3 }).set({ hour: h, minute: m, second: 0, millisecond: 0 });
const bookBody = (start: DateTime) => ({ serviceId: ctx.serviceId, startsAt: start.toUTC().toISO(), address: { line1: '12 Palace Road', city: 'Imphal', postalCode: '795001' }, notes: 'Kitchen tap' });

describe.skipIf(!process.env.TEST_DATABASE_URL)('API journey (PostgreSQL)', () => {
  beforeAll(async () => {
    const admin = await prisma.user.create({ data: { email: email('admin'), name: 'Admin', role: 'ADMIN', passwordHash: await bcrypt.hash(pw, 4) } });
    userIds.push(admin.id);
    const login = await request(app).post('/api/auth/login').send({ email: email('admin'), password: pw });
    expect(login.status).toBe(200);
    ctx.admin = login.body.accessToken;
  });

  afterAll(async () => {
    await prisma.complaint.deleteMany({ where: { authorId: { in: userIds } } });
    await prisma.review.deleteMany({ where: { customerId: { in: userIds } } });
    await prisma.booking.deleteMany({ where: { customerId: { in: userIds } } });
    await prisma.favorite.deleteMany({ where: { customerId: { in: userIds } } });
    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.address.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.service.deleteMany({ where: { provider: { userId: { in: userIds } } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    if (ctx.categoryId) await prisma.serviceCategory.deleteMany({ where: { id: ctx.categoryId } });
    await prisma.$disconnect();
  });

  it('registers people, an admin creates a category and verifies the provider', async () => {
    Object.assign(ctx, { c1: await signUp('cust1', 'CUSTOMER'), c2: await signUp('cust2', 'CUSTOMER'), p: await signUp('prov', 'PROVIDER') });
    expect(ctx.p.user.providerProfile.verificationStatus).toBe('PENDING');

    const cat = await request(app).post('/api/admin/categories').set(auth(ctx.admin)).send({ name: `Flow ${tag}`, description: 'Journey test category' });
    expect(cat.status, JSON.stringify(cat.body)).toBe(201);
    ctx.categoryId = cat.body.category.id;
    ctx.categorySlug = cat.body.category.slug;

    const pending = await request(app).get('/api/admin/providers?status=PENDING').set(auth(ctx.admin));
    expect(pending.status).toBe(200);
    ctx.providerId = ctx.p.user.providerProfile.id;
    expect(pending.body.providers.some((p: any) => p.id === ctx.providerId)).toBe(true);

    const ver = await request(app).patch(`/api/admin/providers/${ctx.providerId}/verification`).set(auth(ctx.admin)).send({ status: 'VERIFIED', note: 'Welcome' });
    expect(ver.status, JSON.stringify(ver.body)).toBe(200);
    const notes = await request(app).get('/api/notifications').set(auth(ctx.p.token));
    expect(notes.body.unread).toBeGreaterThanOrEqual(1);
    expect(notes.body.items[0].type).toBe('PROVIDER_VERIFICATION');
  });

  it('provider sets up profile, weekly availability and a service', async () => {
    const prof = await request(app).patch('/api/provider/profile').set(auth(ctx.p.token)).send({ city: 'Imphal', latitude: 24.817, longitude: 93.9368, serviceRadiusKm: 20, bio: 'Fixing taps since 2015', experienceYears: 8 });
    expect(prof.status, JSON.stringify(prof.body)).toBe(200);
    const windows = Array.from({ length: 7 }, (_, d) => ({ dayOfWeek: d, startTime: '09:00', endTime: '17:00' }));
    const av = await request(app).put('/api/provider/availability').set(auth(ctx.p.token)).send({ windows });
    expect(av.status, JSON.stringify(av.body)).toBe(200);
    expect(av.body.windows).toHaveLength(7);

    const svc = await request(app).post('/api/provider/services').set(auth(ctx.p.token)).send({ categoryId: ctx.categoryId, title: `${tag} tap repair`, description: 'Fix leaking taps and pipes', basePrice: 499.5, priceUnit: 'FIXED', durationMinutes: 60 });
    expect(svc.status, JSON.stringify(svc.body)).toBe(201);
    ctx.serviceId = svc.body.service.id;
    expect(svc.body.service.basePrice).toBe(499.5);
    expect((await request(app).get('/api/provider/services').set(auth(ctx.p.token))).body.services).toHaveLength(1);
  });

  it('public discovery: search, filters, location, sorting, detail pages, slots', async () => {
    const byName = await request(app).get(`/api/search?q=${tag}`);
    expect(byName.status, JSON.stringify(byName.body)).toBe(200);
    expect(byName.body.total).toBe(1);
    expect(byName.body.items[0].basePrice).toBe(499.5);
    expect(byName.body.items[0].provider).not.toHaveProperty('latitude');

    expect((await request(app).get(`/api/search?category=${ctx.categorySlug}&minPrice=400&maxPrice=600&minRating=0`)).body.total).toBe(1);
    expect((await request(app).get(`/api/search?category=${ctx.categorySlug}&maxPrice=100`)).body.total).toBe(0);
    expect((await request(app).get(`/api/search?q=${tag.toUpperCase()}`)).body.total).toBe(1); // case-insensitive
    expect((await request(app).get(`/api/search?city=imphal&q=${tag}`)).body.total).toBe(1);
    for (const sort of ['rating', 'price_asc', 'price_desc']) expect((await request(app).get(`/api/search?q=${tag}&sort=${sort}`)).status).toBe(200);

    const near = await request(app).get(`/api/search?q=${tag}&lat=24.82&lng=93.94&radiusKm=10&sort=distance`);
    expect(near.body.total).toBe(1);
    expect(near.body.items[0].distanceKm).toBeLessThan(2);
    expect((await request(app).get(`/api/search?q=${tag}&lat=28.6&lng=77.2&radiusKm=10`)).body.total).toBe(0);

    expect((await request(app).get(`/api/services/${ctx.serviceId}`)).body.service.title).toContain('tap repair');
    const prov = await request(app).get(`/api/providers/${ctx.providerId}`);
    expect(prov.status).toBe(200);
    expect(prov.body.provider.services).toHaveLength(1);
    expect(prov.body.provider).not.toHaveProperty('latitude');

    const slots = await request(app).get(`/api/services/${ctx.serviceId}/slots?date=${slot(10).toISODate()}`);
    expect(slots.status).toBe(200);
    expect(slots.body.slots).toContain(slot(10).toUTC().toISO());
  });

  it('booking: validation, success, double-booking is refused, privacy for the provider', async () => {
    expect((await request(app).post('/api/bookings').set(auth(ctx.c1.token)).send({ ...bookBody(slot(10)), address: { line1: 'x', city: '' } })).status).toBe(400);
    expect((await request(app).post('/api/bookings').set(auth(ctx.c1.token)).send(bookBody(slot(10, 15)))).status).toBe(409); // off-grid

    const ok = await request(app).post('/api/bookings').set(auth(ctx.c1.token)).send(bookBody(slot(10)));
    expect(ok.status, JSON.stringify(ok.body)).toBe(201);
    ctx.bookingId = ok.body.booking.id;
    expect(ok.body.booking).toMatchObject({ status: 'PENDING', estimatedPrice: 499.5 });

    const dup = await request(app).post('/api/bookings').set(auth(ctx.c2.token)).send(bookBody(slot(10)));
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('SLOT_UNAVAILABLE');
    expect((await request(app).post('/api/bookings').set(auth(ctx.c2.token)).send(bookBody(slot(10, 30)))).status).toBe(409); // overlaps
    expect((await request(app).post('/api/bookings').set(auth(ctx.c2.token)).send(bookBody(slot(11)))).status).toBe(201);  // back-to-back OK

    const list = await request(app).get('/api/provider/bookings?scope=upcoming&status=PENDING').set(auth(ctx.p.token));
    expect(list.status, JSON.stringify(list.body)).toBe(200);
    expect(list.body.bookings.length).toBe(2);
    const mine = list.body.bookings.find((b: any) => b.id === ctx.bookingId);
    expect(mine.serviceAddress).toBeNull();
    expect(mine.serviceCity).toBe('Imphal');

    expect((await request(app).get(`/api/bookings/${ctx.bookingId}`).set(auth(ctx.c2.token))).status).toBe(404); // not theirs
    const mineList = await request(app).get('/api/bookings?scope=upcoming').set(auth(ctx.c1.token));
    expect(mineList.body.bookings).toHaveLength(1);
    expect(mineList.body).toMatchObject({ total: 1, page: 1, pageSize: 50, pages: 1 });
    const sum = await request(app).get('/api/bookings/summary').set(auth(ctx.c1.token));
    expect(sum.body).toMatchObject({ total: 1, pending: 1 });
  });

  it('lifecycle: accept → start → complete, with notifications and earnings', async () => {
    const acc = await request(app).patch(`/api/bookings/${ctx.bookingId}/status`).set(auth(ctx.p.token)).send({ action: 'accept' });
    expect(acc.status, JSON.stringify(acc.body)).toBe(200);
    const revealed = await request(app).get(`/api/provider/bookings/${ctx.bookingId}`).set(auth(ctx.p.token));
    expect(revealed.body.booking.serviceAddress).toContain('12 Palace Road');

    expect((await request(app).patch(`/api/bookings/${ctx.bookingId}/status`).set(auth(ctx.p.token)).send({ action: 'start' })).status).toBe(409); // too early
    const now = Date.now();
    await prisma.booking.update({ where: { id: ctx.bookingId }, data: { startsAt: new Date(now + 10 * 60_000), endsAt: new Date(now + 70 * 60_000) } });
    expect((await request(app).patch(`/api/bookings/${ctx.bookingId}/status`).set(auth(ctx.p.token)).send({ action: 'start' })).status).toBe(200);
    const done = await request(app).patch(`/api/bookings/${ctx.bookingId}/status`).set(auth(ctx.p.token)).send({ action: 'complete', finalPrice: 650.25 });
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    expect(done.body.booking).toMatchObject({ status: 'COMPLETED', finalPrice: 650.25 });

    const cn = await request(app).get('/api/notifications').set(auth(ctx.c1.token));
    expect(cn.body.items.map((n: any) => n.type)).toEqual(expect.arrayContaining(['BOOKING_ACCEPTED', 'BOOKING_COMPLETED']));
    const ps = await request(app).get('/api/provider/bookings/summary').set(auth(ctx.p.token));
    expect(ps.body).toMatchObject({ completed: 1, pending: 1, earnings: 650.25 });
  });

  it('reviews, replies, rating aggregate, favorites, complaints, notifications', async () => {
    expect((await request(app).post('/api/reviews').set(auth(ctx.c2.token)).send({ bookingId: ctx.bookingId, rating: 5 })).status).toBe(404); // someone else's booking
    const rev = await request(app).post('/api/reviews').set(auth(ctx.c1.token)).send({ bookingId: ctx.bookingId, rating: 5, comment: 'Quick and tidy' });
    expect(rev.status, JSON.stringify(rev.body)).toBe(201);
    ctx.reviewId = rev.body.review.id;
    expect((await request(app).post('/api/reviews').set(auth(ctx.c1.token)).send({ bookingId: ctx.bookingId, rating: 4 })).status).toBe(409);

    expect((await request(app).post(`/api/provider/reviews/${ctx.reviewId}/reply`).set(auth(ctx.p.token)).send({ reply: 'Thanks!' })).status).toBe(204);
    const pub = await request(app).get(`/api/providers/${ctx.providerId}`);
    expect(pub.body.provider).toMatchObject({ ratingAvg: 5, ratingCount: 1 });
    expect(pub.body.provider.reviews[0]).toMatchObject({ rating: 5, providerReply: 'Thanks!' });
    expect((await request(app).get(`/api/search?q=${tag}&minRating=4.5`)).body.total).toBe(1);
    expect((await request(app).get('/api/reviews/mine').set(auth(ctx.c1.token))).body.reviews).toHaveLength(1);
    expect((await request(app).get('/api/provider/reviews').set(auth(ctx.p.token))).body.reviews).toHaveLength(1);

    expect((await request(app).put(`/api/favorites/${ctx.providerId}`).set(auth(ctx.c1.token))).status).toBe(204);
    expect((await request(app).put(`/api/favorites/${ctx.providerId}`).set(auth(ctx.c1.token))).status).toBe(204); // idempotent
    expect((await request(app).get('/api/favorites').set(auth(ctx.c1.token))).body.providers).toHaveLength(1);
    expect((await request(app).delete(`/api/favorites/${ctx.providerId}`).set(auth(ctx.c1.token))).status).toBe(204);
    expect((await request(app).get('/api/favorites').set(auth(ctx.c1.token))).body.providers).toHaveLength(0);

    const cmp = await request(app).post('/api/complaints').set(auth(ctx.c1.token)).send({ bookingId: ctx.bookingId, subject: 'Late arrival', description: 'The provider arrived twenty minutes late.' });
    expect(cmp.status, JSON.stringify(cmp.body)).toBe(201);
    ctx.complaintId = cmp.body.complaint.id;
    expect((await request(app).get('/api/complaints/mine').set(auth(ctx.c1.token))).body.complaints).toHaveLength(1);

    const unread = (await request(app).get('/api/notifications').set(auth(ctx.c1.token))).body;
    expect(unread.unread).toBeGreaterThan(0);
    expect((await request(app).patch(`/api/notifications/${unread.items[0].id}/read`).set(auth(ctx.c1.token))).status).toBe(204);
    expect((await request(app).post('/api/notifications/read-all').set(auth(ctx.c1.token))).status).toBe(204);
    expect((await request(app).get('/api/notifications').set(auth(ctx.c1.token))).body.unread).toBe(0);
  });

  it('admin: stats, analytics, users, services, bookings, complaints, reviews, suspension', async () => {
    const a = auth(ctx.admin);
    const stats = await request(app).get('/api/admin/stats').set(a);
    expect(stats.status, JSON.stringify(stats.body)).toBe(200);
    expect(stats.body.bookings).toBeGreaterThanOrEqual(2);

    const an = await request(app).get('/api/admin/analytics').set(a);
    expect(an.status, JSON.stringify(an.body)).toBe(200);
    expect(an.body.registrations).toHaveLength(12);
    expect(an.body.statusDistribution.length).toBeGreaterThan(0);
    expect(an.body.activity.length).toBeGreaterThan(0);

    const users = await request(app).get(`/api/admin/users?q=${tag}&role=CUSTOMER`).set(a);
    expect(users.status, JSON.stringify(users.body)).toBe(200);
    expect(users.body.total).toBe(2);
    expect((await request(app).get(`/api/admin/services?q=${tag}`).set(a)).body.total).toBe(1);
    expect((await request(app).get('/api/admin/bookings?status=COMPLETED').set(a)).status).toBe(200);
    expect((await request(app).get('/api/admin/settings').set(a)).body.cancelCutoffHours).toBe(2);

    const cl = await request(app).get('/api/admin/complaints?status=OPEN').set(a);
    expect(cl.body.items.some((c: any) => c.id === ctx.complaintId)).toBe(true);
    expect((await request(app).patch(`/api/admin/complaints/${ctx.complaintId}`).set(a).send({ status: 'RESOLVED', adminResponse: 'Spoke to the provider.' })).status).toBe(200);
    const note = await request(app).get('/api/notifications').set(auth(ctx.c1.token));
    expect(note.body.items[0].message).toContain('Spoke to the provider');

    // moderation recalculates the aggregate
    expect((await request(app).patch(`/api/admin/reviews/${ctx.reviewId}`).set(a).send({ isHidden: true })).status).toBe(200);
    expect((await request(app).get(`/api/providers/${ctx.providerId}`)).body.provider).toMatchObject({ ratingAvg: 0, ratingCount: 0 });
    expect((await request(app).patch(`/api/admin/reviews/${ctx.reviewId}`).set(a).send({ isHidden: false })).status).toBe(200);

    // suspension applies immediately
    expect((await request(app).patch(`/api/admin/users/${ctx.c2.user.id}/status`).set(a).send({ status: 'SUSPENDED' })).status).toBe(200);
    const blocked = await request(app).get('/api/auth/me').set(auth(ctx.c2.token));
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('ACCOUNT_SUSPENDED');
    expect((await request(app).post('/api/auth/login').send({ email: email('cust2'), password: pw })).status).toBe(403);
    expect((await request(app).patch(`/api/admin/users/${ctx.c2.user.id}/status`).set(a).send({ status: 'ACTIVE' })).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(auth(ctx.c2.token))).status).toBe(200);
  });

  it('provider analytics and customer cancellation rules', async () => {
    const an = await request(app).get('/api/provider/analytics').set(auth(ctx.p.token));
    expect(an.status, JSON.stringify(an.body)).toBe(200);
    expect(an.body.months).toHaveLength(12);
    expect(an.body.last12Earnings).toBeGreaterThanOrEqual(0);

    const cancel = await request(app).patch(`/api/bookings/${(await prisma.booking.findFirst({ where: { customerId: ctx.c2.user.id } }))!.id}/status`).set(auth(ctx.c2.token)).send({ action: 'cancel', reason: 'Plans changed' });
    expect(cancel.status, JSON.stringify(cancel.body)).toBe(200);
    expect(cancel.body.booking.status).toBe('CANCELLED');
    expect((await request(app).post('/api/bookings').set(auth(ctx.c1.token)).send(bookBody(slot(11)))).status).toBe(201); // freed slot is bookable again
    // the same address was used for both of cust1's bookings → one saved address, not two
    expect(await prisma.address.count({ where: { userId: ctx.c1.user.id } })).toBe(1);
  });

  it('pagination over real SQL: stable ordering, no overlap or gaps between pages, totals', async () => {
    const all = (await request(app).get('/api/notifications?pageSize=100').set(auth(ctx.c1.token))).body;
    expect(all.total).toBeGreaterThanOrEqual(3);
    const seen: string[] = [];
    for (let page = 1; page <= all.total; page++) {
      const r = await request(app).get(`/api/notifications?page=${page}&pageSize=1`).set(auth(ctx.c1.token));
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      expect(r.body).toMatchObject({ page, pageSize: 1, total: all.total, pages: all.total });
      seen.push(...r.body.items.map((n: any) => n.id));
    }
    expect(seen).toEqual(all.items.map((n: any) => n.id)); // pages stitch back into the full ordered list
    expect(new Set(seen).size).toBe(all.total);

    const beyond = await request(app).get(`/api/notifications?page=${all.total + 5}&pageSize=1`).set(auth(ctx.c1.token));
    expect(beyond.body.items).toEqual([]);

    const bk = await request(app).get('/api/bookings?scope=all&pageSize=1&page=2').set(auth(ctx.c1.token));
    expect(bk.status, JSON.stringify(bk.body)).toBe(200);
    expect(bk.body.bookings).toHaveLength(1);
    expect(bk.body.total).toBeGreaterThanOrEqual(2);
    expect((await request(app).get('/api/provider/services?page=1&pageSize=1').set(auth(ctx.p.token))).body).toMatchObject({ total: 1, pages: 1 });
    expect((await request(app).get('/api/reviews/mine?pageSize=1').set(auth(ctx.c1.token))).body.reviews).toHaveLength(1);
    expect((await request(app).get('/api/provider/reviews?pageSize=1').set(auth(ctx.p.token))).body.reviews).toHaveLength(1);
    expect((await request(app).get('/api/complaints/mine').set(auth(ctx.c1.token))).body).toMatchObject({ total: 1 });
  });

  it('every response carries a request id', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.headers['x-request-id']).toBeTruthy();
    const nf = await request(app).get('/api/nope');
    expect(nf.body.error.requestId).toBe(nf.headers['x-request-id']);
  });

  it('session endpoints against the real DB: refresh, logout revokes, password change', async () => {
    const fresh = await signUp('sess', 'CUSTOMER');
    expect((await request(app).post('/api/auth/refresh').set('Cookie', fresh.cookie)).status).toBe(200);
    const ch = await request(app).post('/api/auth/change-password').set(auth(fresh.token)).send({ currentPassword: pw, newPassword: 'Brand9New' });
    expect(ch.status, JSON.stringify(ch.body)).toBe(200);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', fresh.cookie)).status).toBe(401); // old session revoked
    expect((await request(app).post('/api/auth/login').send({ email: email('sess'), password: 'Brand9New' })).status).toBe(200);
    await request(app).post('/api/auth/logout').set('Cookie', ch.headers['set-cookie']).expect(204);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', ch.headers['set-cookie'])).status).toBe(401);
  });
});
