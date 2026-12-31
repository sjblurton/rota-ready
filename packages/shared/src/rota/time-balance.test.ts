import { beforeEach, describe, expect, it } from 'vitest';
import { unavailableDaysSchema } from '../staff/unavailable-every-week.js';
import { addDays } from '../time/week.js';
import { timeBalanceOf, type StaffMemberTime, type TimeBalance, type WorkedDay } from './time-balance.js';

const THIS_WEEK = '2027-03-08';
const MONDAY_TO_FRIDAY = [0, 1, 2, 3, 4];
const SATURDAY = 5;
const SUNDAY = 6;

const weekBefore = (weeksAgo: number) => addDays(THIS_WEEK, -7 * weeksAgo);

const SUNDAY_LAST_WEEK = addDays(weekBefore(1), SUNDAY);
const SUNDAY_THIS_WEEK = addDays(THIS_WEEK, SUNDAY);
const SATURDAY_THIS_WEEK = addDays(THIS_WEEK, SATURDAY);
const WEDNESDAY_THIS_WEEK = addDays(THIS_WEEK, 2);
const FRIDAY_LAST_WEEK = addDays(weekBefore(1), 4);
const FRIDAY_THIS_WEEK = addDays(THIS_WEEK, 4);
const THURSDAY_LAST_WEEK = addDays(weekBefore(1), 3);
const TUESDAY_THIS_WEEK = addDays(THIS_WEEK, 1);
const FRIDAY_THREE_WEEKS_AGO = addDays(weekBefore(3), 4);
const WEDNESDAY_TWO_WEEKS_AGO = addDays(weekBefore(2), 2);

type WeekOfArguments = { weeksAgo: number; hours: number[]; from?: number };

function weekOf({ weeksAgo, hours, from = 0 }: WeekOfArguments): WorkedDay[] {
  return hours.map((each, day) => ({ date: addDays(weekBefore(weeksAgo), from + day), minutes: each * 60 }));
}

const MONDAY_TO_FRIDAY_THEN_WEDNESDAY_TO_SUNDAY = [
  weekOf({ weeksAgo: 2, hours: [8, 8, 8, 8, 8] }),
  weekOf({ weeksAgo: 1, hours: [8, 8, 8, 8, 8], from: 2 }),
];

type EightHourDaysArguments = { weeksAgo: number; weekdays: number[] };

const eightHourDays = ({ weeksAgo, weekdays }: EightHourDaysArguments) =>
  weekdays.map((weekday) => ({ date: addDays(weekBefore(weeksAgo), weekday), minutes: 8 * 60 }));

const FRIDAY_SWAPPED_FOR_SATURDAY = eightHourDays({ weeksAgo: 2, weekdays: [0, 1, 2, 3, SATURDAY] });

const A_FIFTH_DAY_THAT_MOVES = [4, SATURDAY, SUNDAY].map((fifth, index) =>
  eightHourDays({ weeksAgo: 3 - index, weekdays: [0, 1, 2, 3, fifth] }),
);

const FOUR_DAYS_SPREAD_OVER_SIX = [
  eightHourDays({ weeksAgo: 3, weekdays: [0, 1, 2, 3] }),
  eightHourDays({ weeksAgo: 2, weekdays: [0, 1, 4, SATURDAY] }),
  eightHourDays({ weeksAgo: 1, weekdays: [2, 3, 4, SATURDAY] }),
];

const fiveDays = (hoursEach: number) => MONDAY_TO_FRIDAY.map(() => hoursEach);

const TEN_HOUR_DAYS = fiveDays(10);
const SIX_EIGHT_HOUR_DAYS = [...fiveDays(8), 8];

type MemberArguments = {
  target: number | null;
  weeks: WorkedDay[][];
  maximum?: number;
  draft?: number[];
  away?: [string, string];
};

function member({ target, weeks, maximum, draft = [], away }: MemberArguments): StaffMemberTime {
  return {
    id: 'john',
    usualRole: 'Chef',
    targetMinutes: target === null ? null : target * 60,
    maximumMinutes: maximum === undefined ? null : maximum * 60,
    days: weeks.flat(),
    countedWeeks: Array.from({ length: 16 }, (_, index) => weekBefore(16 - index)).slice(-weeks.length),
    draftWeeks: draft.map(weekBefore),
    unavailable: { dates: away ? [{ firstDate: away[0], lastDate: away[1] }] : [], everyWeek: [] },
  };
}

