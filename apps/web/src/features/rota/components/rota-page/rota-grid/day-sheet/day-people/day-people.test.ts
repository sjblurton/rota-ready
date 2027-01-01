import type { StaffMember, StaffMemberWeekHours } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { notWorkingOnDay, type DayPerson } from './day-people';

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
    removed: [],
    isRemovedFromRota: false,
    elsewhere: [],
    unavailable: unavailable ? { allDay: unavailable === 'all', dates: [], everyWeek: [] } : null,
    hours,
  } satisfies DayPerson;
}

function names(people: DayPerson[]) {
  return people.map(({ staffMember }) => staffMember.name);
}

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
