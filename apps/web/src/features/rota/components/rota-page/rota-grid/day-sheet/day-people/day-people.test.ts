import type { StaffMember, StaffMemberWeekHours } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { maximumMarkOf, notWorkingOnDay, workingOnDay, type DayPerson } from './day-people';

type PersonArguments = {
  name: string;
  worked?: number;
  target?: number | null;
  maximum?: number | null;
  unavailable?: 'part' | 'all';
  shiftStartsAt?: string;
  shiftStartsAtAlso?: string;
};

function person({
  name,
  worked = 0,
  target = 1200,
  maximum = null,
  unavailable,
  shiftStartsAt,
  shiftStartsAtAlso,
}: PersonArguments) {
  const hours: StaffMemberWeekHours = {
    staffMemberId: name,
    workedMinutes: worked,
    targetMinutes: target,
    maximumMinutes: maximum,
  };
  return {
    staffMember: { id: name, name } as StaffMember,
    shifts: [shiftStartsAt, shiftStartsAtAlso].flatMap((startsAt) =>
      startsAt ? [{ shift: { startsAt } as DayPerson['shifts'][number]['shift'], times: startsAt }] : [],
    ),
    unavailable: unavailable ? { allDay: unavailable === 'all', dates: [], everyWeek: [] } : null,
    hours,
  } satisfies DayPerson;
}

function names(people: DayPerson[]) {
  return people.map(({ staffMember }) => staffMember.name);
}

describe('workingOnDay', () => {
  let working: ReturnType<typeof workingOnDay>;

  beforeEach(() => {
    working = workingOnDay([
      person({ name: 'Late', shiftStartsAt: '2027-01-02T17:00:00.000Z' }),
      person({ name: 'Free' }),
      person({ name: 'Early', shiftStartsAt: '2027-01-02T11:00:00.000Z' }),
    ]);
  });

  it('lists only people with a Shift, by start time', () => {
    expect(names(working)).toEqual(['Early', 'Late']);
  });
});

describe('workingOnDay with a split Shift', () => {
  let working: ReturnType<typeof workingOnDay>;

  beforeEach(() => {
    working = workingOnDay([
      person({ name: 'Between', shiftStartsAt: '2027-01-02T12:00:00.000Z' }),
      person({
        name: 'Split',
        shiftStartsAt: '2027-01-02T17:00:00.000Z',
        shiftStartsAtAlso: '2027-01-02T09:00:00.000Z',
      }),
    ]);
  });

  it('lists the person once, by their first Shift', () => {
    expect(names(working)).toEqual(['Split', 'Between']);
  });

  it('keeps both of their Shifts, in start order', () => {
    expect(working[0]?.shifts.map(({ times }) => times)).toEqual([
      '2027-01-02T09:00:00.000Z',
      '2027-01-02T17:00:00.000Z',
    ]);
  });
});

describe('notWorkingOnDay', () => {
  let notWorking: DayPerson[];

  describe('when people are free, partly Unavailable and Unavailable all day', () => {
    beforeEach(() => {
      notWorking = notWorkingOnDay([
        person({ name: 'Off all day', worked: 0, unavailable: 'all' }),
        person({ name: 'Part, far below', worked: 0, unavailable: 'part' }),
        person({ name: 'Free, near target', worked: 1000 }),
        person({ name: 'Free, far below', worked: 100 }),
        person({ name: 'Working', shiftStartsAt: '2027-01-02T11:00:00.000Z' }),
      ]);
    });

    it('puts free people first, furthest below target first, then partly, then all day', () => {
      expect(names(notWorking)).toEqual(['Free, far below', 'Free, near target', 'Part, far below', 'Off all day']);
    });
  });

  describe('when someone has no target', () => {
    beforeEach(() => {
      notWorking = notWorkingOnDay([
        person({ name: 'No target', target: null }),
        person({ name: 'Zed', worked: 100 }),
        person({ name: 'Amy', worked: 100 }),
      ]);
    });

    it('lists them after people with a target, and ties by name', () => {
      expect(names(notWorking)).toEqual(['Amy', 'Zed', 'No target']);
    });
  });
});

function hoursOf(worked: number, maximum: number | null): StaffMemberWeekHours {
  return { staffMemberId: 'a', workedMinutes: worked, targetMinutes: null, maximumMinutes: maximum };
}

describe('maximumMarkOf', () => {
  it('marks nothing below the maximum', () => {
    expect(maximumMarkOf(hoursOf(100, 200))).toBeNull();
  });

  it('marks nothing without a maximum', () => {
    expect(maximumMarkOf(hoursOf(100, null))).toBeNull();
  });

  it('marks someone exactly at it', () => {
    expect(maximumMarkOf(hoursOf(200, 200))).toEqual({ kind: 'at' });
  });

  it('marks someone over it, by how much', () => {
    expect(maximumMarkOf(hoursOf(250, 200))).toEqual({ kind: 'over', overMinutes: 50 });
  });
});
