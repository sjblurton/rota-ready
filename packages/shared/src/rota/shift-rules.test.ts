import { beforeEach, describe, expect, it } from 'vitest';
import { brokenShiftRules, type ShiftRuleInput, type ShiftSkip } from './shift-rules.js';

const LONDON = 'Europe/London';

function at(local: string) {
  return new Date(`${local}:00.000Z`);
}

function interval(from: string, to: string) {
  return { startsAt: at(from), endsAt: at(to) };
}

const USUAL_WEEK = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
  weekday,
  opensAt: '12:00',
  closesAt: weekday === 6 ? '01:45' : '23:00',
}));

function input(overrides: Partial<ShiftRuleInput> & Pick<ShiftRuleInput, 'shift'>): ShiftRuleInput {
  return {
    timeZone: LONDON,
    departmentClose: { timeZone: LONDON, periods: USUAL_WEEK, specialDays: [], closeDownMinutes: 30 },
    staffMember: { maximumMinutes: null, canWorkRole: true, unavailable: { dates: [], everyWeek: [] } },
    otherShifts: [],
    ...overrides,
  };
}

function codesOf(skips: ShiftSkip[]) {
  return skips.map(({ code }) => code);
}

describe('brokenShiftRules', () => {
  let skips: ShiftSkip[];

  describe('when a Shift breaks no rule', () => {
    beforeEach(() => {
      skips = brokenShiftRules(input({ shift: interval('2026-01-13T12:00', '2026-01-13T20:00') }));
    });

    it('returns nothing', () => {
      expect(skips).toEqual([]);
    });
  });

  describe('when a Shift overlaps one in another Department', () => {
    beforeEach(() => {
      skips = brokenShiftRules(
        input({
          shift: interval('2026-01-13T12:00', '2026-01-13T20:00'),
          otherShifts: [{ ...interval('2026-01-13T18:00', '2026-01-13T22:00'), department: 'Bar' }],
        }),
      );
    });

    it('is skipped as overlapping, naming the Department', () => {
      expect(skips).toEqual([{ code: 'overlaps', department: 'Bar' }]);
    });
  });

  describe('when a Shift is within part of a day the person is Unavailable', () => {
    beforeEach(() => {
      skips = brokenShiftRules(
        input({
          shift: interval('2026-01-13T12:00', '2026-01-13T20:00'),
          staffMember: {
            maximumMinutes: null,
            canWorkRole: true,
            unavailable: { dates: [], everyWeek: [{ days: 'tuesday', startsAt: '18:00', endsAt: null }] },
          },
        }),
      );
    });

    it('is skipped as Unavailable, with the date', () => {
      expect(skips).toEqual([{ code: 'unavailable', date: '2026-01-13' }]);
    });
  });

  describe('when a Shift takes the Week over the Maximum Hours', () => {
    beforeEach(() => {
      skips = brokenShiftRules(
        input({
          shift: interval('2026-01-15T12:00', '2026-01-15T20:00'),
          staffMember: { maximumMinutes: 16 * 60, canWorkRole: true, unavailable: { dates: [], everyWeek: [] } },
          otherShifts: [
            { ...interval('2026-01-13T12:00', '2026-01-13T20:00'), department: 'Bar' },
            { ...interval('2026-01-14T12:00', '2026-01-14T20:00'), department: 'Kitchen' },
            { ...interval('2026-01-20T12:00', '2026-01-20T20:00'), department: 'Kitchen' },
          ],
        }),
      );
    });

    it('is skipped as over by the hours past the maximum, counting only that Week', () => {
      expect(skips).toEqual([{ code: 'over_maximum_hours', minutes: 8 * 60 }]);
    });
  });

  describe('when a Shift starts 10 h 15 min after a close the night before', () => {
    beforeEach(() => {
      skips = brokenShiftRules(
        input({
          shift: interval('2026-01-18T12:00', '2026-01-18T20:00'),
          otherShifts: [{ ...interval('2026-01-17T18:00', '2026-01-18T01:45'), department: 'Bar' }],
        }),
      );
    });

    it('is skipped for rest, with the rest it leaves', () => {
      expect(skips).toEqual([{ code: 'daily_rest', minutes: 10 * 60 + 15 }]);
    });
  });

  describe('when lunch and dinner fall on the same day', () => {
    beforeEach(() => {
      skips = brokenShiftRules(
        input({
          shift: interval('2026-01-13T18:00', '2026-01-13T23:00'),
          otherShifts: [{ ...interval('2026-01-13T12:00', '2026-01-13T15:00'), department: 'Kitchen' }],
        }),
      );
    });

    it('counts them as one working day', () => {
      expect(skips).toEqual([]);
    });
  });

  describe('when the rest before the Shift is already short between two other Shifts', () => {
    beforeEach(() => {
      skips = brokenShiftRules(
        input({
          shift: interval('2026-01-20T12:00', '2026-01-20T20:00'),
          otherShifts: [
            { ...interval('2026-01-13T12:00', '2026-01-13T23:00'), department: 'Kitchen' },
            { ...interval('2026-01-14T06:00', '2026-01-14T14:00'), department: 'Kitchen' },
          ],
        }),
      );
    });

    it('does not blame the new Shift', () => {
      expect(skips).toEqual([]);
    });
  });

  describe('when a Shift is on a day the Department is closed for a Special Day', () => {
    beforeEach(() => {
      skips = brokenShiftRules(
        input({
          shift: interval('2026-01-13T12:00', '2026-01-13T20:00'),
          departmentClose: {
            timeZone: LONDON,
            periods: USUAL_WEEK,
            specialDays: [{ date: '2026-01-13', periods: [] }],
            closeDownMinutes: 30,
          },
        }),
      );
    });

    it('is skipped as closed', () => {
      expect(skips).toEqual([{ code: 'venue_closed', date: '2026-01-13' }]);
    });
  });

  describe('when a Shift runs past close plus Close-down Time', () => {
    beforeEach(() => {
      skips = brokenShiftRules(input({ shift: interval('2026-01-13T18:00', '2026-01-14T00:00') }));
    });

    it('is skipped as closed, with the minutes past', () => {
      expect(skips).toEqual([{ code: 'venue_closed', date: '2026-01-13', minutes: 30 }]);
    });
  });

  describe('when a Shift ends exactly at close plus Close-down Time', () => {
    beforeEach(() => {
      skips = brokenShiftRules(input({ shift: interval('2026-01-13T18:00', '2026-01-13T23:30') }));
    });

    it('is saved', () => {
      expect(skips).toEqual([]);
    });
  });

  describe('when a Shift starts before opening to set up', () => {
    beforeEach(() => {
      skips = brokenShiftRules(input({ shift: interval('2026-01-13T10:00', '2026-01-13T16:00') }));
    });

    it('is saved', () => {
      expect(skips).toEqual([]);
    });
  });

  describe('when the Department has no Opening Hours', () => {
    beforeEach(() => {
      skips = brokenShiftRules(
        input({
          shift: interval('2026-01-13T10:00', '2026-01-13T16:00'),
          departmentClose: { timeZone: LONDON, periods: [], specialDays: [], closeDownMinutes: 30 },
        }),
      );
    });

    it('does not call it closed', () => {
      expect(skips).toEqual([]);
    });
  });

  describe('when the person cannot work the Role', () => {
    beforeEach(() => {
      skips = brokenShiftRules(
        input({
          shift: interval('2026-01-13T12:00', '2026-01-13T20:00'),
          staffMember: { maximumMinutes: null, canWorkRole: false, unavailable: { dates: [], everyWeek: [] } },
        }),
      );
    });

    it('is skipped as a Role not worked', () => {
      expect(skips).toEqual([{ code: 'role_not_worked' }]);
    });
  });

  describe('when a Shift breaks several rules', () => {
    beforeEach(() => {
      skips = brokenShiftRules(
        input({
          shift: interval('2026-01-13T10:00', '2026-01-14T02:00'),
          staffMember: { maximumMinutes: 60, canWorkRole: false, unavailable: { dates: [], everyWeek: [] } },
          otherShifts: [{ ...interval('2026-01-13T20:00', '2026-01-13T22:00'), department: 'Bar' }],
        }),
      );
    });

    it('lists every rule it broke, in order', () => {
      expect(codesOf(skips)).toEqual(['overlaps', 'over_maximum_hours', 'venue_closed', 'role_not_worked']);
    });
  });
});
