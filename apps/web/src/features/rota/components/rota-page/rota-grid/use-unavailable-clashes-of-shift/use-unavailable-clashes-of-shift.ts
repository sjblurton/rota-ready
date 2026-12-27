import {
  isLocalDate,
  unavailableClashesOf,
  unavailableOfStaffMember,
  wholeDaysOf,
  type UnavailableClash,
} from '@rota-ready/shared';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import {
  chosenShiftTimes,
  type ShiftFormTimes,
} from '@/features/rota/components/rota-page/rota-grid/chosen-shift-times/chosen-shift-times';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';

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
