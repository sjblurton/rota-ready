import { isLocalDate, untilCloseEndIn, wallClockTimeSchema, zonedTimeToUtc } from '@rota-ready/shared';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';

type ShiftStart = { date: string; startTime: string };

export function shiftStartsAt({ date, startTime }: ShiftStart, timeZone: string): Date | null {
  return isLocalDate(date) && wallClockTimeSchema.safeParse(startTime).success
    ? zonedTimeToUtc({ localDate: date, time: startTime, timeZone })
    : null;
}

export function untilCloseEndsAt({ date, startTime }: ShiftStart, departmentClose: ShiftDepartmentClose): Date | null {
  const startsAt = shiftStartsAt({ date, startTime }, departmentClose.timeZone);
  return startsAt && untilCloseEndIn(startsAt, departmentClose);
}

export function isStartAfterClose({ date, startTime }: ShiftStart, departmentClose: ShiftDepartmentClose): boolean {
  return (
    shiftStartsAt({ date, startTime }, departmentClose.timeZone) !== null &&
    untilCloseEndsAt({ date, startTime }, departmentClose) === null
  );
}
