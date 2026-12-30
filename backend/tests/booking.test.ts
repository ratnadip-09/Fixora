import { DateTime } from 'luxon';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ── In-memory fake of the parts of Prisma the booking flow touches ──────────────
// $transaction runs callbacks one at a time, which is what `SELECT … FOR UPDATE` on the
// provider row guarantees in PostgreSQL. This verifies the application logic; the SQL
// exclusion constraint is separate defence in depth (prisma/sql/booking_constraints.sql).
const st = vi.hoisted(() => ({
  bookings: [] as any[], history: [] as any[], addresses: [] as any[], notifications: [] as any[], windows: [] as any[], lock: Promise.resolve() as Promise<unknown>, seq: 0,
}));
const ZONE = 'Asia/Kolkata';
const PROVIDER = { id: 'prov-1', userId: 'prov-user', timeZone: ZONE, businessName: 'Asha Plumbing' };
const SERVICE = { id: '22222222-2222-4222-8222-222222222222', title: 'Leak repair', basePrice: 499, priceUnit: 'FIXED', durationMinutes: 60, provider: PROVIDER, category: { name: 'Plumbing' } };
const CUSTOMERS: Record<string, any> = { 'cust-1': { id: 'cust-1', name: 'Ravi', phone: '+911111111111' }, 'cust-2': { id: 'cust-2', name: 'Meena', phone: '+912222222222' } };

vi.mock('../src/config/prisma', () => {
  const ACTIVE = ['PENDING', 'ACCEPTED', 'IN_PROGRESS'];
  const hydrate = (b: any) => b && ({ ...b, service: SERVICE, provider: { ...PROVIDER, user: { phone: '+913333333333', avatarUrl: null } }, customer: CUSTOMERS[b.customerId], review: null });
  const matches = (b: any, w: any = {}) =>
    (!w.id || b.id === w.id) && (!w.status || (w.status.in ? w.status.in.includes(b.status) : b.status === w.status)) &&
    (!w.providerId || b.providerId === w.providerId) && (!w.cancelledAt || b.cancelledAt === w.cancelledAt) && (!w.startsAt?.lt || b.startsAt < w.startsAt.lt) && (!w.endsAt?.gt || b.endsAt > w.endsAt.gt);
  const listRows = (where: any) => {
    const who = where.AND[0];
    return st.bookings.filter((b) => (who.customerId ? b.customerId === who.customerId : PROVIDER.userId === who.provider.userId));
  };
  const tx: any = {
    $queryRaw: vi.fn(async () => []),
    service: { findFirst: vi.fn(async () => SERVICE) },
    providerAvailability: { findMany: vi.fn(async ({ where }: any) => st.windows.filter((w) => w.dayOfWeek === where.dayOfWeek)) },
    address: {
      findFirst: vi.fn(async ({ where }: any) => st.addresses.find((a) => Object.entries(where).every(([k, v]) => a[k] === v)) ?? null),
      create: vi.fn(async ({ data }: any) => { const a = { id: `addr-${++st.seq}`, ...data }; st.addresses.push(a); return a; }),
    },
    notification: { create: vi.fn(async ({ data }: any) => { st.notifications.push(data); return data; }) },
    booking: {
      findMany: vi.fn(async ({ where }: any) => {
        if (where.AND) return listRows(where).map(hydrate); // list view
        return st.bookings.filter((b) => matches(b, where));
      }),
      count: vi.fn(async ({ where }: any) => (where.AND ? listRows(where).length : st.bookings.filter((b) => matches(b, where)).length)),
      create: vi.fn(async ({ data }: any) => {
        const b = { id: `00000000-0000-4000-8000-${String(++st.seq).padStart(12, '0')}`, status: 'PENDING', createdAt: new Date(), cancelReason: null, finalPrice: null, ...data };
        st.bookings.push(b);
        return hydrate(b);
      }),
      findUnique: vi.fn(async ({ where }: any) => hydrate(st.bookings.find((b) => b.id === where.id))),
      findUniqueOrThrow: vi.fn(async ({ where }: any) => { const b = hydrate(st.bookings.find((x) => x.id === where.id)); return { ...b, customerId: b.customerId }; }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const hit = st.bookings.filter((b) => matches(b, where));
        hit.forEach((b) => Object.assign(b, data));
        return { count: hit.length };
      }),
    },
    bookingStatusHistory: {
      create: vi.fn(async ({ data }: any) => { st.history.push(data); return data; }),
      createMany: vi.fn(async ({ data }: any) => { st.history.push(...data); return { count: data.length }; }),
    },
    providerProfile: { findUnique: vi.fn(async ({ where }: any) => (where.userId === PROVIDER.userId ? PROVIDER : null)) },
  };
  const prisma = {
    ...tx,
    $transaction: vi.fn(async (fn: any) => {
      if (Array.isArray(fn)) return Promise.all(fn); // batch form: [count, findMany]
      const run = st.lock.then(() => fn(tx));
      st.lock = run.catch(() => undefined);
      return run;
    }),
  };
  void ACTIVE;
  return { prisma };
});

