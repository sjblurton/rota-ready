import { minutesWorked, shiftEndsAt, wallClockTimeSchema } from '@rota-ready/shared';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import {
  shiftStartsAt,
  untilCloseEndsAt,
} from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';

type ShiftStart = { date: string; startTime: string };

export function untilCloseLengthMinutes(start: ShiftStart, departmentClose: ShiftDepartmentClose): number | null {
  const startsAt = shiftStartsAt(start, departmentClose.timeZone);
  const endsAt = untilCloseEndsAt(start, departmentClose);
  return startsAt && endsAt && minutesWorked([{ startsAt, endsAt }]);
}

export function endTimeLengthMinutes(
  { date, startTime, endTime }: ShiftStart & { endTime: string },
  timeZone: string,
): number | null {
  const startsAt = shiftStartsAt({ date, startTime }, timeZone);
  if (!startsAt || !wallClockTimeSchema.safeParse(endTime).success) {
    return null;
  }
  return minutesWorked([{ startsAt, endsAt: shiftEndsAt({ localDate: date, startTime, endTime, timeZone }) }]);
}
