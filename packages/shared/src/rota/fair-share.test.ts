import { beforeEach, describe, expect, it } from 'vitest';
import { unavailableDaysSchema, type UnavailableDays } from '../staff/unavailable-every-week.js';
import { addDays, weekStartOfDate } from '../time/week.js';
import type { DepartmentClose } from './shift-times.js';
import { fairSharesOf, shareKind, type FairShare, type SharedDay, type StaffMemberSharing } from './fair-share.js';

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

const OPEN_EVERY_DAY: DepartmentClose = {
  timeZone: 'Europe/London',
  periods: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, opensAt: '12:00', closesAt: '22:00' })),
  specialDays: [],
  closeDownMinutes: 30,
};

const closedOn = (date: string): DepartmentClose => ({ ...OPEN_EVERY_DAY, specialDays: [{ date, periods: [] }] });

const sharesOf = (team: StaffMemberSharing[], departmentClose = OPEN_EVERY_DAY) =>
  fairSharesOf({ team, weekStart: THIS_WEEK, departmentClose });

const saturdaysOf = (team: StaffMemberSharing[], departmentClose?: DepartmentClose) =>
  Object.fromEntries(
    [...sharesOf(team, departmentClose)].flatMap(([id, shares]) =>
      shares
        .filter(({ kind }) => kind === shareKind.saturday)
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
      situation: 'nobody has a target, both worked every one and one worked more hours',
      team: [
        member({
          id: 'sam',
          target: null,
          days: [...EVERY_SATURDAY, ...worked({ weeksAgo: [3, 2, 1], day: TUESDAY })],
        }),
        member({ id: 'kim', target: null, days: EVERY_SATURDAY }),
      ],
      expected: { sam: 'due', kim: 'over' },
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
      team: [member({ id: 'sam', days: worked({ weeksAgo: [3, 2], day: SATURDAY }) }), member({ id: 'kim', away: 3 })],
      expected: {},
    },
    {
      situation: 'somebody joined last Week',
      team: [
        member({ id: 'sam', days: worked({ weeksAgo: [3, 2], day: SATURDAY }) }),
        member({ id: 'kim', weeksOnRota: [1] }),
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
      shares = sharesOf(team).get('sam');
    });

    it('counts them against their share', () => {
      expect(shares).toEqual([{ kind: 'sunday', isOver: true, worked: 3, weeks: 3, fairly: 1.5 }]);
    });
  });

  describe('when the Department was closed one Saturday and one Chef worked both it opened', () => {
    let saturdays: Record<string, string>;

    beforeEach(() => {
      const sam = member({ id: 'sam', days: worked({ weeksAgo: [3, 1], day: SATURDAY }) });
      const closedSaturday = addDays(weekBefore(2), SATURDAY);
      saturdays = saturdaysOf([sam, member({ id: 'kim', target: 16 })], closedOn(closedSaturday));
    });

    it('counts them as having worked every one', () => {
      expect(saturdays).toEqual({ sam: 'over', kim: 'due' });
    });
  });

  describe('when the Department is closed this Saturday', () => {
    let saturdays: Record<string, string>;

    beforeEach(() => {
      const team = [member({ id: 'sam', days: EVERY_SATURDAY }), member({ id: 'kim' })];
      const closedSaturday = addDays(THIS_WEEK, SATURDAY);
      saturdays = saturdaysOf(team, closedOn(closedSaturday));
    });

    it('says nothing about it', () => {
      expect(saturdays).toEqual({});
    });
  });

  describe.each([
    { window: '17:00 to 23:30', startsAt: '17:00', endsAt: '23:30', expected: [] },
    { window: '18:00 onwards', startsAt: '18:00', endsAt: null, expected: [] },
    { window: '22:00, the closing time, onwards', startsAt: '22:00', endsAt: null, expected: [] },
    { window: '22:30, after closing, onwards', startsAt: '22:30', endsAt: null, expected: ['sam', 'kim'] },
    { window: '09:00 to 17:00', startsAt: '09:00', endsAt: '17:00', expected: ['sam', 'kim'] },
  ])('when the only other Chef is Unavailable every day from $window', ({ startsAt, endsAt, expected }) => {
    let shares: Map<string, FairShare[]>;

    beforeEach(() => {
      const everyDay = { days: unavailableDaysSchema.enum.every_day, startsAt, endsAt };
      const sam = member({ id: 'sam', days: worked({ weeksAgo: [3, 2, 1], day: TUESDAY, isLate: true }) });
      const kim = { ...member({ id: 'kim' }), unavailable: { dates: [], everyWeek: [everyDay] } };
      shares = sharesOf([sam, kim]);
    });

    it('shares Late Shifts only if they can work one', () => {
      expect([...shares.keys()]).toEqual(expected);
    });
  });

  describe('when one Chef worked one more Late Shift than the other', () => {
    let shares: Map<string, FairShare[]>;

    beforeEach(() => {
      const sam = member({ id: 'sam', days: worked({ weeksAgo: [3, 2], day: TUESDAY, isLate: true }) });
      const kim = member({ id: 'kim', days: worked({ weeksAgo: [1], day: TUESDAY, isLate: true }) });
      shares = sharesOf([sam, kim]);
    });

    it('shares no Late Shifts', () => {
      expect(shares.size).toBe(0);
    });
  });

  describe('when one Chef worked all the Late Shifts', () => {
    let shares: Map<string, FairShare[]>;

    beforeEach(() => {
      const lates = [MONDAY, TUESDAY].flatMap((day) => worked({ weeksAgo: [3, 2, 1], day, isLate: true }));
      shares = sharesOf([member({ id: 'sam', target: 30, days: lates }), member({ id: 'kim', target: 30 })]);
    });

    it('says they are over their share', () => {
      expect(shares.get('sam')).toEqual([{ kind: 'late', isOver: true, worked: 6, weeks: 3, fairly: 3 }]);
    });

    it('says the other is due one', () => {
      expect(shares.get('kim')).toEqual([{ kind: 'late', isOver: false, worked: 0, weeks: 3, fairly: 3 }]);
    });
  });
});
