import { isLocalDate, type shiftFormSchema } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useFormContext } from 'react-hook-form';
import type { z } from 'zod';
import { busyTimesQuery } from '@/features/rota/components/rota-page/rota-grid/busy-times-queries/busy-times-queries';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { timesToKeep } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import { untilCloseEndsAt } from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import { useIsAddingSeveralDaysNow } from '@/features/rota/components/rota-page/rota-grid/picked-days/picked-days';
import { useDayOfStaffMemberFor } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';

type UseClearTakenTimesArguments = {
  rotaRef: RotaRef;
  ignoredShiftId: string | undefined;
  closeOfShiftDepartment: CloseOfShiftDepartment;
};

export function useClearTakenTimes({ rotaRef, ignoredShiftId, closeOfShiftDepartment }: UseClearTakenTimesArguments) {
  const { getValues, setValue } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const queryClient = useQueryClient();
  const dayFor = useDayOfStaffMemberFor({ rotaRef, ignoredShiftId });
  const isAddingSeveralDaysNow = useIsAddingSeveralDaysNow();

  return async function clearTakenTimes() {
    const asked = getValues();
    if (isAddingSeveralDaysNow() || !asked.staffMemberId || !isLocalDate(asked.date)) {
      return;
    }
    const busyTimes = await queryClient
      .query(busyTimesQuery({ venueId: rotaRef.venueId, staffMemberId: asked.staffMemberId, date: asked.date }))
      .catch(() => undefined);
    const values = getValues();
    const isStale =
      values.staffMemberId !== asked.staffMemberId ||
      values.date !== asked.date ||
      values.startTime !== asked.startTime;
    if (isStale || isAddingSeveralDaysNow()) {
      return;
    }
    const day = dayFor({ date: values.date, staffMemberId: values.staffMemberId, busyTimes });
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
      setValue('startTime', kept.startTime, { shouldDirty: true });
    }
    if (kept.endTime !== values.endTime) {
      setValue('endTime', kept.endTime, { shouldDirty: true });
    }
  };
}