vi.mock('../src/services/account-status.service', () => ({ getAccountStatus: vi.fn(async () => 'ACTIVE'), invalidateAccountStatus: vi.fn() }));

import { createApp } from '../src/app';
import { signAccessToken } from '../src/utils/jwt';

const app = createApp();
const tok = (sub: string, role: 'CUSTOMER' | 'PROVIDER') => `Bearer ${signAccessToken({ sub, role })}`;
const asCust1 = tok('cust-1', 'CUSTOMER'), asCust2 = tok('cust-2', 'CUSTOMER'), asProv = tok('prov-user', 'PROVIDER'), asOtherProv = tok('prov-other', 'PROVIDER');

// A Monday-through-Sunday 09:00–17:00 schedule, and a slot 3 days out at the given local time.
const slotAt = (hh: number, mm = 0) => DateTime.now().setZone(ZONE).plus({ days: 3 }).set({ hour: hh, minute: mm, second: 0, millisecond: 0 });
const addr = { line1: '12 Palace Road', city: 'Imphal', postalCode: '795001' };
const body = (start: DateTime) => ({ serviceId: SERVICE.id, startsAt: start.toUTC().toISO(), address: addr, notes: 'Kitchen tap' });
const book = (auth: string, start: DateTime) => request(app).post('/api/bookings').set('Authorization', auth).send(body(start));
const act = (auth: string, id: string, payload: object) => request(app).patch(`/api/bookings/${id}/status`).set('Authorization', auth).send(payload);

beforeEach(() => {
  st.bookings.length = 0; st.history.length = 0; st.addresses.length = 0; st.notifications.length = 0; st.lock = Promise.resolve(); st.seq = 0;
  st.windows = Array.from({ length: 7 }, (_, d) => ({ dayOfWeek: d, startTime: '09:00', endTime: '17:00' }));
});

describe('slots', () => {
  it('lists open slots and hides taken ones', async () => {
    const date = slotAt(10).toISODate();
    const before = await request(app).get(`/api/services/${SERVICE.id}/slots?date=${date}`);
    expect(before.status).toBe(200);
    expect(before.body.slots).toContain(slotAt(10).toUTC().toISO());
    await book(asCust1, slotAt(10)).expect(201);
    const after = await request(app).get(`/api/services/${SERVICE.id}/slots?date=${date}`);
    expect(after.body.slots).not.toContain(slotAt(10).toUTC().toISO());
    expect(after.body.slots).not.toContain(slotAt(9, 30).toUTC().toISO()); // would overlap 10:00
    expect(after.body.slots).toContain(slotAt(11).toUTC().toISO()); // back-to-back is fine
  });
});

