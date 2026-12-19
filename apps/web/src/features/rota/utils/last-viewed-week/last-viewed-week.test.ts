import { beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetViewedWeeks, lastViewedWeek, rememberViewedWeek } from './last-viewed-week';

const SWAN = '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';
const BAR = 'b3d41c7a-92e5-4c0e-a6f1-7d85e0c4a2f9';
const LONDON = 'Europe/London';
const ANCHOR = '8a0d5c1e-7b52-4e0b-b3c5-5f2f9d6e1a40';

function stubSessionStorage() {
  const items = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    get length() {
      return items.size;
    },
    key: (index: number) => [...items.keys()][index] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  });
}

describe('the last viewed Week', () => {
  const wednesday = new Date('2026-12-23T10:00:00Z');
  const sundayNight = new Date('2026-12-27T23:30:00Z');
  const mondayMorning = new Date('2026-12-28T09:00:00Z');
  const nextWednesday = new Date('2026-12-30T10:00:00Z');

  beforeEach(() => {
    stubSessionStorage();
  });

  describe('when two Venues each have a Week remembered', () => {
    beforeEach(() => {
      rememberViewedWeek(SWAN, { weekStart: '2026-12-28' }, wednesday);
      rememberViewedWeek(ANCHOR, { weekStart: '2027-01-11' }, wednesday);
    });

    it('remembers each Venue apart', () => {
      expect([
        lastViewedWeek(SWAN, { now: wednesday, timeZone: LONDON })?.weekStart,
        lastViewedWeek(ANCHOR, { now: wednesday, timeZone: LONDON })?.weekStart,
      ]).toEqual(['2026-12-28', '2027-01-11']);
    });

    describe('and the Owner logs in', () => {
      beforeEach(() => {
        forgetViewedWeeks();
      });

      it('forgets both', () => {
        expect([
          lastViewedWeek(SWAN, { now: wednesday, timeZone: LONDON }),
          lastViewedWeek(ANCHOR, { now: wednesday, timeZone: LONDON }),
        ]).toEqual([undefined, undefined]);
      });
    });
  });

  describe('when a past Week and its Department were remembered', () => {
    beforeEach(() => {
      rememberViewedWeek(SWAN, { weekStart: '2026-12-07', departmentId: BAR }, wednesday);
    });

    it('returns both later in the same Week', () => {
      expect(lastViewedWeek(SWAN, { now: sundayNight, timeZone: LONDON })).toEqual({
        weekStart: '2026-12-07',
        departmentId: BAR,
      });
    });

    it('forgets them once the Venue has moved on to the next Week', () => {
      expect(lastViewedWeek(SWAN, { now: nextWednesday, timeZone: LONDON })).toBeUndefined();
    });

    it('counts Monday from the Venue time zone, not UTC', () => {
      expect(
        lastViewedWeek(SWAN, { now: new Date('2026-12-27T23:30:00Z'), timeZone: 'Pacific/Auckland' }),
      ).toBeUndefined();
    });

    it('still remembers it in the Venue time zone just before Monday there', () => {
      expect(lastViewedWeek(SWAN, { now: sundayNight, timeZone: LONDON })?.departmentId).toBe(BAR);
    });

    it('forgets it at the first moment of Monday', () => {
      expect(lastViewedWeek(SWAN, { now: mondayMorning, timeZone: LONDON })).toBeUndefined();
    });
  });

  describe('when a Week was remembered with no Department', () => {
    beforeEach(() => {
      rememberViewedWeek(SWAN, { weekStart: '2026-12-28' }, wednesday);
    });

    it('returns the Week alone', () => {
      expect(lastViewedWeek(SWAN, { now: wednesday, timeZone: LONDON })).toEqual({
        weekStart: '2026-12-28',
        departmentId: undefined,
      });
    });
  });

  describe.each([
    ['the old format, a bare Week', '2026-12-28'],
    ['text that is not JSON', '{oops'],
    ['an object without a time', JSON.stringify({ weekStart: '2026-12-28' })],
    ['a day that is not a Monday', JSON.stringify({ weekStart: '2026-12-29', rememberedAt: wednesday.toISOString() })],
    [
      'a Department that is not an id',
      JSON.stringify({ weekStart: '2026-12-28', departmentId: 'bar', rememberedAt: wednesday.toISOString() }),
    ],
  ])('when the stored value is %s', (_name, stored) => {
    beforeEach(() => {
      sessionStorage.setItem(`rota-ready:last-viewed-week:${SWAN}`, stored);
    });

    it('remembers nothing', () => {
      expect(lastViewedWeek(SWAN, { now: wednesday, timeZone: LONDON })).toBeUndefined();
    });
  });
});
