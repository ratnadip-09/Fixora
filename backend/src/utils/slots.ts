import { DateTime } from 'luxon';

export interface Window {
  dayOfWeek: number; // 0 = Sunday … 6 = Saturday
  startTime: string; // "HH:mm"
  endTime: string;
}
export interface Busy {
  startsAt: Date;
  endsAt: Date;
}

export const isValidZone = (zone: string) => DateTime.local().setZone(zone).isValid;
export const isValidDate = (d: string, zone: string) => DateTime.fromISO(d, { zone }).isValid && /^\d{4}-\d{2}-\d{2}$/.test(d);

/** UTC range covering one calendar day in the provider's zone. */
export function dayRangeUtc(date: string, zone: string) {
  const start = DateTime.fromISO(date, { zone }).startOf('day');
  return { start: start.toUTC().toJSDate(), end: start.plus({ days: 1 }).toUTC().toJSDate(), dayOfWeek: start.weekday % 7 };
}

export const calendarDateIn = (d: Date, zone: string) => DateTime.fromJSDate(d, { zone }).toISODate()!;

interface Params {
  date: string; // YYYY-MM-DD in provider's zone
  timeZone: string;
  windows: Window[]; // active windows for ANY day; filtered here
  durationMin: number;
  busy: Busy[]; // active bookings (PENDING/ACCEPTED/IN_PROGRESS) near this day
  now: Date;
  minNoticeHours: number;
  maxAdvanceDays: number;
  stepMin: number;
}

/**
 * The single source of truth for "can this start time be booked?".
 * Used both to list slots for customers and to validate a booking on the server.
 */
export function generateSlots(p: Params): Date[] {
  const day = DateTime.fromISO(p.date, { zone: p.timeZone });
  if (!day.isValid) return [];
  const dow = day.weekday % 7;
  const earliest = DateTime.fromJSDate(p.now).plus({ hours: p.minNoticeHours });
  const latest = DateTime.fromJSDate(p.now).plus({ days: p.maxAdvanceDays });
  const out: Date[] = [];

  for (const w of p.windows.filter((x) => x.dayOfWeek === dow)) {
    const [sh, sm] = w.startTime.split(':').map(Number);
    const [eh, em] = w.endTime.split(':').map(Number);
    const winStart = day.set({ hour: sh, minute: sm, second: 0, millisecond: 0 });
    const winEnd = day.set({ hour: eh, minute: em, second: 0, millisecond: 0 });

    for (let t = winStart; t.plus({ minutes: p.durationMin }) <= winEnd; t = t.plus({ minutes: p.stepMin })) {
      if (t < earliest || t > latest) continue;
      const s = t.toMillis();
      const e = t.plus({ minutes: p.durationMin }).toMillis();
      const clash = p.busy.some((b) => b.startsAt.getTime() < e && b.endsAt.getTime() > s);
      if (!clash) out.push(t.toUTC().toJSDate());
    }
  }
  // overlapping windows could produce duplicates
  return [...new Map(out.map((d) => [d.getTime(), d])).values()].sort((a, b) => a.getTime() - b.getTime());
}
