import { beforeEach, describe, expect, it } from 'vitest';
import { groupShiftsByWeek, type ShiftsInWeek } from './group-shifts-by-week';

interface TestShift {
  id: string;
  startsAt: string;
}

describe('groupShiftsByWeek', () => {
  let weeks: ShiftsInWeek<TestShift>[];

  describe('when Shifts fall in two Weeks and arrive out of order, as with two Departments', () => {
    beforeEach(() => {
      weeks = groupShiftsByWeek(
        [
          { id: 'next-monday', startsAt: '2026-12-21T09:00:00Z' },
          { id: 'tuesday-bar', startsAt: '2026-12-15T18:00:00Z' },
          { id: 'tuesday-kitchen', startsAt: '2026-12-15T09:00:00Z' },
        ],
        'Europe/London',
      );
    });

    it('gives each Week one group, starting on its Monday', () => {
      expect(weeks.map((week) => week.weekStart)).toEqual(['2026-12-14', '2026-12-21']);
    });

    it('keeps the Shifts of a Week in date order', () => {
      expect(weeks[0]?.shifts.map((shift) => shift.id)).toEqual(['tuesday-kitchen', 'tuesday-bar']);
    });
  });

  describe('when a Shift starts late on Sunday night in the Venue timezone', () => {
    beforeEach(() => {
      weeks = groupShiftsByWeek(
        [
          { id: 'sunday-late', startsAt: '2026-07-12T22:30:00Z' },
          { id: 'monday-early', startsAt: '2026-07-12T23:30:00Z' },
        ],
        'Europe/London',
      );
    });

    it('puts the 23:30 Sunday Shift in the Week that is ending and the 00:30 Monday Shift in the next', () => {
      expect(weeks.map((week) => [week.weekStart, week.shifts.map((shift) => shift.id)])).toEqual([
        ['2026-07-06', ['sunday-late']],
        ['2026-07-13', ['monday-early']],
      ]);
    });
  });

  describe('when a Week crosses the new year', () => {
    beforeEach(() => {
      weeks = groupShiftsByWeek(
        [
          { id: 'new-years-eve', startsAt: '2026-12-31T18:00:00Z' },
          { id: 'new-years-day', startsAt: '2027-01-01T18:00:00Z' },
          { id: 'next-week', startsAt: '2027-01-04T18:00:00Z' },
        ],
        'Europe/London',
      );
    });

    it('keeps both sides of the new year under one Week', () => {
      expect(weeks.map((week) => [week.weekStart, week.shifts.length])).toEqual([
        ['2026-12-28', 2],
        ['2027-01-04', 1],
      ]);
    });
  });

  describe('when there are no Shifts', () => {
    it('gives no Weeks', () => {
      expect(groupShiftsByWeek([], 'Europe/London')).toEqual([]);
    });
  });
});
