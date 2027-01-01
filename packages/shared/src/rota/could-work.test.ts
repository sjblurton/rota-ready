import { beforeEach, describe, expect, it } from 'vitest';
import type { StaffMemberUnavailable } from '../staff/unavailable-clash.js';
import { unavailableDaysSchema, type UnavailableDays } from '../staff/unavailable-every-week.js';
import { couldFinishLateOn, couldWorkOn } from './could-work.js';
import type { DepartmentClose } from './shift-times.js';

const WEDNESDAY = '2027-03-10';
const THURSDAY = '2027-03-11';
const { every_day: everyDay, wednesday, thursday } = unavailableDaysSchema.enum;

const closingAt = (closesAt: string): DepartmentClose => ({
  timeZone: 'Europe/London',
  periods: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, opensAt: '12:00', closesAt })),
  specialDays: [],
  closeDownMinutes: 30,
});

type WeeklyArguments = { startsAt: string | null; endsAt: string | null; days?: UnavailableDays };

const weekly = ({ startsAt, endsAt, days = everyDay }: WeeklyArguments): StaffMemberUnavailable => ({
  dates: [],
  everyWeek: [{ days, startsAt, endsAt }],
});

const dateOff = (date: string): StaffMemberUnavailable => ({
  dates: [{ firstDate: date, lastDate: date }],
  everyWeek: [],
});

const NOTHING: StaffMemberUnavailable = { dates: [], everyWeek: [] };

type Answers = [couldWork: boolean, couldFinishLate: boolean];

const BOTH: Answers = [true, true];
const NEITHER: Answers = [false, false];
const NOT_LATE: Answers = [true, false];

interface Row {
  entry: string;
  unavailable: StaffMemberUnavailable;
  at22: Answers;
  atMidnight: Answers;
  at1: Answers;
}

const ROWS: Row[] = [
  { entry: 'nothing', unavailable: NOTHING, at22: BOTH, atMidnight: BOTH, at1: BOTH },
  {
    entry: 'all day every Wednesday',
    unavailable: weekly({ startsAt: null, endsAt: null, days: wednesday }),
    at22: NEITHER,
    atMidnight: NEITHER,
    at1: NEITHER,
  },
  { entry: 'that date', unavailable: dateOff(WEDNESDAY), at22: NEITHER, atMidnight: NEITHER, at1: NEITHER },
  {
    entry: 'before 09:00',
    unavailable: weekly({ startsAt: null, endsAt: '09:00' }),
    at22: BOTH,
    atMidnight: BOTH,
    at1: NOT_LATE,
  },
  {
    entry: 'between 00:00 and 09:00',
    unavailable: weekly({ startsAt: '00:00', endsAt: '09:00' }),
    at22: BOTH,
    atMidnight: BOTH,
    at1: NOT_LATE,
  },
  {
    entry: 'before 18:00',
    unavailable: weekly({ startsAt: null, endsAt: '18:00' }),
    at22: BOTH,
    atMidnight: BOTH,
    at1: NOT_LATE,
  },
  {
    entry: 'after 12:00',
    unavailable: weekly({ startsAt: '12:00', endsAt: null }),
    at22: NEITHER,
    atMidnight: NEITHER,
    at1: NEITHER,
  },
  {
    entry: 'after 18:00',
    unavailable: weekly({ startsAt: '18:00', endsAt: null }),
    at22: NOT_LATE,
    atMidnight: NOT_LATE,
    at1: NOT_LATE,
  },
  {
    entry: 'after 22:00',
    unavailable: weekly({ startsAt: '22:00', endsAt: null }),
    at22: NOT_LATE,
    atMidnight: NOT_LATE,
    at1: NOT_LATE,
  },
  {
    entry: 'after 22:30',
    unavailable: weekly({ startsAt: '22:30', endsAt: null }),
    at22: BOTH,
    atMidnight: NOT_LATE,
    at1: NOT_LATE,
  },
  {
    entry: 'after 00:30, which is the start of the same day',
    unavailable: weekly({ startsAt: '00:30', endsAt: null }),
    at22: NEITHER,
    atMidnight: NEITHER,
    at1: NEITHER,
  },
  {
    entry: 'from 09:00 to 23:30',
    unavailable: weekly({ startsAt: '09:00', endsAt: '23:30' }),
    at22: NEITHER,
    atMidnight: NOT_LATE,
    at1: BOTH,
  },
  {
    entry: 'from 17:00 to 21:30',
    unavailable: weekly({ startsAt: '17:00', endsAt: '21:30' }),
    at22: NOT_LATE,
    atMidnight: BOTH,
    at1: BOTH,
  },
  {
    entry: 'all day every Thursday',
    unavailable: weekly({ startsAt: null, endsAt: null, days: thursday }),
    at22: BOTH,
    atMidnight: BOTH,
    at1: NOT_LATE,
  },
  { entry: 'the next date', unavailable: dateOff(THURSDAY), at22: BOTH, atMidnight: BOTH, at1: NOT_LATE },
];

