import {
  isLocalDate,
  shiftEndsAt,
  unavailableClashesOf,
  unavailableOfStaffMember,
  wallClockTimeSchema,
  wholeDaysOf,
  type UnavailableClash,
} from '@rota-ready/shared';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import {
  shiftStartsAt,
  untilCloseEndsAt,
} from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';

interface ShiftFormTimes {
  date: string;
  startTime: string;
  endTime: string;
  untilClose: boolean | undefined;
}

function isTime(time: string) {
  return wallClockTimeSchema.safeParse(time).success;
}

function chosenShiftTimes(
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

type UseUnavailableClashesOfShiftArguments = {
  rotaRef: RotaRef;
  staffMemberId: string;
  times: ShiftFormTimes;
  departmentClose: ShiftDepartmentClose;
};

export function useUnavailableClashesOfShift({
  rotaRef,
  staffMemberId,
  times,
  departmentClose,
}: UseUnavailableClashesOfShiftArguments): UnavailableClash[] {
  const { unavailable } = useRotaWeek(rotaRef);
  if (!isLocalDate(times.date)) {
    return [];
  }
  const { timeZone } = departmentClose;
  const chosen = chosenShiftTimes(times, departmentClose);
  const clashes = unavailableClashesOf(
    chosen ?? wholeDaysOf({ firstDate: times.date, lastDate: times.date, timeZone }),
    unavailableOfStaffMember(staffMemberId, unavailable),
    timeZone,
  );
  return chosen ? clashes : clashes.filter((clash) => clash.allDay);
}