const usualWeeks = (weeksAgo: number[]) => weeksAgo.map((each) => weekOf({ weeksAgo: each, hours: fiveDays(8) }));

const hoursOf = (balance: TimeBalance | null) =>
  balance && {
    over: balance.balanceMinutes / 60,
    day: balance.dayMinutes / 60,
    aim: balance.aimMinutes / 60,
    change: balance.change && { kind: balance.change.kind, hours: balance.change.minutes / 60 },
  };

const JOHN = member({ target: 40, weeks: [...usualWeeks([3, 2]), weekOf({ weeksAgo: 1, hours: fiveDays(10) })] });

const FOUR_HOUR_SHIFTS = member({
  target: 16,
  weeks: [weekOf({ weeksAgo: 2, hours: [4, 4, 4, 4] }), weekOf({ weeksAgo: 1, hours: [4, 4, 4, 4, 4] })],
});

const SAM = member({
  target: 8,
  weeks: [
    weekOf({ weeksAgo: 4, hours: [8], from: SATURDAY }),
    weekOf({ weeksAgo: 3, hours: [8], from: SATURDAY }),
    weekOf({ weeksAgo: 2, hours: [8], from: SATURDAY }),
    weekOf({ weeksAgo: 1, hours: [8, 8], from: SATURDAY }),
  ],
});

const COVER_WEEK = [8, 8, 8, 8, 8, 8, 8];

const coverWeeks = (weeksAgo: number[]) => weeksAgo.map((each) => weekOf({ weeksAgo: each, hours: COVER_WEEK }));

const SICKNESS_COVER = [...usualWeeks([8, 7]), ...coverWeeks([6, 5])];

const PAID_BACK_AFTER_A_LONG_WEEK = [
  weekOf({ weeksAgo: 9, hours: [...fiveDays(8), 8] }),
  weekOf({ weeksAgo: 8, hours: [8, 8, 8, 8] }),
  ...usualWeeks([7, 6, 5, 4, 3, 2, 1]),
];

const AWAY_ALL_LAST_WEEK = member({
  target: 40,
  weeks: [...usualWeeks([2]), []],
  away: [weekBefore(1), SUNDAY_LAST_WEEK],
});

const AWAY_MONDAY_TO_WEDNESDAY = member({
  target: 35,
  weeks: [weekOf({ weeksAgo: 1, hours: fiveDays(7) })],
  away: [THIS_WEEK, WEDNESDAY_THIS_WEEK],
});

const SATURDAYS_ONLY: StaffMemberTime = {
  ...member({ target: 16, weeks: [2, 1].map((weeksAgo) => weekOf({ weeksAgo, hours: [8], from: SATURDAY })) }),
  unavailable: {
    dates: [],
    everyWeek: [
      { days: unavailableDaysSchema.enum.monday_to_friday, startsAt: null, endsAt: null },
      { days: unavailableDaysSchema.enum.sunday, startsAt: null, endsAt: null },
    ],
  },
};

const NEWLY_AWAY_MONDAYS_AND_TUESDAYS: StaffMemberTime = {
  ...member({ target: 40, weeks: usualWeeks([2, 1]) }),
  unavailable: {
    dates: [{ firstDate: WEDNESDAY_THIS_WEEK, lastDate: WEDNESDAY_THIS_WEEK }],
    everyWeek: [
      { days: unavailableDaysSchema.enum.monday, startsAt: null, endsAt: null },
      { days: unavailableDaysSchema.enum.tuesday, startsAt: null, endsAt: null },
    ],
  },
};

