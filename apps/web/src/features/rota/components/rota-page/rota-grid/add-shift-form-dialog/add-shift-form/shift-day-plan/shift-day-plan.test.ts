import { beforeEach, describe, expect, it } from 'vitest';
import { shiftDayOf, type ShiftDay } from './shift-day-plan';

const departmentClose = {
  timeZone: 'Europe/London',
  closeDownMinutes: 30,
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  departmentNameIfSeveral: null,
  days: [
    { date: '2026-11-16', closedDay: { closedBy: 'usualWeek' as const, weekday: 1 }, closesAt: [] },
    { date: '2026-11-17', closedDay: null, closesAt: ['2026-11-17T23:00:00.000Z'] },
  ],
};

const worked = { startsAt: new Date('2026-11-17T12:00:00Z'), endsAt: new Date('2026-11-17T18:00:00Z') };

function dayOf(date: string, chosen: { startTime: string; endTime: string; untilClose: boolean }): ShiftDay {
  return shiftDayOf({
    ...chosen,
    day: {
      date,
      shifts: date === '2026-11-17' ? [worked] : [],
      timeZone: departmentClose.timeZone,
      unavailableTimes: [],
      nextDayUnavailableTimes: [],
    },
    isPicked: true,
    departmentClose,
    unavailable: { dates: [], everyWeek: [] },
    unavailableDay: null,
    openedAt: new Date('2026-11-01T09:00:00Z'),
  });
}

describe('shiftDayOf', () => {
  let day: ShiftDay;

  describe('when the Shift overlaps one the day already has', () => {
    beforeEach(() => {
      day = dayOf('2026-11-17', { startTime: '10:00', endTime: '14:00', untilClose: false });
    });

    it('refuses the day, naming that Shift', () => {
      expect(day.refusal).toEqual({ kind: 'overlaps', shift: worked });
    });
  });

  describe('when the Shift only touches one the day already has', () => {
    beforeEach(() => {
      day = dayOf('2026-11-17', { startTime: '08:00', endTime: '12:00', untilClose: false });
    });

    it('takes the day', () => {
      expect(day.refusal).toBeNull();
    });
  });

  describe('when a Shift to close falls on a closed day', () => {
    beforeEach(() => {
      day = dayOf('2026-11-16', { startTime: '10:00', endTime: '', untilClose: true });
    });

    it('refuses the day as having no close', () => {
      expect(day.refusal).toEqual({ kind: 'noClose' });
    });
  });

  describe('when set times fall on a closed day', () => {
    beforeEach(() => {
      day = dayOf('2026-11-16', { startTime: '10:00', endTime: '18:00', untilClose: false });
    });

    it('takes the day, since closed only warns', () => {
      expect(day.refusal).toBeNull();
    });
  });

  describe('when a Shift to close would be longer than a Shift can be', () => {
    beforeEach(() => {
      day = dayOf('2026-11-17', { startTime: '01:00', endTime: '', untilClose: true });
    });

    it('refuses the day as too long', () => {
      expect(day.refusal).toEqual({ kind: 'tooLong' });
    });
  });

  describe('when the clocks going back make set times longer than a Shift can be', () => {
    beforeEach(() => {
      day = dayOf('2027-10-30', { startTime: '12:00', endTime: '04:00', untilClose: false });
    });

    it('refuses the day as too long', () => {
      expect(day.refusal).toEqual({ kind: 'tooLong' });
    });
  });

  describe('when the same set times do not cross the clock change', () => {
    beforeEach(() => {
      day = dayOf('2027-10-29', { startTime: '12:00', endTime: '04:00', untilClose: false });
    });

    it('takes the day', () => {
      expect(day.refusal).toBeNull();
    });
  });

  describe('when no times are chosen yet', () => {
    beforeEach(() => {
      day = dayOf('2026-11-16', { startTime: '', endTime: '', untilClose: true });
    });

    it('refuses nothing', () => {
      expect(day.refusal).toBeNull();
    });
  });
});
