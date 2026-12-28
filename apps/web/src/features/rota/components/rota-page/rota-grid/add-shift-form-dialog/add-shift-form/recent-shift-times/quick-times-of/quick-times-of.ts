import { formatTime, localDateOf, shiftTimesIssue, type RecentShiftTimes } from '@rota-ready/shared';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import {
  shiftStartsAt,
  untilCloseEndsAt,
} from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';

export type QuickTime =
  | { untilClose: false; startTime: string; endTime: string }
  | { untilClose: true; startTime: string; endTime: string | null; endsNextDay: boolean };

type ToCloseArguments = { date: string; startTime: string; departmentClose: ShiftDepartmentClose };

function endOnDay({ date, startTime, departmentClose }: ToCloseArguments) {
  const { timeZone } = departmentClose;
  const startsAt = shiftStartsAt({ date, startTime }, timeZone);
  const endsAt = untilCloseEndsAt({ date, startTime }, departmentClose);
  if (!startsAt || !endsAt || shiftTimesIssue(startsAt, endsAt)) {
    return null;
  }
  return { endTime: formatTime(endsAt, { timeZone }), endsNextDay: localDateOf(endsAt, timeZone) !== date };
}

type ToCloseOnDaysArguments = { dates: string[]; startTime: string; departmentClose: ShiftDepartmentClose };

function toClose({ dates, startTime, departmentClose }: ToCloseOnDaysArguments): QuickTime | null {
  const [first, ...others] = dates.flatMap((date) => endOnDay({ date, startTime, departmentClose }) ?? []);
  if (!first) {
    return null;
  }
  const isSameEveryDay = others.every(
    ({ endTime, endsNextDay }) => endTime === first.endTime && endsNextDay === first.endsNextDay,
  );
  const end = isSameEveryDay ? first : { endTime: null, endsNextDay: false };
  return { untilClose: true, startTime, ...end };
}

type QuickTimesOfArguments = { recent: RecentShiftTimes; dates: string[]; departmentClose: ShiftDepartmentClose };

export function quickTimesOf({ recent, dates, departmentClose }: QuickTimesOfArguments) {
  const set: QuickTime[] = recent.times.map((times) => ({ ...times, untilClose: false }));
  const { closingStartTime } = recent;
  if (closingStartTime === null) {
    return set;
  }
  const closing = toClose({ dates, startTime: closingStartTime, departmentClose });
  return closing ? [...set, closing] : set;
}
