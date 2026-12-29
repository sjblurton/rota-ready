import {
  addDays,
  localDateOf,
  minutesWorked,
  openingPeriodsOn,
  shiftEndsAt,
  unavailableOn,
  weekDays,
  type ComparedStaffMember,
  type ComparedWeek,
  type Comparison,
  type DepartmentClose,
  type StaffMemberUnavailable,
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

export function isLate({ startsAt, endsAt, untilClose }: CountedShift, close: DepartmentClose | undefined) {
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
  unavailable: StaffMemberUnavailable;
}

type ComparisonOfArguments = {
  departmentId: string;
  departments: { id: string; name: string }[];
  weekStarts: string[];
  rotas: ComparedRota[];
  staff: StaffMemberToCompare[];
  shifts: CountedShift[];
  rows: { staffMemberId: string; weekStart: string }[];
  closes: Map<string, DepartmentClose>;
  firstWeeksOnRota: Map<string, string>;
  timeZone: string;
  today: string;
};

function dateOffIn(weekStarts: string[], { dates }: StaffMemberUnavailable) {
  const daysPerWeek = weekStarts.map(
    (weekStart) => weekDays(weekStart).filter((date) => unavailableOn(date, { dates, everyWeek: [] })).length,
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
  const rowWeeks = new Set(
    compared.rows.filter(({ staffMemberId }) => staffMemberId === staffMember.id).map(({ weekStart }) => weekStart),
  );
  const isOnRota = (weekStart: string) =>
    rowWeeks.has(weekStart) ||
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
    return unavailableOn(date, staffMember.unavailable)?.allDay ? 'unavailable' : 'off';
  }

  const [firstWeekShown = ''] = weekStarts;
  const wasOnARotaBefore = (firstWeeksOnRota.get(staffMember.id) ?? firstWeekShown) < firstWeekShown;
  const firstWeekWithSquares = weekStarts.find(isOnRota);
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
    ...dateOffIn(weekStarts, staffMember.unavailable),
    firstOnRota:
      !wasOnARotaBefore && firstWeekWithSquares && firstWeekWithSquares > firstWeekShown ? firstWeekWithSquares : null,
    otherDepartments: departments
      .filter(({ id }) => hasSeveralDepartments && id !== departmentId && worksIn.has(id))
      .map(({ name }) => name),
  };
}

function comparedWeekOf(weekStart: string, { weekStarts, rotas }: ComparisonOfArguments): ComparedWeek {
  const status = rotas.find((rota) => rota.weekStart === weekStart)?.status;
  const isOnScreen = weekStart === weekStarts.at(-1);
  return { weekStart, isDraft: status === RotaStatus.draft || (isOnScreen && status !== RotaStatus.published) };
}

export function comparisonOf(compared: ComparisonOfArguments): Comparison {
  const weeks = compared.weekStarts.map((weekStart) => comparedWeekOf(weekStart, compared));
  return { weeks, staff: compared.staff.map((staffMember) => rowOf(staffMember, compared)) };
}
