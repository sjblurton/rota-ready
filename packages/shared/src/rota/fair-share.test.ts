import { beforeEach, describe, expect, it } from 'vitest';
import { unavailableDaysSchema, type UnavailableDays } from '../staff/unavailable-every-week.js';
import { addDays, weekStartOfDate } from '../time/week.js';
import { fairSharesOf, type FairShare, type SharedDay, type StaffMemberSharing } from './fair-share.js';

const THIS_WEEK = '2027-03-08';
const MONDAY = 0;
const TUESDAY = 1;
const SATURDAY = 5;
const SUNDAY = 6;

const weekBefore = (weeksAgo: number) => addDays(THIS_WEEK, -7 * weeksAgo);

type WorkedArguments = { weeksAgo: number[]; day: number; isLate?: boolean };

const worked = ({ weeksAgo, day, isLate = false }: WorkedArguments): SharedDay[] =>
  weeksAgo.map((each) => ({ date: addDays(weekBefore(each), day), minutes: 8 * 60, isLate }));

type MemberArguments = {
  id: string;
  target?: number | null;
  role?: string;
  days?: SharedDay[];
  weeksOnRota?: number[];
  away?: number;
  everyWeek?: UnavailableDays[];
};

function member({
  id,
  target = 40,
  role = 'Chef',
  days = [],
  weeksOnRota = [3, 2, 1],
  away,
  everyWeek = [],
}: MemberArguments): StaffMemberSharing {
  const onMonday = weeksOnRota.flatMap((each) =>
    days.some(({ date }) => weekStartOfDate(date) === weekBefore(each))
      ? []
      : worked({ weeksAgo: [each], day: MONDAY }),
  );
  return {
    id,
    roles: [role],
    targetMinutes: target === null ? null : target * 60,
    days: [...days, ...onMonday.filter(({ date }) => weekStartOfDate(date) !== (away && weekBefore(away)))],
    countedWeeks: weeksOnRota.filter((each) => each !== away).map(weekBefore),
    unavailable: {
      dates: away === undefined ? [] : [{ firstDate: weekBefore(away), lastDate: addDays(weekBefore(away), SUNDAY) }],
      everyWeek: everyWeek.map((each) => ({ days: each, startsAt: null, endsAt: null })),
    },
  };
}

const EVERY_SATURDAY = worked({ weeksAgo: [3, 2, 1], day: SATURDAY });

const saturdaysOf = (team: StaffMemberSharing[]) =>
  Object.fromEntries(
    [...fairSharesOf({ team, weekStart: THIS_WEEK })].flatMap(([id, shares]) =>
      shares
        .filter(({ kind }) => kind === 'saturday')
        .map(({ isOver }: FairShare) => [id, isOver ? 'over' : 'due'] as const),
    ),
  );

