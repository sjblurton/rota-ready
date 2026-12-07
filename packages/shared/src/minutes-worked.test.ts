import { beforeEach, describe, expect, it } from 'vitest';
import { minutesWorked } from './minutes-worked.js';

function shift(startsAt: string, endsAt: string) {
  return { startsAt: new Date(startsAt), endsAt: new Date(endsAt) };
}

const MONDAY_9_TO_5 = shift('2026-11-16T09:00:00.000Z', '2026-11-16T17:00:00.000Z');
const FRIDAY_6PM_TO_2_30AM = shift('2026-11-20T18:00:00.000Z', '2026-11-21T02:30:00.000Z');

describe('minutesWorked', () => {
  let minutes: number;

  describe('when a Week has a day Shift and an Overnight Shift', () => {
    beforeEach(() => {
      minutes = minutesWorked([MONDAY_9_TO_5, FRIDAY_6PM_TO_2_30AM]);
    });

    it('counts each Shift from its start to its end', () => {
      expect(minutes).toBe(8 * 60 + 8.5 * 60);
    });
  });

  describe('when a Week has no Shifts', () => {
    beforeEach(() => {
      minutes = minutesWorked([]);
    });

    it('counts nothing', () => {
      expect(minutes).toBe(0);
    });
  });
});
