import { addDays } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { bigDaysOf, fairnessFiguresOf, type BigDayFigures, type PersonFigures } from './figures.js';

const WEEK = '2027-03-08';
const JOHN = { name: 'John', targetHours: 40 };

type ShiftOnArguments = { date: string; hours?: number; isLate?: boolean };

function shiftOn({ date, hours = 8, isLate = false }: ShiftOnArguments) {
  const startsAt = new Date(`${date}T10:00:00Z`);
  return { person: JOHN.name, date, startsAt, endsAt: new Date(startsAt.getTime() + hours * 3_600_000), isLate };
}

const MONDAY_TO_FRIDAY = [0, 1, 2, 3, 4];

const daysOfWeek = (weekStart: string, days: number[], hours = 8) =>
  days.map((day) => shiftOn({ date: addDays(weekStart, day), hours }));

const threeUsualWeeks = [-28, -21, -14].flatMap((back) => daysOfWeek(addDays(WEEK, back), MONDAY_TO_FRIDAY));
const fiftyHoursLastWeek = daysOfWeek(addDays(WEEK, -7), MONDAY_TO_FRIDAY, 10);

describe.each([
  { drafted: 'four days', draft: daysOfWeek(WEEK, [0, 1, 2, 3]), givenBack: 'full day off', hours: 32 },
  {
    drafted: 'five days, one of them a half',
    draft: [...daysOfWeek(WEEK, [0, 1, 2, 3]), shiftOn({ date: addDays(WEEK, 4), hours: 4 })],
    givenBack: 'half day',
    hours: 36,
  },
  {
    drafted: 'five shorter days',
    draft: daysOfWeek(WEEK, MONDAY_TO_FRIDAY, 7),
    givenBack: 'shorter Shifts',
    hours: 35,
  },
  {
    drafted: 'five days and an extra half',
    draft: [...daysOfWeek(WEEK, MONDAY_TO_FRIDAY), shiftOn({ date: addDays(WEEK, 5), hours: 4 })],
    givenBack: 'not given back',
    hours: 44,
  },
  { drafted: 'four longer days', draft: daysOfWeek(WEEK, [0, 1, 2, 3], 12), givenBack: 'not given back', hours: 48 },
  { drafted: 'a usual week', draft: daysOfWeek(WEEK, MONDAY_TO_FRIDAY), givenBack: 'not given back', hours: 40 },
])('when John is owed 10 hours and is drafted $drafted', ({ draft, givenBack, hours }) => {
  let john: PersonFigures | undefined;

  beforeEach(() => {
    [john] = fairnessFiguresOf({
      people: [JOHN],
      shifts: [...threeUsualWeeks, ...fiftyHoursLastWeek, ...draft],
      weekStart: WEEK,
    });
  });

  it('says how the time was given back', () => {
    expect(john?.givenBack).toBe(givenBack);
  });

  it('measures the hours against the target', () => {
    expect(john).toMatchObject({ hours, overTarget: hours - 40, lastWeekOverTarget: 10 });
  });
});

describe('when John is over by less than half a day', () => {
  let john: PersonFigures | undefined;

  beforeEach(() => {
    [john] = fairnessFiguresOf({
      people: [JOHN],
      shifts: [...threeUsualWeeks, ...daysOfWeek(addDays(WEEK, -7), MONDAY_TO_FRIDAY, 8.5)],
      weekStart: WEEK,
    });
  });

  it('owes nothing', () => {
    expect(john?.givenBack).toBe('nothing owed');
  });
});

describe('when somebody has no Target Hours', () => {
  let john: PersonFigures | undefined;

  beforeEach(() => {
    [john] = fairnessFiguresOf({
      people: [{ name: JOHN.name, targetHours: null }],
      shifts: fiftyHoursLastWeek,
      weekStart: WEEK,
    });
  });

  it('has no balance and no time to give back', () => {
    expect(john).toMatchObject({
      overTarget: null,
      lastWeekOverTarget: null,
      averageOverTargetBefore: null,
      givenBack: null,
    });
  });
});

describe('when John has worked weekends and Late Shifts in the four Weeks before', () => {
  let john: PersonFigures | undefined;

  beforeEach(() => {
    const before = [-23, -16, -9, -2].map((back) => shiftOn({ date: addDays(WEEK, back), isLate: true }));
    const lastSunday = shiftOn({ date: addDays(WEEK, -1) });
    const thisSunday = shiftOn({ date: addDays(WEEK, 6), isLate: true });
    [john] = fairnessFiguresOf({ people: [JOHN], shifts: [...before, lastSunday, thisSunday], weekStart: WEEK });
  });

  it('counts the weekends before and the ones drafted', () => {
    expect(john).toMatchObject({ saturdaysBefore: 4, sundaysBefore: 1, worksSaturday: false, worksSunday: true });
  });

  it('counts the Late Shifts before and the ones drafted', () => {
    expect(john).toMatchObject({ lateShiftsBefore: 4, lateShifts: 1 });
  });
});

describe.each([
  { pattern: 'runs on from the Week before', offsets: [-3, -2, -1, 0, 1, 2], longest: 6 },
  { pattern: 'ended before the Week', offsets: [-6, -5, -4, -3, -2, 1, 2], longest: 2 },
  { pattern: 'has no Shifts in the Week', offsets: [-2, -1], longest: 0 },
])('when the days John works in a row $pattern', ({ offsets, longest }) => {
  let john: PersonFigures | undefined;

  beforeEach(() => {
    const shifts = offsets.map((offset) => shiftOn({ date: addDays(WEEK, offset) }));
    [john] = fairnessFiguresOf({ people: [JOHN], shifts, weekStart: WEEK });
  });

  it(`counts ${String(longest)}`, () => {
    expect(john?.longestRun).toBe(longest);
  });
});

describe('when the Week has a big day', () => {
  const goodFriday = { date: '2027-03-26', title: 'Good Friday' };
  const lastGoodFriday = { date: '2026-04-03', title: 'Good Friday' };
  const newYearsDay = { date: '2027-01-01', title: "New Year's Day" };
  const lastNewYearsDay = { date: '2026-01-01', title: "New Year's Day" };
  let figures: BigDayFigures[];

  beforeEach(() => {
    figures = bigDaysOf({
      people: [JOHN, { name: 'Jane', targetHours: null }],
      shifts: [shiftOn({ date: lastGoodFriday.date }), shiftOn({ date: goodFriday.date })],
      weekStart: '2027-03-22',
      bigDays: [goodFriday, newYearsDay, lastNewYearsDay, lastGoodFriday],
    });
  });

  it('compares it with the same day a year before', () => {
    expect(figures.map(({ lastTime }) => lastTime)).toEqual([lastGoodFriday]);
  });

  it('says who works it', () => {
    expect(figures[0]?.people.map(({ works }) => works)).toEqual([true, false]);
  });

  it('says who worked it the time before', () => {
    expect(figures[0]?.people.map(({ workedLast }) => workedLast)).toEqual([true, false]);
  });
});
