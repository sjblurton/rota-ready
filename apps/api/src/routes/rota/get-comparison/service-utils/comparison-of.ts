import {
  addDays,
  localDateOf,
  minutesWorked,
  openingPeriodsOn,
  shiftEndsAt,
  weekDays,
  type ComparedStaffMember,
  type ComparedWeek,
  type Comparison,
  type DepartmentClose,
  type UnavailableDate,
  type WeekendDayState,
} from '@rota-ready/shared';
import { RotaStatus } from '#src/generated/prisma/client.js';

const WEEKS_COMPARED = 4;
const DAYS_IN_WEEK = 7;
const SATURDAY = 5;
const SUNDAY = 6;

type WeeksComparedArguments = { weekStart: string; firstOnRecord: string | null };

export function weeksCompared({ weekStart, firstOnRecord }: WeeksComparedArguments) {
  const weekStarts = Array.from({ length: WEEKS_COMPARED }, (_, index) =>
    addDays(weekStart, -DAYS_IN_WEEK * (WEEKS_COMPARED - 1 - index)),
  );
  return weekStarts.filter((each) => each === weekStart || (firstOnRecord !== null && each >= firstOnRecord));
}

interface CountedShift {
  staffMemberId: string;
  departmentId: string;
  startsAt: Date;
  endsAt: Date;
  untilClose: boolean;
}

function lastClosingTimeOn(date: string, close: DepartmentClose): Date | null {
  const closingTimes = openingPeriodsOn(date, close).map(({ opensAt, closesAt }) =>
    shiftEndsAt({ localDate: date, startTime: opensAt, endTime: closesAt, timeZone: close.timeZone }),
  );
  return closingTimes.toSorted((a, b) => b.getTime() - a.getTime())[0] ?? null;
}

function isLate({ startsAt, endsAt, untilClose }: CountedShift, close: DepartmentClose | undefined) {
  if (untilClose) {
    return true;
  }
  const closesAt = close && lastClosingTimeOn(localDateOf(startsAt, close.timeZone), close);
  return !!closesAt && endsAt >= closesAt;
}

interface ComparedRota {
  weekStart: string;
  status: RotaStatus | null;
  staffMemberIds: string[];
}

interface StaffMemberToCompare {
  id: string;
  name: string;
  unavailableDates: UnavailableDate[];
}

type ComparisonOfArguments = {
  departmentId: string;
  departments: { id: string; name: string }[];
  weekStarts: string[];
  rotas: ComparedRota[];
  staff: StaffMemberToCompare[];
  shifts: CountedShift[];
  closes: Map<string, DepartmentClose>;
  firstWeeksOnRota: Map<string, string>;
  timeZone: string;
  today: string;
};

function isUnavailableOn(date: string, unavailableDates: UnavailableDate[]) {
  return unavailableDates.some(({ firstDate, lastDate }) => firstDate <= date && date <= lastDate);
}

function unavailableIn(weekStarts: string[], unavailableDates: UnavailableDate[]) {
  const daysPerWeek = weekStarts.map(
    (weekStart) => weekDays(weekStart).filter((date) => isUnavailableOn(date, unavailableDates)).length,
  );
  return {
    unavailableWeeks: daysPerWeek.filter((days) => days === DAYS_IN_WEEK).length,
    unavailableDays: daysPerWeek.filter((days) => days < DAYS_IN_WEEK).reduce((total, days) => total + days, 0),
  };
}

function rowOf(staffMember: StaffMemberToCompare, compared: ComparisonOfArguments): ComparedStaffMember {
  const { departmentId, departments, weekStarts, rotas, closes, firstWeeksOnRota, timeZone, today } = compared;
  const shifts = compared.shifts.filter(({ staffMemberId }) => staffMemberId === staffMember.id);
  const workedDates = new Set(shifts.map(({ startsAt }) => localDateOf(startsAt, timeZone)));
  const isOnRota = (weekStart: string) =>
    rotas.some((rota) => rota.weekStart === weekStart && rota.staffMemberIds.includes(staffMember.id)) ||
    weekDays(weekStart).some((date) => workedDates.has(date));

  function stateOn(weekStart: string, day: number): WeekendDayState {
    const date = addDays(weekStart, day);
    if (workedDates.has(date)) {
      return date < today ? 'worked' : 'planned';
    }
    if (!isOnRota(weekStart)) {
      return 'not_on_rota';
    }
    return isUnavailableOn(date, staffMember.unavailableDates) ? 'unavailable' : 'off';
  }

  const firstOnRota = firstWeeksOnRota.get(staffMember.id);
  const firstWeekShown = weekStarts[0];
  const worksIn = new Set(shifts.map((shift) => shift.departmentId));
  const hasSeveralDepartments = departments.length > 1;
  return {
    staffMemberId: staffMember.id,
    name: staffMember.name,
    workedMinutes: minutesWorked(shifts),
    lateShifts: shifts.filter((shift) => isLate(shift, closes.get(shift.departmentId))).length,
    weekends: weekStarts.map((weekStart) => ({
      saturday: stateOn(weekStart, SATURDAY),
      sunday: stateOn(weekStart, SUNDAY),
    })),
    ...unavailableIn(weekStarts, staffMember.unavailableDates),
    firstOnRota: firstOnRota && firstWeekShown && firstOnRota > firstWeekShown ? firstOnRota : null,
    otherDepartments: departments
      .filter(({ id }) => hasSeveralDepartments && id !== departmentId && worksIn.has(id))
      .map(({ name }) => name),
  };
}

export function comparisonOf(compared: ComparisonOfArguments): Comparison {
  const weeks: ComparedWeek[] = compared.weekStarts.map((weekStart) => ({
    weekStart,
    isDraft: compared.rotas.find((rota) => rota.weekStart === weekStart)?.status !== RotaStatus.published,
  }));
  return { weeks, staff: compared.staff.map((staffMember) => rowOf(staffMember, compared)) };
}
