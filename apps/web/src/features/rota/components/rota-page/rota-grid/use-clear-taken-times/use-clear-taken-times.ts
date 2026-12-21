import type { shiftFormSchema } from '@rota-ready/shared';
import { useFormContext } from 'react-hook-form';
import type { z } from 'zod';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { timesToKeep } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import { untilCloseEndsAt } from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import { useDayOfStaffMemberFor } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';

type UseClearTakenTimesArguments = {
  rotaRef: RotaRef;
  ignoredShiftId: string | undefined;
  closeOfShiftDepartment: CloseOfShiftDepartment;
};

type Changes = { date?: string; staffMemberId?: string; startTime?: string };

export function useClearTakenTimes({ rotaRef, ignoredShiftId, closeOfShiftDepartment }: UseClearTakenTimesArguments) {
  const { getValues, setValue } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const dayFor = useDayOfStaffMemberFor({ rotaRef, ignoredShiftId });

  return function clearTakenTimes(changes: Changes) {
    const values = { ...getValues(), ...changes };
    const day = dayFor({ date: values.date, staffMemberId: values.staffMemberId });
    if (!day) {
      return;
    }
    const departmentClose = closeOfShiftDepartment({
      staffMemberId: values.staffMemberId,
      roleId: values.roleId || null,
    });
    const kept = timesToKeep({
      startTime: values.startTime,
      endTime: values.endTime,
      untilClose: values.untilClose === true,
      day,
      closesAfter: (startTime) => untilCloseEndsAt({ date: values.date, startTime }, departmentClose),
    });
    if (kept.startTime !== values.startTime) {
      setValue('startTime', kept.startTime);
    }
    if (kept.endTime !== values.endTime) {
      setValue('endTime', kept.endTime);
    }
  };
}
