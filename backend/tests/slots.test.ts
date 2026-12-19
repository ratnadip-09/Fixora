import { describe, expect, it } from 'vitest';
import { generateSlots } from '../src/utils/slots';

// 2030-01-07 is a Monday (dayOfWeek 1). Asia/Kolkata is UTC+05:30.
const base = {
  date: '2030-01-07', timeZone: 'Asia/Kolkata', durationMin: 60, busy: [], now: new Date('2030-01-01T00:00:00Z'),
  minNoticeHours: 2, maxAdvanceDays: 60, stepMin: 30,
  windows: [{ dayOfWeek: 1, startTime: '09:00', endTime: '12:00' }],
};
const hhmm = (d: Date) => d.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });

describe('generateSlots', () => {
  it('steps through the window and stops when the job no longer fits', () => {
    expect(generateSlots(base).map(hhmm)).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00']);
  });

  it('interprets window times in the provider’s zone (09:00 IST = 03:30Z)', () => {
    expect(generateSlots(base)[0].toISOString()).toBe('2030-01-07T03:30:00.000Z');
  });

  it('removes slots that overlap existing bookings (10:00–11:00 busy)', () => {
    const busy = [{ startsAt: new Date('2030-01-07T04:30:00Z'), endsAt: new Date('2030-01-07T05:30:00Z') }];
    expect(generateSlots({ ...base, busy }).map(hhmm)).toEqual(['09:00', '11:00']);
  });

  it('allows back-to-back bookings (touching ranges do not overlap)', () => {
    const busy = [{ startsAt: new Date('2030-01-07T03:30:00Z'), endsAt: new Date('2030-01-07T04:30:00Z') }];
    expect(generateSlots({ ...base, busy }).map(hhmm)).toContain('10:00');
  });

  it('returns nothing on days without a window', () => {
    expect(generateSlots({ ...base, date: '2030-01-08' })).toEqual([]);
  });

  it('enforces minimum notice and maximum advance', () => {
    // now = 09:30 IST same day → earliest bookable is 11:30 → nothing left in the window
    expect(generateSlots({ ...base, now: new Date('2030-01-07T04:00:00Z') })).toEqual([]);
    expect(generateSlots({ ...base, now: new Date('2029-01-01T00:00:00Z') })).toEqual([]);
  });

  it('supports split shifts', () => {
    const windows = [{ dayOfWeek: 1, startTime: '09:00', endTime: '10:00' }, { dayOfWeek: 1, startTime: '14:00', endTime: '15:00' }];
    expect(generateSlots({ ...base, windows }).map(hhmm)).toEqual(['09:00', '14:00']);
  });
});
