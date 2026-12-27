import { closedDayIn, formatTime, localDateOf, shiftTimesIssue, type RecentShiftTimes } from '@rota-ready/shared';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import {
  shiftStartsAt,
  untilCloseEndsAt,
} from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';

export type QuickTime =
  | { untilClose: false; startTime: string; endTime: string }
  | { untilClose: true; startTime: string; endTime: string; endsNextDay: boolean };

type ToCloseArguments = { date: string; startTime: string; departmentClose: ShiftDepartmentClose };

function toClose({ date, startTime, departmentClose }: ToCloseArguments): QuickTime | null {
  const { timeZone } = departmentClose;
  const startsAt = shiftStartsAt({ date, startTime }, timeZone);
  const endsAt = untilCloseEndsAt({ date, startTime }, departmentClose);
  if (!startsAt || !endsAt || shiftTimesIssue(startsAt, endsAt)) {
    return null;
  }
  return {
    untilClose: true,
    startTime,
    endTime: formatTime(endsAt, { timeZone }),
    endsNextDay: localDateOf(endsAt, timeZone) !== date,
  };
}

type QuickTimesOfArguments = { recent: RecentShiftTimes; date: string; departmentClose: ShiftDepartmentClose };

export function quickTimesOf({ recent, date, departmentClose }: QuickTimesOfArguments) {
  const set: QuickTime[] = recent.times.map((times) => ({ ...times, untilClose: false }));
  const { closingStartTime } = recent;
  if (closingStartTime === null) {
    return { choices: set, closedDay: null };
  }
  const closing = toClose({ date, startTime: closingStartTime, departmentClose });
  if (closing) {
    return { choices: [...set, closing], closedDay: null };
  }
  return { choices: set, closedDay: closedDayIn(date, departmentClose) };
}
