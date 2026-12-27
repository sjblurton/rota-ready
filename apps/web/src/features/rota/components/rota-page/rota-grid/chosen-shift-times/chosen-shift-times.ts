import { shiftEndsAt, wallClockTimeSchema } from '@rota-ready/shared';
import {
  shiftStartsAt,
  untilCloseEndsAt,
} from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';

export interface ShiftFormTimes {
  date: string;
  startTime: string;
  endTime: string;
  untilClose: boolean | undefined;
}

function isTime(time: string) {
  return wallClockTimeSchema.safeParse(time).success;
}

export function chosenShiftTimes(
  { date, startTime, endTime, untilClose }: ShiftFormTimes,
  departmentClose: ShiftDepartmentClose,
) {
  const { timeZone } = departmentClose;
  const startsAt = shiftStartsAt({ date, startTime }, timeZone);
  if (!startsAt) {
    return null;
  }
  if (untilClose) {
    const closesAt = untilCloseEndsAt({ date, startTime }, departmentClose);
    return closesAt ? { startsAt, endsAt: closesAt } : null;
  }
  return isTime(endTime) ? { startsAt, endsAt: shiftEndsAt({ localDate: date, startTime, endTime, timeZone }) } : null;
}
