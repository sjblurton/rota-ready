import {
  closedDayIn,
  hasShiftStarted,
  localDateOf,
  shiftEndsAt,
  shiftTimesIssue,
  unavailableClashesOf,
  validationMessage,
  wallClockTimeSchema,
  type ClosedDay,
  type Interval,
  type StaffMemberUnavailable,
  type UnavailableClash,
} from '@rota-ready/shared';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import type { DayOfStaffMember } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import {
  shiftStartsAt,
  untilCloseEndsAt,
} from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

type ShiftDayRefusal =
  { kind: 'noClose' } | { kind: 'tooLong' } | { kind: 'badTimes' } | { kind: 'overlaps'; shift: Interval };

export interface ShiftDay {
  date: string;
  isPicked: boolean;
  times: Interval | null;
  refusal: ShiftDayRefusal | null;
  worked: Interval[];
  closedDay: ClosedDay | null;
  unavailable: UnavailableDay | null;
  hasStarted: boolean;
  clashes: UnavailableClash[];
}

export interface ShiftDayTimes {
  startTime: string;
  endTime: string;
  untilClose: boolean;
}

type ChosenTimesArguments = ShiftDayTimes & { date: string; departmentClose: ShiftDepartmentClose };

function chosenTimes({ date, startTime, endTime, untilClose, departmentClose }: ChosenTimesArguments): Interval | null {
  const { timeZone } = departmentClose;
  const startsAt = shiftStartsAt({ date, startTime }, timeZone);
  if (!startsAt) {
    return null;
  }
  if (untilClose) {
    const endsAt = untilCloseEndsAt({ date, startTime }, departmentClose);
    return endsAt && { startsAt, endsAt };
  }
  if (!wallClockTimeSchema.safeParse(endTime).success) {
    return null;
  }
  return { startsAt, endsAt: shiftEndsAt({ localDate: date, startTime, endTime, timeZone }) };
}

type RefusalOfArguments = ChosenTimesArguments & { times: Interval | null; shifts: Interval[] };

function refusalOf({ times, shifts, ...chosen }: RefusalOfArguments): ShiftDayRefusal | null {
  const hasStart = shiftStartsAt(chosen, chosen.departmentClose.timeZone) !== null;
  if (!times && hasStart && chosen.untilClose) {
    return { kind: 'noClose' };
  }
  if (!times) {
    return null;
  }
  const issue = shiftTimesIssue(times.startsAt, times.endsAt);
  if (issue) {
    return { kind: issue === validationMessage.shiftTooLong ? 'tooLong' : 'badTimes' };
  }
  const shift = shifts.find((each) => each.startsAt < times.endsAt && times.startsAt < each.endsAt);
  return shift ? { kind: 'overlaps', shift } : null;
}

type ShiftDayArguments = ShiftDayTimes & {
  day: DayOfStaffMember;
  isPicked: boolean;
  departmentClose: ShiftDepartmentClose;
  unavailable: StaffMemberUnavailable;
  unavailableDay: UnavailableDay | null;
  openedAt: Date;
};

export function shiftDayOf({
  day,
  isPicked,
  unavailable,
  unavailableDay,
  openedAt,
  ...chosen
}: ShiftDayArguments): ShiftDay {
  const { date } = day;
  const { departmentClose, startTime } = chosen;
  const { timeZone } = departmentClose;
  const times = chosenTimes({ ...chosen, date });
  return {
    date,
    isPicked,
    times,
    refusal: refusalOf({ ...chosen, date, times, shifts: day.shifts }),
    worked: day.shifts.filter(({ startsAt }) => localDateOf(startsAt, timeZone) === date),
    closedDay: closedDayIn(date, departmentClose),
    unavailable: unavailableDay,
    hasStarted: hasShiftStarted({ date, startTime }, timeZone, openedAt),
    clashes: times ? unavailableClashesOf(times, unavailable, timeZone) : [],
  };
}