describe('timeBalanceOf', () => {
  let balance: TimeBalance | null;

  describe.each([
    {
      who: 'John, on a target of 40, worked 50 hours last Week',
      person: JOHN,
      expected: { over: 10, day: 8, aim: 32, change: { kind: 'full_day_off', hours: -8 } },
    },
    {
      who: 'somebody on 4-hour Shifts is 4 hours over',
      person: FOUR_HOUR_SHIFTS,
      expected: { over: 4, day: 4, aim: 12, change: { kind: 'full_day_off', hours: -4 } },
    },
    {
      who: 'Sam, who only works Saturdays, covered a Sunday',
      person: SAM,
      expected: { over: 8, day: 8, aim: 0, change: { kind: 'full_day_off', hours: -8 } },
    },
    {
      who: 'somebody is 5 hours over',
      person: member({ target: 40, weeks: [...usualWeeks([2]), weekOf({ weeksAgo: 1, hours: [9, 9, 9, 9, 9] })] }),
      expected: { over: 5, day: 8.5, aim: 35.75, change: { kind: 'half_day', hours: -4.25 } },
    },
    {
      who: 'somebody is too little over for a half day',
      person: member({ target: 40, weeks: [...usualWeeks([3, 2]), weekOf({ weeksAgo: 1, hours: [8, 8, 8, 8, 11] })] }),
      expected: { over: 3, day: 8, aim: 40, change: null },
    },
    {
      who: 'two small overs add up',
      person: member({
        target: 40,
        weeks: [2, 1].map((weeksAgo) => weekOf({ weeksAgo, hours: [8, 8, 8, 8, 11] })),
      }),
      expected: { over: 6, day: 8, aim: 36, change: { kind: 'half_day', hours: -4 } },
    },
    {
      who: 'two weeks of sickness cover are only just done',
      person: member({ target: 40, weeks: [...usualWeeks([4, 3]), ...coverWeeks([2, 1])] }),
      expected: { over: 32, day: 8, aim: 32, change: { kind: 'full_day_off', hours: -8 } },
    },
    {
      who: 'the sickness cover is over a month old and fading',
      person: member({ target: 40, weeks: [...SICKNESS_COVER, ...usualWeeks([4, 3, 2, 1])] }),
      expected: { over: 22.4, day: 8, aim: 32, change: { kind: 'full_day_off', hours: -8 } },
    },
    {
      who: 'two of the four days owed for sickness cover have been given back',
      person: member({
        target: 40,
        weeks: [...coverWeeks([4, 3]), ...[2, 1].map((weeksAgo) => weekOf({ weeksAgo, hours: [8, 8, 8, 8] }))],
      }),
      expected: { over: 16, day: 8, aim: 32, change: { kind: 'full_day_off', hours: -8 } },
    },
    {
      who: 'a long Week was given back and has since got old',
      person: member({ target: 40, weeks: PAID_BACK_AFTER_A_LONG_WEEK }),
      expected: { over: 0, day: 8, aim: 40, change: null },
    },
    {
      who: 'somebody was Unavailable all last Week',
      person: AWAY_ALL_LAST_WEEK,
      expected: { over: 0, day: 8, aim: 40, change: null },
    },
    {
      who: 'somebody is Unavailable for three days of this Week',
      person: AWAY_MONDAY_TO_WEDNESDAY,
      expected: { over: 0, day: 7, aim: 14, change: null },
    },
    {
      who: 'somebody on four days a Week was away for all four last Week',
      person: member({
        target: 32,
        weeks: [weekOf({ weeksAgo: 2, hours: [8, 8, 8, 8] }), []],
        away: [weekBefore(1), THURSDAY_LAST_WEEK],
      }),
      expected: { over: 0, day: 8, aim: 32, change: null },
    },
    {
      who: 'somebody whose days off move about is Unavailable for two days',
      person: member({
        target: 40,
        weeks: MONDAY_TO_FRIDAY_THEN_WEDNESDAY_TO_SUNDAY,
        away: [THIS_WEEK, TUESDAY_THIS_WEEK],
      }),
      expected: { over: 0, day: 8, aim: 40, change: null },
    },
    {
      who: 'somebody newly Unavailable every Monday and Tuesday is away one date',
      person: NEWLY_AWAY_MONDAYS_AND_TUESDAYS,
      expected: { over: 0, day: 8, aim: 32, change: null },
    },
    {
      who: 'somebody who once covered a Saturday was away Monday to Friday last Week',
      person: member({
        target: 40,
        weeks: [...usualWeeks([4, 3]), weekOf({ weeksAgo: 2, hours: SIX_EIGHT_HOUR_DAYS }), []],
        away: [weekBefore(1), FRIDAY_LAST_WEEK],
      }),
      expected: { over: 8, day: 8, aim: 32, change: { kind: 'full_day_off', hours: -8 } },
    },
    {
      who: 'somebody had a holiday before they became Unavailable every Monday and Tuesday',
      person: {
        ...NEWLY_AWAY_MONDAYS_AND_TUESDAYS,
        days: usualWeeks([4, 2, 1]).flat(),
        countedWeeks: [4, 3, 2, 1].map(weekBefore),
        unavailable: {
          ...NEWLY_AWAY_MONDAYS_AND_TUESDAYS.unavailable,
          dates: [{ firstDate: weekBefore(3), lastDate: FRIDAY_THREE_WEEKS_AGO }],
        },
      },
      expected: { over: 0, day: 8, aim: 40, change: null },
    },
    {
      who: 'somebody is Unavailable on their usual day off this Week',
      person: member({
        target: 40,
        weeks: usualWeeks([2, 1]),
        away: [SATURDAY_THIS_WEEK, SATURDAY_THIS_WEEK],
      }),
      expected: { over: 0, day: 8, aim: 40, change: null },
    },
    {
      who: 'somebody was Unavailable Monday to Friday last Week',
      person: member({
        target: 40,
        weeks: [...usualWeeks([2]), []],
        away: [weekBefore(1), FRIDAY_LAST_WEEK],
      }),
      expected: { over: 0, day: 8, aim: 40, change: null },
    },
    {
      who: 'somebody whose Maximum Hours are their target is short',
      person: member({ target: 40, maximum: 40, weeks: [weekOf({ weeksAgo: 1, hours: [8, 8, 8, 8] })] }),
      expected: { over: -8, day: 8, aim: 40, change: null },
    },
    {
      who: 'somebody has less than half a day below their Maximum Hours',
      person: member({ target: 24, maximum: 26, weeks: [weekOf({ weeksAgo: 1, hours: [8, 8] })] }),
      expected: { over: -8, day: 8, aim: 26, change: { kind: 'longer_shifts', hours: 2 } },
    },
    {
      who: 'somebody short is away for three days of this Week and usually works four',
      person: member({
        target: 40,
        weeks: [weekOf({ weeksAgo: 1, hours: [8, 8, 8, 8] })],
        away: [THIS_WEEK, WEDNESDAY_THIS_WEEK],
      }),
      expected: { over: -8, day: 8, aim: 18, change: { kind: 'extra_shift', hours: 8 } },
    },
    {
      who: 'somebody has nothing yet in a part-built Draft Week',
      person: member({ target: 40, weeks: [...usualWeeks([2]), []], draft: [1] }),
      expected: { over: 0, day: 8, aim: 40, change: null },
    },
    {
      who: 'somebody has one Shift so far in a Draft Week',
      person: member({ target: 40, weeks: [...usualWeeks([2]), weekOf({ weeksAgo: 1, hours: [8] })], draft: [1] }),
      expected: { over: 0, day: 8, aim: 40, change: null },
    },
    {
      who: 'somebody is over in a Draft Week',
      person: member({
        target: 40,
        weeks: [...usualWeeks([2]), weekOf({ weeksAgo: 1, hours: TEN_HOUR_DAYS })],
        draft: [1],
      }),
      expected: { over: 10, day: 9, aim: 31, change: { kind: 'full_day_off', hours: -9 } },
    },
    {
      who: 'a day off owed has been given back in a Draft Week',
      person: member({
        target: 40,
        weeks: [
          ...usualWeeks([3]),
          weekOf({ weeksAgo: 2, hours: SIX_EIGHT_HOUR_DAYS }),
          weekOf({ weeksAgo: 1, hours: [8, 8, 8, 8] }),
        ],
        draft: [1],
      }),
      expected: { over: 0, day: 8, aim: 40, change: null },
    },
    {
      who: 'somebody on five days a Week is 8 hours short',
      person: member({ target: 48, weeks: usualWeeks([1]) }),
      expected: { over: -8, day: 8, aim: 56, change: { kind: 'longer_shifts', hours: 8 } },
    },
    {
      who: 'somebody on three days a Week is 8 hours short',
      person: member({
        target: 24,
        weeks: [weekOf({ weeksAgo: 2, hours: [8, 8, 8] }), weekOf({ weeksAgo: 1, hours: [8, 8] })],
      }),
      expected: { over: -8, day: 8, aim: 32, change: { kind: 'extra_shift', hours: 8 } },
    },
    {
      who: 'somebody who can only work Saturdays is short',
      person: SATURDAYS_ONLY,
      expected: { over: -16, day: 8, aim: 24, change: { kind: 'longer_shifts', hours: 8 } },
    },
    {
      who: 'catching up would pass their Maximum Hours',
      person: member({ target: 24, maximum: 28, weeks: [weekOf({ weeksAgo: 1, hours: [8, 8] })] }),
      expected: { over: -8, day: 8, aim: 28, change: { kind: 'extra_shift', hours: 4 } },
    },
  ])('when $who', ({ person, expected }) => {
    beforeEach(() => {
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('works out what they are over or short', () => {
      expect(hoursOf(balance)?.over).toBe(expected.over);
    });

    it('works out how long their day is', () => {
      expect(hoursOf(balance)?.day).toBe(expected.day);
    });

    it('works out the hours to aim for', () => {
      expect(hoursOf(balance)?.aim).toBe(expected.aim);
    });

    it('says what to change and by how much', () => {
      expect(hoursOf(balance)?.change).toEqual(expected.change);
    });
  });

  describe('when somebody has worked fewer than three days lately', () => {
    beforeEach(() => {
      const newStarter = member({ target: 24, weeks: [weekOf({ weeksAgo: 1, hours: [12, 12] })] });
      const chef = { ...member({ target: 22, weeks: [weekOf({ weeksAgo: 1, hours: [6, 7, 9] })] }), id: 'chef' };
      const porter = {
        ...member({ target: 30, weeks: [weekOf({ weeksAgo: 1, hours: [10, 10, 10] })] }),
        id: 'porter',
        usualRole: 'Kitchen Porter',
      };
      balance = timeBalanceOf({ member: newStarter, team: [newStarter, chef, porter], weekStart: THIS_WEEK });
    });

    it('takes the middle day of the people who share their Role', () => {
      expect(balance?.dayMinutes).toBe(7 * 60);
    });
  });

  describe('when somebody works six days a Week', () => {
    beforeEach(() => {
      const sixDays = member({ target: 48, weeks: [weekOf({ weeksAgo: 1, hours: [...fiveDays(8), 8] })] });
      balance = timeBalanceOf({ member: sixDays, team: [sixDays], weekStart: THIS_WEEK });
    });

    it('says their usual is six days', () => {
      expect(balance?.usualDays).toBe(6);
    });
  });

  describe('when most recent Weeks had Unavailable dates in them', () => {
    beforeEach(() => {
      const weeks = [usualWeeks([3]).flat(), ...[2, 1].map((weeksAgo) => weekOf({ weeksAgo, hours: [8, 8] }))];
      const person = member({ target: 40, weeks, away: [WEDNESDAY_TWO_WEEKS_AGO, FRIDAY_LAST_WEEK] });
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('takes their usual days from the Week without any', () => {
      expect(balance?.usualDays).toBe(5);
    });
  });

  describe('when most recent Weeks are Drafts', () => {
    beforeEach(() => {
      const weeks = [usualWeeks([3]).flat(), ...[2, 1].map((weeksAgo) => weekOf({ weeksAgo, hours: [8] }))];
      const person = member({ target: 40, weeks, draft: [2, 1] });
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('takes their usual days from the Week that is not', () => {
      expect(balance?.usualDays).toBe(5);
    });
  });

  describe('when every recent Week is a Draft', () => {
    beforeEach(() => {
      const person = member({ target: 40, weeks: usualWeeks([2, 1]), draft: [2, 1] });
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('takes their usual days from the Drafts', () => {
      expect(balance?.usualDays).toBe(5);
    });
  });

  describe.each([
    {
      when: 'they are Unavailable every day of every Week',
      unavailable: {
        dates: [],
        everyWeek: [{ days: unavailableDaysSchema.enum.every_day, startsAt: null, endsAt: null }],
      },
    },
    {
      when: 'they are Unavailable on every date of this Week',
      unavailable: { dates: [{ firstDate: THIS_WEEK, lastDate: SUNDAY_THIS_WEEK }], everyWeek: [] },
    },
  ])('when somebody has no free day because $when', ({ unavailable }) => {
    beforeEach(() => {
      const person = { ...member({ target: 40, weeks: usualWeeks([2, 1]) }), unavailable };
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('says nothing about them', () => {
      expect(balance).toBeNull();
    });
  });

  describe('when somebody is owed a half day of a day that is 8 h 15 min', () => {
    beforeEach(() => {
      const weeks = [usualWeeks([2]).flat(), weekOf({ weeksAgo: 1, hours: fiveDays(9.25) })];
      const person = member({ target: 40, weeks: [weekOf({ weeksAgo: 3, hours: fiveDays(8.25) }), ...weeks] });
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('rounds the half day to a quarter hour', () => {
      expect(balance?.change?.minutes).toBe(-4.25 * 60);
    });
  });

  describe('when the middle of their days is not on a quarter hour', () => {
    beforeEach(() => {
      const person = member({ target: 40, weeks: [weekOf({ weeksAgo: 1, hours: [8, 8, 8.25, 8.25] })] });
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('rounds their day to a quarter hour', () => {
      expect(balance?.dayMinutes).toBe(8.25 * 60);
    });
  });

  describe('when a day off leaves fewer usual days than their target less a day needs', () => {
    beforeEach(() => {
      const weeks = [4, 3, 2].map((weeksAgo) => weekOf({ weeksAgo, hours: [8, 8, 8, 8] }));
      const coverWeek = weekOf({ weeksAgo: 1, hours: [12, 12, 12, 12, 12, 12, 12] });
      const person = member({ target: 40, weeks: [...weeks, coverWeek] });
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('brings the hours down to those days', () => {
      expect(balance?.aimMinutes).toBe(24 * 60);
    });
  });

  describe.each([
    {
      works: 'Monday to Friday and once covered a Saturday, away Monday to Friday',
      weeks: [usualWeeks([3]).flat(), FRIDAY_SWAPPED_FOR_SATURDAY, usualWeeks([1]).flat()],
      away: { firstDate: THIS_WEEK, lastDate: FRIDAY_THIS_WEEK },
      credit: 5,
    },
    {
      works: 'Monday to Thursday and a fifth day that moves, away Friday to Sunday',
      weeks: A_FIFTH_DAY_THAT_MOVES,
      away: { firstDate: FRIDAY_THIS_WEEK, lastDate: SUNDAY_THIS_WEEK },
      credit: 1,
    },
    {
      works: 'Monday to Thursday and a fifth day that moves, away on Friday',
      weeks: A_FIFTH_DAY_THAT_MOVES,
      away: { firstDate: FRIDAY_THIS_WEEK, lastDate: FRIDAY_THIS_WEEK },
      credit: 0,
    },
    {
      works: 'Monday to Friday, away on Wednesday',
      weeks: usualWeeks([3, 2, 1]),
      away: { firstDate: WEDNESDAY_THIS_WEEK, lastDate: WEDNESDAY_THIS_WEEK },
      credit: 1,
    },
    {
      works: 'four days a Week spread over six, away for two of them',
      weeks: FOUR_DAYS_SPREAD_OVER_SIX,
      away: { firstDate: THIS_WEEK, lastDate: TUESDAY_THIS_WEEK },
      credit: 0,
    },
  ])('when somebody works $works', ({ weeks, away, credit }) => {
    beforeEach(() => {
      const usualDays = weeks.at(-1)?.length ?? 0;
      const person = member({ target: usualDays * 8, weeks, away: [away.firstDate, away.lastDate] });
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('takes a day off what to aim for, for each day they cannot fit', () => {
      expect(balance?.aimMinutes).toBe(((weeks.at(-1)?.length ?? 0) - credit) * 8 * 60);
    });
  });

  describe('when somebody worked elsewhere before this Department had a Rota', () => {
    beforeEach(() => {
      const elsewhereOnly = [8, 7, 6, 5, 4].map((weeksAgo) => weekOf({ weeksAgo, hours: [8, 8] }));
      const built = [usualWeeks([3, 2]).flat(), weekOf({ weeksAgo: 1, hours: SIX_EIGHT_HOUR_DAYS })];
      const person = {
        ...member({ target: 40, weeks: [...elsewhereOnly, ...built] }),
        countedWeeks: [3, 2, 1].map(weekBefore),
      };
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('takes their usual days from the Weeks this Department was built in', () => {
      expect(balance?.usualDays).toBe(5);
    });
  });

  describe('when somebody new has nobody in their Role to compare with', () => {
    beforeEach(() => {
      const newStarter = member({ target: 12, weeks: [weekOf({ weeksAgo: 1, hours: [12] })] });
      balance = timeBalanceOf({ member: newStarter, team: [newStarter], weekStart: THIS_WEEK });
    });

    it('takes a day to be 8 hours', () => {
      expect(balance?.dayMinutes).toBe(8 * 60);
    });
  });

  describe('when somebody has no Target Hours', () => {
    beforeEach(() => {
      const nia = member({ target: null, weeks: usualWeeks([1]) });
      balance = timeBalanceOf({ member: nia, team: [nia], weekStart: THIS_WEEK });
    });

    it('gives them no balance', () => {
      expect(balance).toBeNull();
    });
  });
});