const CASES = ROWS.flatMap(({ entry, unavailable, at22, atMidnight, at1 }) =>
  [
    { closesAt: '22:00', answers: at22 },
    { closesAt: '00:00', answers: atMidnight },
    { closesAt: '01:00', answers: at1 },
  ].map(({ closesAt, answers }) => {
    const [couldWork, couldFinishLate] = answers;
    return { entry, unavailable, closesAt, couldWork, couldFinishLate };
  }),
);

describe.each(CASES)(
  'when the Department closes at $closesAt and somebody is Unavailable: $entry',
  ({ unavailable, closesAt, couldWork, couldFinishLate }) => {
    let day: Parameters<typeof couldWorkOn>[0];

    beforeEach(() => {
      day = { date: WEDNESDAY, unavailable, departmentClose: closingAt(closesAt) };
    });

    it(`says whether they could work that day: ${String(couldWork)}`, () => {
      expect(couldWorkOn(day)).toBe(couldWork);
    });

    it(`says whether they could finish late: ${String(couldFinishLate)}`, () => {
      expect(couldFinishLateOn(day)).toBe(couldFinishLate);
    });
  },
);

describe.each([
  { entry: 'that date', unavailable: dateOff(WEDNESDAY), couldWork: false },
  { entry: 'before 09:00', unavailable: weekly({ startsAt: null, endsAt: '09:00' }), couldWork: true },
])('when no Opening Hours are set and somebody is Unavailable: $entry', ({ unavailable, couldWork }) => {
  let day: Parameters<typeof couldWorkOn>[0];

  beforeEach(() => {
    day = { date: WEDNESDAY, unavailable, departmentClose: { ...closingAt('22:00'), periods: [] } };
  });

  it(`says whether they could work that day: ${String(couldWork)}`, () => {
    expect(couldWorkOn(day)).toBe(couldWork);
  });
});

const SUMMER_WEDNESDAY = '2027-07-07';

const LUNCH_AND_DINNER: DepartmentClose = {
  ...closingAt('22:00'),
  periods: [
    { weekday: 3, opensAt: '12:00', closesAt: '15:00' },
    { weekday: 3, opensAt: '17:00', closesAt: '22:00' },
  ],
};

describe.each([
  { date: SUMMER_WEDNESDAY, startsAt: '22:00', endsAt: null, answers: NOT_LATE },
  { date: SUMMER_WEDNESDAY, startsAt: '12:00', endsAt: '22:00', answers: NEITHER },
  { date: WEDNESDAY, startsAt: '09:00', endsAt: '22:00', answers: NEITHER },
  { date: WEDNESDAY, startsAt: '17:00', endsAt: '21:00', answers: BOTH },
  { date: WEDNESDAY, startsAt: '22:15', endsAt: null, answers: BOTH },
])(
  'when somebody is Unavailable on $date from $startsAt to $endsAt, closing at 22:00',
  ({ date, startsAt, endsAt, answers }) => {
    const [couldWork, couldFinishLate] = answers;
    let day: Parameters<typeof couldWorkOn>[0];

    beforeEach(() => {
      day = { date, unavailable: weekly({ startsAt, endsAt }), departmentClose: closingAt('22:00') };
    });

    it(`says whether they could work that day: ${String(couldWork)}`, () => {
      expect(couldWorkOn(day)).toBe(couldWork);
    });

    it(`says whether they could finish late: ${String(couldFinishLate)}`, () => {
      expect(couldFinishLateOn(day)).toBe(couldFinishLate);
    });
  },
);

describe('when the Department opens for lunch and dinner and only lunch is Unavailable', () => {
  let day: Parameters<typeof couldWorkOn>[0];

  beforeEach(() => {
    const unavailable = weekly({ startsAt: '12:00', endsAt: '15:00' });
    day = { date: WEDNESDAY, unavailable, departmentClose: LUNCH_AND_DINNER };
  });

  it('says they could work that day', () => {
    expect(couldWorkOn(day)).toBe(true);
  });
});

describe('when a Special Day closes the Department', () => {
  let day: Parameters<typeof couldWorkOn>[0];

  beforeEach(() => {
    const departmentClose = {
      ...closingAt('22:00'),
      specialDays: [{ date: WEDNESDAY, periods: [] }],
    };
    day = { date: WEDNESDAY, unavailable: NOTHING, departmentClose };
  });

  it('says nobody could work that day', () => {
    expect(couldWorkOn(day)).toBe(false);
  });

  it('says nobody could finish late', () => {
    expect(couldFinishLateOn(day)).toBe(false);
  });
});
