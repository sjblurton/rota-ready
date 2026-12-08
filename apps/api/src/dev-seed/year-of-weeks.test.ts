import { addDays, dailyRestBreaches, localDateOf, minutesWorked } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { shiftsOfYearWeek, yearWeekStartsBefore, type YearShift } from './year-of-weeks.js';

const TIME_ZONE = 'Europe/London';
const LAST_WEEK = '2026-11-30';
const CHRISTMAS_DAY = '2025-12-25';
const GRADUATION_WEEKS = ['2026-07-06', '2026-07-13'];
const JANUARY_WEEKS = ['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26'];
const DECEMBER_WEEKS = ['2025-12-01', '2025-12-08', '2025-12-15'];
const FEBRUARY_WEEKS = ['2026-02-02', '2026-02-09', '2026-02-16'];
const FIRST_ORDINARY_WEEK = '2025-12-01';
const LAST_ORDINARY_WEEK = '2026-11-23';
const SUNDAY = 0;
const MONDAY = 1;
const JULY_SATURDAY = '2026-07-25';
const JULY_WEDNESDAY = '2026-07-22';
const GRADUATION_DAYS = Array.from({ length: 14 }, (_, day) => addDays(GRADUATION_WEEKS[0] ?? '', day));

interface Week {
  weekStart: string;
  shifts: YearShift[];
}

function hoursOf(weeks: Week[], weekStart: string) {
  return minutesWorked(weeks.find((week) => week.weekStart === weekStart)?.shifts ?? []) / 60;
}

function weekdayOf(instant: Date) {
  return new Date(localDateOf(instant, TIME_ZONE)).getUTCDay();
}

function shiftsOn(weeks: Week[], date: string) {
  return weeks.flatMap(({ shifts }) => shifts).filter(({ startsAt }) => localDateOf(startsAt, TIME_ZONE) === date);
}

function departmentsOn(weeks: Week[], date: string) {
  const shifts = shiftsOn(weeks, date);
  return {
    kitchen: shifts.filter(({ department }) => department === 'Kitchen').length,
    bar: shifts.filter(({ department }) => department === 'Bar').length,
  };
}

function overlapsOf(shifts: YearShift[]) {
  const sorted = [...shifts].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return sorted.filter((shift, index) => index > 0 && shift.startsAt < (sorted[index - 1]?.endsAt ?? shift.startsAt));
}

describe('shiftsOfYearWeek', () => {
  let weeks: Week[];

  describe('when it plans the 52 Weeks before last Week, 30 November 2026', () => {
    beforeEach(() => {
      weeks = yearWeekStartsBefore(LAST_WEEK, 52).map((weekStart) => ({ weekStart, shifts: shiftsOfYearWeek(weekStart, LAST_WEEK) }));
    });

    it('plans every Week from 1 December 2025 to 23 November 2026', () => {
      expect([weeks.length, weeks[0]?.weekStart, weeks.at(-1)?.weekStart]).toEqual([52, '2025-12-01', '2026-11-23']);
    });

    it('climbs 15–20% in hours over the year', () => {
      const growth = hoursOf(weeks, LAST_ORDINARY_WEEK) / hoursOf(weeks, FIRST_ORDINARY_WEEK) - 1;
      expect(growth).toBeGreaterThanOrEqual(0.15);
      expect(growth).toBeLessThanOrEqual(0.2);
    });

    it('never drops from one ordinary Week to the next', () => {
      const ordinary = weeks.filter(
        ({ weekStart }) =>
          ![...GRADUATION_WEEKS, ...JANUARY_WEEKS, '2025-12-22', '2025-12-29'].includes(weekStart),
      );
      const drops = ordinary.filter(({ shifts }, index) => index > 0 && shifts.length < (ordinary[index - 1]?.shifts.length ?? 0));
      expect(drops).toEqual([]);
    });

    it('staffs every day of the graduation fortnight like a July Saturday, in each Department open that day', () => {
      const saturday = departmentsOn(weeks, JULY_SATURDAY);
      expect(GRADUATION_DAYS.map((date) => [date, departmentsOn(weeks, date)])).toEqual(
        GRADUATION_DAYS.map((date) => [date, { ...saturday, kitchen: weekdayOf(new Date(date)) === MONDAY ? 0 : saturday.kitchen }]),
      );
    });

    it('gives each graduation day from Tuesday to Sunday over half as many Shifts again as an ordinary July Wednesday', () => {
      const wednesday = shiftsOn(weeks, JULY_WEDNESDAY).length;
      const quiet = GRADUATION_DAYS.filter((date) => weekdayOf(new Date(date)) !== MONDAY && shiftsOn(weeks, date).length <= wednesday * 1.5);
      expect(quiet).toEqual([]);
    });

    it('makes each graduation Week over half as busy again, in hours, as the Week either side of it', () => {
      const either = Math.max(hoursOf(weeks, addDays(GRADUATION_WEEKS[0] ?? '', -7)), hoursOf(weeks, addDays(GRADUATION_WEEKS[1] ?? '', 7)));
      expect(GRADUATION_WEEKS.map((weekStart) => hoursOf(weeks, weekStart) > either * 1.5)).toEqual([true, true]);
    });

    it('makes January quieter than December before it and February after it', () => {
      const busiestJanuary = Math.max(...JANUARY_WEEKS.map((weekStart) => hoursOf(weeks, weekStart)));
      const quietestAround = Math.min(...[...DECEMBER_WEEKS, ...FEBRUARY_WEEKS].map((weekStart) => hoursOf(weeks, weekStart)));
      expect(busiestJanuary).toBeLessThan(quietestAround);
    });

    it('never overlaps a Staff Member’s Shifts, or leaves them under 11 hours’ rest, all year', () => {
      const shiftsByName = Map.groupBy(
        weeks.flatMap(({ shifts }) => shifts),
        ({ name }) => name,
      );
      expect(
        [...shiftsByName].flatMap(([name, shifts]) => [
          ...overlapsOf(shifts).map(() => `${name} overlaps`),
          ...dailyRestBreaches(shifts).map(() => `${name} rest`),
        ]),
      ).toEqual([]);
    });

    it('puts no Shift in the Kitchen on a Monday, or anywhere on Christmas Day', () => {
      const shifts = weeks.flatMap((week) => week.shifts);
      expect({
        kitchenOnMonday: shifts.filter(({ department, startsAt }) => department === 'Kitchen' && weekdayOf(startsAt) === MONDAY).length,
        christmasDay: shifts.filter(({ startsAt }) => localDateOf(startsAt, TIME_ZONE) === CHRISTMAS_DAY).length,
        onSunday: shifts.some(({ startsAt }) => weekdayOf(startsAt) === SUNDAY),
      }).toEqual({ kitchenOnMonday: 0, christmasDay: 0, onSunday: true });
    });

    it('plans the same Shifts every time', () => {
      expect(yearWeekStartsBefore(LAST_WEEK, 52).map((weekStart) => shiftsOfYearWeek(weekStart, LAST_WEEK))).toEqual(
        weeks.map(({ shifts }) => shifts),
      );
    });
  });
});