describe('creating bookings', () => {
  it('creates a PENDING booking, estimates the price and notifies the provider', async () => {
    const res = await book(asCust1, slotAt(10));
    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({ status: 'PENDING', estimatedPrice: 499, serviceCity: 'Imphal' });
    expect(res.body.booking.serviceAddress).toContain('12 Palace Road');
    expect(st.notifications).toEqual([expect.objectContaining({ userId: 'prov-user', type: 'BOOKING_REQUESTED' })]);
  });

  it('only customers can book, and input is validated', async () => {
    expect((await book(asProv, slotAt(10))).status).toBe(403);
    expect((await request(app).post('/api/bookings').send(body(slotAt(10)))).status).toBe(401);
    const bad = await request(app).post('/api/bookings').set('Authorization', asCust1).send({ ...body(slotAt(10)), address: { line1: 'x', city: '' } });
    expect(bad.status).toBe(400);
  });

  it('re-validates availability on the server (off-grid, outside hours, too soon)', async () => {
    for (const start of [slotAt(10, 15), slotAt(20), DateTime.now().setZone(ZONE).plus({ minutes: 20 })]) {
      const res = await book(asCust1, start);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SLOT_UNAVAILABLE');
    }
    expect(st.bookings).toHaveLength(0);
  });

  it('rejects overlapping starts but allows back-to-back bookings', async () => {
    await book(asCust1, slotAt(10)).expect(201);
    expect((await book(asCust2, slotAt(10, 30))).status).toBe(409);
    expect((await book(asCust2, slotAt(9, 30))).status).toBe(409);
    expect((await book(asCust2, slotAt(11))).status).toBe(201);
  });

  it('two simultaneous requests for the same slot: exactly one wins', async () => {
    const [a, b] = await Promise.all([book(asCust1, slotAt(14)), book(asCust2, slotAt(14))]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(st.bookings).toHaveLength(1);
  });

  it('reuses an identical saved address instead of creating a duplicate per booking', async () => {
    await book(asCust1, slotAt(10)).expect(201);
    await book(asCust1, slotAt(12)).expect(201);
    expect(st.addresses).toHaveLength(1);
    const other = await request(app).post('/api/bookings').set('Authorization', asCust1).send({ ...body(slotAt(14)), address: { line1: '99 Another Road', city: 'Imphal' } });
    expect(other.status).toBe(201);
    expect(st.addresses).toHaveLength(2);
  });

  it('a rejected booking frees the slot', async () => {
    const first = await book(asCust1, slotAt(10));
    await act(asProv, first.body.booking.id, { action: 'reject', reason: 'Fully booked' }).expect(200);
    expect((await book(asCust2, slotAt(10))).status).toBe(201);
  });
});

describe('status workflow and permissions', () => {
  it('provider accepts → customer is notified; customer cannot accept', async () => {
    const { body: { booking } } = await book(asCust1, slotAt(10));
    expect((await act(asCust1, booking.id, { action: 'accept' })).status).toBe(403);
    const ok = await act(asProv, booking.id, { action: 'accept' });
    expect(ok.status).toBe(200);
    expect(ok.body.booking.status).toBe('ACCEPTED');
    expect(st.notifications.at(-1)).toMatchObject({ userId: 'cust-1', type: 'BOOKING_ACCEPTED' });
    expect((await act(asProv, booking.id, { action: 'accept' })).status).toBe(409); // already accepted
  });

  it('other users get 404, not 403, for bookings that are not theirs', async () => {
    const { body: { booking } } = await book(asCust1, slotAt(10));
    expect((await act(asCust2, booking.id, { action: 'cancel' })).status).toBe(404);
    expect((await act(asOtherProv, booking.id, { action: 'accept' })).status).toBe(404);
    expect((await request(app).get(`/api/bookings/${booking.id}`).set('Authorization', asCust2)).status).toBe(404);
  });

  it('runs the full lifecycle: accept → start → complete', async () => {
    const { body: { booking } } = await book(asCust1, slotAt(10));
    await act(asProv, booking.id, { action: 'accept' }).expect(200);
    expect((await act(asProv, booking.id, { action: 'start' })).status).toBe(409); // days too early
    st.bookings[0].startsAt = new Date(Date.now() + 10 * 60_000); // pretend it's almost time
    st.bookings[0].endsAt = new Date(Date.now() + 70 * 60_000);
    expect((await act(asProv, booking.id, { action: 'start' })).body.booking.status).toBe('IN_PROGRESS');
    const done = await act(asProv, booking.id, { action: 'complete', finalPrice: 650 });
    expect(done.body.booking).toMatchObject({ status: 'COMPLETED', finalPrice: 650 });
    expect(st.notifications.at(-1)).toMatchObject({ userId: 'cust-1', type: 'BOOKING_COMPLETED' });
  });

  it('cancellation rules: free while pending, cutoff once accepted, reason required for providers', async () => {
    const p = await book(asCust1, slotAt(10));
    expect((await act(asCust1, p.body.booking.id, { action: 'cancel' })).body.booking.status).toBe('CANCELLED');

    const a = await book(asCust1, slotAt(10));
    await act(asProv, a.body.booking.id, { action: 'accept' });
    const stored = st.bookings.find((b) => b.id === a.body.booking.id);
    stored.startsAt = new Date(Date.now() + 30 * 60_000); // inside the 2h cutoff
    const late = await act(asCust1, a.body.booking.id, { action: 'cancel' });
    expect(late.status).toBe(409);
    expect(late.body.error.message).toMatch(/at least 2 hours/);

    expect((await act(asProv, a.body.booking.id, { action: 'cancel' })).status).toBe(400); // needs a reason
    const byProvider = await act(asProv, a.body.booking.id, { action: 'cancel', reason: 'Emergency' });
    expect(byProvider.body.booking.status).toBe('CANCELLED');
    expect(st.bookings.find((b) => b.id === a.body.booking.id).cancelledByRole).toBe('PROVIDER');
    expect(st.notifications.at(-1)).toMatchObject({ userId: 'cust-1', type: 'BOOKING_CANCELLED' });
  });
});

describe('privacy', () => {
  it('hides street address and phone from the provider until the booking is accepted', async () => {
    const { body: { booking } } = await book(asCust1, slotAt(10));
    const pending = await request(app).get('/api/provider/bookings').set('Authorization', asProv);
    expect(pending.body.bookings[0].serviceAddress).toBeNull();
    expect(pending.body.bookings[0].serviceCity).toBe('Imphal');
    expect(pending.body.bookings[0].customer.phone).toBeNull();

    await act(asProv, booking.id, { action: 'accept' });
    const accepted = await request(app).get(`/api/provider/bookings/${booking.id}`).set('Authorization', asProv);
    expect(accepted.body.booking.serviceAddress).toContain('12 Palace Road');
    expect(accepted.body.booking.customer.phone).toBe('+911111111111');
  });
});

describe('provider availability', () => {
  it('rejects overlapping or inverted windows', async () => {
    const overlap = await request(app).put('/api/provider/availability').set('Authorization', asProv)
      .send({ windows: [{ dayOfWeek: 1, startTime: '09:00', endTime: '12:00' }, { dayOfWeek: 1, startTime: '11:00', endTime: '14:00' }] });
    expect(overlap.status).toBe(400);
    const inverted = await request(app).put('/api/provider/availability').set('Authorization', asProv)
      .send({ windows: [{ dayOfWeek: 2, startTime: '15:00', endTime: '09:00' }] });
    expect(inverted.status).toBe(400);
  });

  it('is provider-only', async () => {
    expect((await request(app).put('/api/provider/availability').set('Authorization', asCust1).send({ windows: [] })).status).toBe(403);
  });
});

describe('status history', () => {
  it('records creation and each change with who made it', async () => {
    const id = (await book(asCust1, slotAt(10))).body.booking.id;
    await act(asProv, id, { action: 'accept' }).expect(200);
    await act(asCust1, id, { action: 'cancel', reason: 'Plans changed' }).expect(200);

    expect(st.history).toMatchObject([
      { bookingId: id, toStatus: 'PENDING', changedById: 'cust-1', changedByRole: 'CUSTOMER' },
      { fromStatus: 'PENDING', toStatus: 'ACCEPTED', changedById: 'prov-user', changedByRole: 'PROVIDER', reason: null },
      { fromStatus: 'ACCEPTED', toStatus: 'CANCELLED', changedById: 'cust-1', reason: 'Plans changed' },
    ]);
  });

  it('records nothing for a refused change', async () => {
    const id = (await book(asCust1, slotAt(10))).body.booking.id;
    await act(asProv, id, { action: 'complete' }).expect(409);
    expect(st.history).toHaveLength(1);
  });

  it('records an expired request as a system change, once', async () => {
    const id = (await book(asCust1, slotAt(10))).body.booking.id;
    st.bookings[0].startsAt = new Date(Date.now() - 1000);
    const list = () => request(app).get('/api/bookings').set('Authorization', asCust1).expect(200);
    await list();
    await list();
    expect(st.history).toHaveLength(2);
    expect(st.history[1]).toMatchObject({ bookingId: id, fromStatus: 'PENDING', toStatus: 'CANCELLED' });
    expect(st.history[1].changedById).toBeUndefined();
  });
});
