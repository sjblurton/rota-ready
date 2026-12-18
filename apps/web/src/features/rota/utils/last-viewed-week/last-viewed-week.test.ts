import { beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetViewedWeeks, lastViewedWeek, rememberViewedWeek } from './last-viewed-week';

const SWAN = '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';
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
  beforeEach(() => {
    stubSessionStorage();
  });

  describe('when two Venues each have a Week remembered', () => {
    beforeEach(() => {
      rememberViewedWeek(SWAN, '2026-12-28');
      rememberViewedWeek(ANCHOR, '2027-01-11');
    });

    it('remembers each Venue apart', () => {
      expect([lastViewedWeek(SWAN), lastViewedWeek(ANCHOR)]).toEqual(['2026-12-28', '2027-01-11']);
    });

    describe('and the Owner logs in', () => {
      beforeEach(() => {
        forgetViewedWeeks();
      });

      it('forgets both', () => {
        expect([lastViewedWeek(SWAN), lastViewedWeek(ANCHOR)]).toEqual([undefined, undefined]);
      });
    });
  });
});
