import type { StaffMember, StaffMemberWeekHours } from '@rota-ready/shared';
import type { ShiftInCell } from '../../shift-layout/shift-layout';
import type { UnavailableDay } from '../../unavailable-on-rota/unavailable-on-rota';

export interface DayPerson {
  staffMember: StaffMember;
  shifts: ShiftInCell[];
  unavailable: UnavailableDay | null;
  hours: StaffMemberWeekHours | undefined;
}

function byStartsAt(a: ShiftInCell, b: ShiftInCell) {
  return a.shift.startsAt.localeCompare(b.shift.startsAt);
}

export function workingOnDay(people: DayPerson[]): DayPerson[] {
  return people
    .flatMap((person) => {
      const [first, ...rest] = person.shifts.toSorted(byStartsAt);
      return first ? [{ person: { ...person, shifts: [first, ...rest] }, first }] : [];
    })
    .toSorted((a, b) => byStartsAt(a.first, b.first))
    .map(({ person }) => person);
}

function unavailableRank({ unavailable }: DayPerson) {
  if (!unavailable) {
    return 0;
  }
  return unavailable.allDay ? 2 : 1;
}

function minutesBelowTarget({ hours }: DayPerson) {
  if (hours === undefined || hours.targetMinutes === null) {
    return -Infinity;
  }
  return hours.targetMinutes - hours.workedMinutes;
}

function byFreeThenFurthestBelowTarget(a: DayPerson, b: DayPerson) {
  const rankDifference = unavailableRank(a) - unavailableRank(b);
  if (rankDifference !== 0) {
    return rankDifference;
  }
  const belowDifference = minutesBelowTarget(b) - minutesBelowTarget(a);
  if (belowDifference !== 0 && !Number.isNaN(belowDifference)) {
    return belowDifference;
  }
  return a.staffMember.name.localeCompare(b.staffMember.name);
}

export function notWorkingOnDay(people: DayPerson[]): DayPerson[] {
  return people.filter(({ shifts }) => shifts.length === 0).toSorted(byFreeThenFurthestBelowTarget);
}

export type MaximumMark = { kind: 'at' } | { kind: 'over'; overMinutes: number };

export function maximumMarkOf(hours: StaffMemberWeekHours | undefined): MaximumMark | null {
  if (!hours || hours.maximumMinutes === null || hours.workedMinutes < hours.maximumMinutes) {
    return null;
  }
  if (hours.workedMinutes === hours.maximumMinutes) {
    return { kind: 'at' };
  }
  return { kind: 'over', overMinutes: hours.workedMinutes - hours.maximumMinutes };
}
