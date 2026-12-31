import { beforeEach, describe, expect, it } from 'vitest';
import { unavailableDaysSchema } from '../staff/unavailable-every-week.js';
import { addDays } from '../time/week.js';
import { timeBalanceOf, type StaffMemberTime, type TimeBalance, type WorkedDay } from './time-balance.js';

const THIS_WEEK = '2027-03-08';
const MONDAY_TO_FRIDAY = [0, 1, 2, 3, 4];
const SATURDAY = 5;
const SUNDAY = 6;

const weekBefore = (weeksAgo: number) => addDays(THIS_WEEK, -7 * weeksAgo);

const SATURDAY_LAST_WEEK = addDays(weekBefore(1), SATURDAY);
const SUNDAY_LAST_WEEK = addDays(weekBefore(1), SUNDAY);
const SATURDAY_THIS_WEEK = addDays(THIS_WEEK, SATURDAY);
const WEDNESDAY_THIS_WEEK = addDays(THIS_WEEK, 2);
const FRIDAY_LAST_WEEK = addDays(weekBefore(1), 4);

type WeekOfArguments = { weeksAgo: number; hours: number[]; from?: number };

function weekOf({ weeksAgo, hours, from = 0 }: WeekOfArguments): WorkedDay[] {
  return hours.map((each, day) => ({ date: addDays(weekBefore(weeksAgo), from + day), minutes: each * 60 }));
}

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
    change: balance.change?.kind ?? null,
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

describe('timeBalanceOf', () => {
  let balance: TimeBalance | null;

  describe.each([
    {
      who: 'John, on a target of 40, worked 50 hours last Week',
      person: JOHN,
      expected: { over: 10, day: 8, aim: 32, change: 'full_day_off' },
    },
    {
      who: 'somebody on 4-hour Shifts is 4 hours over',
      person: FOUR_HOUR_SHIFTS,
      expected: { over: 4, day: 4, aim: 12, change: 'full_day_off' },
    },
    {
      who: 'Sam, who only works Saturdays, covered a Sunday',
      person: SAM,
      expected: { over: 8, day: 8, aim: 0, change: 'full_day_off' },
    },
    {
      who: 'somebody is 5 hours over',
      person: member({ target: 40, weeks: [...usualWeeks([2]), weekOf({ weeksAgo: 1, hours: [9, 9, 9, 9, 9] })] }),
      expected: { over: 5, day: 8.5, aim: 35.75, change: 'half_day' },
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
      expected: { over: 6, day: 8, aim: 36, change: 'half_day' },
    },
    {
      who: 'two weeks of sickness cover are only just done',
      person: member({ target: 40, weeks: [...usualWeeks([4, 3]), ...coverWeeks([2, 1])] }),
      expected: { over: 32, day: 8, aim: 32, change: 'full_day_off' },
    },
    {
      who: 'the sickness cover is over a month old and fading',
      person: member({ target: 40, weeks: [...SICKNESS_COVER, ...usualWeeks([4, 3, 2, 1])] }),
      expected: { over: 22.4, day: 8, aim: 32, change: 'full_day_off' },
    },
    {
      who: 'two of the four days owed for sickness cover have been given back',
      person: member({
        target: 40,
        weeks: [...coverWeeks([4, 3]), ...[2, 1].map((weeksAgo) => weekOf({ weeksAgo, hours: [8, 8, 8, 8] }))],
      }),
      expected: { over: 16, day: 8, aim: 32, change: 'full_day_off' },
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
      who: 'somebody was Unavailable last Week on their usual day off',
      person: member({
        target: 40,
        weeks: usualWeeks([2, 1]),
        away: [SATURDAY_LAST_WEEK, SATURDAY_LAST_WEEK],
      }),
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
      expected: { over: -8, day: 8, aim: 26, change: 'longer_shifts' },
    },
    {
      who: 'somebody short is away for three days of this Week and usually works four',
      person: member({
        target: 40,
        weeks: [weekOf({ weeksAgo: 1, hours: [8, 8, 8, 8] })],
        away: [THIS_WEEK, WEDNESDAY_THIS_WEEK],
      }),
      expected: { over: -8, day: 8, aim: 18, change: 'longer_shifts' },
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
      expected: { over: 10, day: 9, aim: 31, change: 'full_day_off' },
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
      expected: { over: -8, day: 8, aim: 56, change: 'longer_shifts' },
    },
    {
      who: 'somebody on three days a Week is 8 hours short',
      person: member({
        target: 24,
        weeks: [weekOf({ weeksAgo: 2, hours: [8, 8, 8] }), weekOf({ weeksAgo: 1, hours: [8, 8] })],
      }),
      expected: { over: -8, day: 8, aim: 32, change: 'extra_shift' },
    },
    {
      who: 'somebody who can only work Saturdays is short',
      person: SATURDAYS_ONLY,
      expected: { over: -16, day: 8, aim: 24, change: 'longer_shifts' },
    },
    {
      who: 'catching up would pass their Maximum Hours',
      person: member({ target: 24, maximum: 28, weeks: [weekOf({ weeksAgo: 1, hours: [8, 8] })] }),
      expected: { over: -8, day: 8, aim: 28, change: 'extra_shift' },
    },
  ])('when $who', ({ person, expected }) => {
    beforeEach(() => {
      balance = timeBalanceOf({ member: person, team: [person], weekStart: THIS_WEEK });
    });

    it('works out what they are over or short, their day and the hours to aim for', () => {
      expect(hoursOf(balance)).toEqual(expected);
    });
  });

  describe('when somebody has worked fewer than three days lately', () => {
    beforeEach(() => {
      const newStarter = member({ target: 12, weeks: [weekOf({ weeksAgo: 1, hours: [12] })] });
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
