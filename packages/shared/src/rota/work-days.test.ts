import { beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '../time/week.js';
import { addsBarredDay, workDaysOf, type WorkDays } from './work-days.js';

const WEEK = '2027-03-15';
const MONDAY_TO_FRIDAY = [0, 1, 2, 3, 4];
const MONDAY_TO_SATURDAY = [0, 1, 2, 3, 4, 5];
const EVERY_EARLIER_WEEK = Array.from({ length: 16 }, (_, index) => addDays(WEEK, -7 * (index + 1)));

type WeekOfArguments = { weeks: number; days: number[] };

const weekOf = ({ weeks, days }: WeekOfArguments) => days.map((day) => addDays(WEEK, 7 * weeks + day));

describe.each([
  { when: 'Wednesday to Sunday last Week', dates: weekOf({ weeks: -1, days: [2, 3, 4, 5, 6] }), expected: 5 },
  {
    when: 'a run that started two Weeks ago',
    dates: [...weekOf({ weeks: -2, days: [5, 6] }), ...weekOf({ weeks: -1, days: [0, 1, 2, 3, 4, 5, 6] })],
    expected: 9,
  },
  { when: 'up to the Saturday before', dates: weekOf({ weeks: -1, days: [3, 4, 5] }), expected: 0 },
])('when somebody has worked $when', ({ dates, expected }) => {
  let workDays: WorkDays;

  beforeEach(() => {
    workDays = workDaysOf({ dates, weekStart: WEEK, usualDays: 5, ordinaryWeeks: EVERY_EARLIER_WEEK });
  });

  it(`counts ${String(expected)} days in a row into the Week`, () => {
    expect(workDays.inARowBefore).toBe(expected);
  });
});

describe.each([
  { when: 'Monday to Wednesday next Week', dates: weekOf({ weeks: 1, days: [0, 1, 2] }), expected: 3 },
  { when: 'from Tuesday next Week', dates: weekOf({ weeks: 1, days: [1, 2, 3] }), expected: 0 },
])('when somebody already works $when', ({ dates, expected }) => {
  let workDays: WorkDays;

  beforeEach(() => {
    workDays = workDaysOf({ dates, weekStart: WEEK, usualDays: 5, ordinaryWeeks: EVERY_EARLIER_WEEK });
  });

  it(`counts ${String(expected)} days in a row after the Week`, () => {
    expect(workDays.inARowAfter).toBe(expected);
  });
});

describe.each([
  { when: 'six days last Week', dates: weekOf({ weeks: -1, days: MONDAY_TO_SATURDAY }), expected: true },
  { when: 'six days next Week', dates: weekOf({ weeks: 1, days: MONDAY_TO_SATURDAY }), expected: true },
  { when: 'five days last Week', dates: weekOf({ weeks: -1, days: MONDAY_TO_FRIDAY }), expected: false },
  { when: 'six days two Weeks ago', dates: weekOf({ weeks: -2, days: MONDAY_TO_SATURDAY }), expected: false },
])('when somebody has $when', ({ dates, expected }) => {
  let workDays: WorkDays;

  beforeEach(() => {
    workDays = workDaysOf({ dates, weekStart: WEEK, usualDays: 5, ordinaryWeeks: EVERY_EARLIER_WEEK });
  });

  it(`says whether a sixth day is barred: ${String(expected)}`, () => {
    expect(workDays.isSixthDayBarred).toBe(expected);
  });
});

const SIX_LAST_WEEK = weekOf({ weeks: -1, days: MONDAY_TO_SATURDAY });
const FIVE_THIS_WEEK = weekOf({ weeks: 0, days: MONDAY_TO_FRIDAY });
const SATURDAY = addDays(WEEK, 5);

describe.each([
  {
    when: 'a sixth day after a six-day Week',
    dates: [...SIX_LAST_WEEK, ...FIVE_THIS_WEEK],
    date: SATURDAY,
    expected: true,
  },
  { when: 'a sixth day after a lighter Week', dates: FIVE_THIS_WEEK, date: SATURDAY, expected: false },
  {
    when: 'a fifth day after a six-day Week',
    dates: [...SIX_LAST_WEEK, ...weekOf({ weeks: 0, days: [0, 1, 2, 3] })],
    date: SATURDAY,
    expected: false,
  },
  {
    when: 'a second Shift on a day already worked',
    dates: [...SIX_LAST_WEEK, ...FIVE_THIS_WEEK],
    date: addDays(WEEK, 4),
    expected: false,
  },
  {
    when: 'a sixth day with two Shifts on one of the five',
    dates: [...SIX_LAST_WEEK, ...weekOf({ weeks: 0, days: [0, 0, 1, 2, 3] })],
    date: SATURDAY,
    expected: false,
  },
])('when the new Shift is $when', ({ dates, date, expected }) => {
  let shift: Parameters<typeof addsBarredDay>[0];

  beforeEach(() => {
    shift = { dates, date, weekStart: WEEK };
  });

  it(`says whether it is barred: ${String(expected)}`, () => {
    expect(addsBarredDay(shift)).toBe(expected);
  });
});

describe.each([
  { when: 'worked six days last Week', dates: SIX_LAST_WEEK, usualDays: 5, expected: 1 },
  {
    when: 'worked seven days last Week',
    dates: weekOf({ weeks: -1, days: [0, 1, 2, 3, 4, 5, 6] }),
    usualDays: 5,
    expected: 2,
  },
  {
    when: 'worked five days the Week after six',
    dates: [...weekOf({ weeks: -2, days: MONDAY_TO_SATURDAY }), ...weekOf({ weeks: -1, days: MONDAY_TO_FRIDAY })],
    usualDays: 5,
    expected: 1,
  },
  {
    when: 'worked four days the Week after six',
    dates: [...weekOf({ weeks: -2, days: MONDAY_TO_SATURDAY }), ...weekOf({ weeks: -1, days: [0, 1, 2, 3] })],
    usualDays: 5,
    expected: 0,
  },
  {
    when: 'worked their usual three days the Week after six',
    dates: [...weekOf({ weeks: -2, days: MONDAY_TO_SATURDAY }), ...weekOf({ weeks: -1, days: [0, 1, 2] })],
    usualDays: 3,
    expected: 1,
  },
  {
    when: 'last worked six days nine Weeks ago',
    dates: weekOf({ weeks: -9, days: MONDAY_TO_SATURDAY }),
    usualDays: 5,
    expected: 0,
  },
])('when somebody $when', ({ dates, usualDays, expected }) => {
  let workDays: WorkDays;

  beforeEach(() => {
    workDays = workDaysOf({ dates, weekStart: WEEK, usualDays, ordinaryWeeks: EVERY_EARLIER_WEEK });
  });

  it(`owes them ${String(expected)} days off`, () => {
    expect(workDays.sixthDaysOwed).toBe(expected);
  });
});