describe('fairSharesOf', () => {
  describe.each([
    {
      situation: 'one of two worked every recent Saturday',
      team: [member({ id: 'sam', days: EVERY_SATURDAY }), member({ id: 'kim' })],
      expected: { sam: 'over', kim: 'due' },
    },
    {
      situation: 'one worked every recent Saturday and the other two of them',
      team: [
        member({ id: 'sam', days: EVERY_SATURDAY }),
        member({ id: 'kim', days: worked({ weeksAgo: [2, 1], day: SATURDAY }) }),
      ],
      expected: { sam: 'over', kim: 'due' },
    },
    {
      situation: 'two on the same hours took turns',
      team: [
        member({ id: 'sam', days: worked({ weeksAgo: [3, 1], day: SATURDAY }) }),
        member({ id: 'kim', days: worked({ weeksAgo: [2], day: SATURDAY }) }),
      ],
      expected: {},
    },
    {
      situation: 'somebody on 40 hours and somebody on 16 both worked every one',
      team: [
        member({ id: 'sam', target: 40, days: EVERY_SATURDAY }),
        member({ id: 'kim', target: 16, days: EVERY_SATURDAY }),
      ],
      expected: { sam: 'due', kim: 'over' },
    },
    {
      situation: 'somebody on 40 hours worked two and somebody on 16 worked one',
      team: [
        member({ id: 'sam', target: 40, days: worked({ weeksAgo: [3, 2], day: SATURDAY }) }),
        member({ id: 'kim', target: 16, days: worked({ weeksAgo: [1], day: SATURDAY }) }),
      ],
      expected: {},
    },
    {
      situation: 'nobody has a target and one worked more hours',
      team: [
        member({ id: 'sam', target: null, days: [...EVERY_SATURDAY, ...worked({ weeksAgo: [3, 2, 1], day: 1 })] }),
        member({ id: 'kim', target: null }),
      ],
      expected: { sam: 'over', kim: 'due' },
    },
    {
      situation: 'the only others with their Role can never do one',
      team: [
        member({ id: 'sam', days: EVERY_SATURDAY }),
        member({ id: 'kim', everyWeek: [unavailableDaysSchema.enum.saturday] }),
      ],
      expected: {},
    },
    {
      situation: 'nobody else has their Role',
      team: [member({ id: 'sam', days: EVERY_SATURDAY }), member({ id: 'kim', role: 'Bar Staff' })],
      expected: {},
    },
    {
      situation: 'somebody can only work Saturdays',
      team: [
        member({
          id: 'sam',
          days: EVERY_SATURDAY,
          everyWeek: [unavailableDaysSchema.enum.monday_to_friday, unavailableDaysSchema.enum.sunday],
        }),
        member({ id: 'kim' }),
        member({ id: 'jo' }),
      ],
      expected: {},
    },
    {
      situation: 'somebody was away one of the Weeks',
      team: [
        member({ id: 'sam', days: worked({ weeksAgo: [3, 1], day: SATURDAY }) }),
        member({ id: 'kim', days: worked({ weeksAgo: [2], day: SATURDAY }), away: 3 }),
      ],
      expected: {},
    },
    {
      situation: 'somebody joined last Week',
      team: [
        member({ id: 'sam', days: worked({ weeksAgo: [3, 2], day: SATURDAY }) }),
        member({ id: 'kim', days: worked({ weeksAgo: [1], day: SATURDAY }), weeksOnRota: [1] }),
      ],
      expected: {},
    },
  ])('when $situation', ({ team, expected }) => {
    let saturdays: Record<string, string>;

    beforeEach(() => {
      saturdays = saturdaysOf(team);
    });

    it('says who is over and who is due a Saturday', () => {
      expect(saturdays).toEqual(expected);
    });
  });

  describe('when one Chef worked every recent Sunday', () => {
    let shares: FairShare[] | undefined;

    beforeEach(() => {
      const team = [member({ id: 'sam', days: worked({ weeksAgo: [3, 2, 1], day: SUNDAY }) }), member({ id: 'kim' })];
      shares = fairSharesOf({ team, weekStart: THIS_WEEK }).get('sam');
    });

    it('counts them against their share', () => {
      expect(shares).toEqual([{ kind: 'sunday', isOver: true, worked: 3, weeks: 3, fairly: 1.5 }]);
    });
  });

  describe('when the only other Chef is Unavailable every evening', () => {
    let shares: Map<string, FairShare[]>;

    beforeEach(() => {
      const evenings = { days: unavailableDaysSchema.enum.every_day, startsAt: '18:00', endsAt: null };
      const sam = member({ id: 'sam', days: worked({ weeksAgo: [3, 2, 1], day: TUESDAY, isLate: true }) });
      const kim = { ...member({ id: 'kim' }), unavailable: { dates: [], everyWeek: [evenings] } };
      shares = fairSharesOf({ team: [sam, kim], weekStart: THIS_WEEK });
    });

    it('shares no Late Shifts', () => {
      expect(shares.size).toBe(0);
    });
  });

  describe('when one Chef worked one more Late Shift than the other', () => {
    let shares: Map<string, FairShare[]>;

    beforeEach(() => {
      const sam = member({ id: 'sam', days: worked({ weeksAgo: [3, 2], day: TUESDAY, isLate: true }) });
      const kim = member({ id: 'kim', days: worked({ weeksAgo: [1], day: TUESDAY, isLate: true }) });
      shares = fairSharesOf({ team: [sam, kim], weekStart: THIS_WEEK });
    });

    it('shares no Late Shifts', () => {
      expect(shares.size).toBe(0);
    });
  });

  describe('when one Chef worked all the Late Shifts', () => {
    let shares: Map<string, FairShare[]>;

    beforeEach(() => {
      const lates = [MONDAY, TUESDAY].flatMap((day) => worked({ weeksAgo: [3, 2, 1], day, isLate: true }));
      shares = fairSharesOf({
        team: [member({ id: 'sam', target: 30, days: lates }), member({ id: 'kim', target: 30 })],
        weekStart: THIS_WEEK,
      });
    });

    it('says they are over their share', () => {
      expect(shares.get('sam')).toEqual([{ kind: 'late', isOver: true, worked: 6, weeks: 3, fairly: 3 }]);
    });

    it('says the other is due one', () => {
      expect(shares.get('kim')).toEqual([{ kind: 'late', isOver: false, worked: 0, weeks: 3, fairly: 3 }]);
    });
  });
});
