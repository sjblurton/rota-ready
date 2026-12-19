import { isLocalDate, untilCloseEndIn, wallClockTimeSchema, zonedTimeToUtc } from '@rota-ready/shared';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';

export function shiftStartsAt(date: string, startTime: string, timeZone: string): Date | null {
  return isLocalDate(date) && wallClockTimeSchema.safeParse(startTime).success
    ? zonedTimeToUtc({ localDate: date, time: startTime, timeZone })
    : null;
}

export function untilCloseEndsAt(date: string, startTime: string, departmentClose: ShiftDepartmentClose): Date | null {
  const startsAt = shiftStartsAt(date, startTime, departmentClose.timeZone);
  return startsAt && untilCloseEndIn(startsAt, departmentClose);
}
