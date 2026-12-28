import { beforeEach, describe, expect, it } from 'vitest';
import type { RecentShiftTimes } from '@rota-ready/shared';
import { quickTimesOf } from './quick-times-of';

const recent: RecentShiftTimes = {
  own: true,
  times: [{ startTime: '10:00', endTime: '18:00' }],
  closingStartTime: '15:00',
};

const departmentClose = {
  timeZone: 'Europe/London',
  closeDownMinutes: 30,
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  departmentNameIfSeveral: null,
  days: [
    { date: '2026-11-16', closedDay: { closedBy: 'usualWeek' as const, weekday: 1 }, closesAt: [] },
    { date: '2026-11-17', closedDay: null, closesAt: ['2026-11-17T23:00:00.000Z'] },
    { date: '2026-11-18', closedDay: null, closesAt: ['2026-11-19T00:00:00.000Z'] },
    { date: '2026-11-19', closedDay: null, closesAt: [] },
  ],
};

const set = { untilClose: false, startTime: '10:00', endTime: '18:00' };

describe('quickTimesOf', () => {
  let quick: ReturnType<typeof quickTimesOf>;

  describe('when the day has a close', () => {
    beforeEach(() => {
      quick = quickTimesOf({ recent, dates: ['2026-11-17'], departmentClose });
    });

    it('offers until close with the time it ends that day', () => {
      expect(quick).toEqual([set, { untilClose: true, startTime: '15:00', endTime: '23:30', endsNextDay: false }]);
    });
  });

  describe('when the close runs past midnight', () => {
    beforeEach(() => {
      quick = quickTimesOf({ recent, dates: ['2026-11-18'], departmentClose });
    });

    it('says the Shift ends the next day', () => {
      expect(quick[1]).toEqual({ untilClose: true, startTime: '15:00', endTime: '00:30', endsNextDay: true });
    });
  });

  describe('when the day is closed', () => {
    beforeEach(() => {
      quick = quickTimesOf({ recent, dates: ['2026-11-16'], departmentClose });
    });

    it('offers only the set times', () => {
      expect(quick).toEqual([set]);
    });
  });

  describe('when an open day has no close after the start', () => {
    beforeEach(() => {
      quick = quickTimesOf({ recent, dates: ['2026-11-19'], departmentClose });
    });

    it('offers only the set times', () => {
      expect(quick).toEqual([set]);
    });
  });

  describe('when the picked days close at different times', () => {
    beforeEach(() => {
      quick = quickTimesOf({ recent, dates: ['2026-11-17', '2026-11-18'], departmentClose });
    });

    it('offers until close with no end time', () => {
      expect(quick[1]).toEqual({ untilClose: true, startTime: '15:00', endTime: null, endsNextDay: false });
    });
  });

  describe('when one of the picked days has no close', () => {
    beforeEach(() => {
      quick = quickTimesOf({ recent, dates: ['2026-11-16', '2026-11-17'], departmentClose });
    });

    it('offers until close with the end of the day that has one', () => {
      expect(quick[1]).toEqual({ untilClose: true, startTime: '15:00', endTime: '23:30', endsNextDay: false });
    });
  });
});
