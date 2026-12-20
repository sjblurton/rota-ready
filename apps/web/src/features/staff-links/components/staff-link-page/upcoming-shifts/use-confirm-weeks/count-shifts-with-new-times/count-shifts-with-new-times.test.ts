import { beforeEach, describe, expect, it } from 'vitest';
import { countShiftsWithNewTimes } from './count-shifts-with-new-times';

describe('countShiftsWithNewTimes', () => {
  let count: number;

  describe('when only the closing time behind an Until Close Shift moved', () => {
    beforeEach(() => {
      const shift = { id: 'friday', startsAt: '2026-12-18T14:00:00Z', untilClose: true };
      count = countShiftsWithNewTimes({
        sent: [{ ...shift, endsAt: '2026-12-18T22:00:00Z' }],
        confirmedShiftIds: [],
        now: [{ ...shift, endsAt: '2026-12-18T23:00:00Z' }],
      });
    });

    it('counts nothing, because the page still shows the same start and "close"', () => {
      expect(count).toBe(0);
    });
  });

  describe('when a Shift with an end time now ends later', () => {
    beforeEach(() => {
      const shift = { id: 'friday', startsAt: '2026-12-18T14:00:00Z', untilClose: false };
      count = countShiftsWithNewTimes({
        sent: [{ ...shift, endsAt: '2026-12-18T22:00:00Z' }],
        confirmedShiftIds: [],
        now: [{ ...shift, endsAt: '2026-12-18T23:00:00Z' }],
      });
    });

    it('counts it', () => {
      expect(count).toBe(1);
    });
  });

  describe('when a Shift with an end time is now Until Close', () => {
    beforeEach(() => {
      const shift = { id: 'friday', startsAt: '2026-12-18T14:00:00Z', endsAt: '2026-12-18T22:00:00Z' };
      count = countShiftsWithNewTimes({
        sent: [{ ...shift, untilClose: false }],
        confirmedShiftIds: [],
        now: [{ ...shift, untilClose: true }],
      });
    });

    it('counts it', () => {
      expect(count).toBe(1);
    });
  });
});
