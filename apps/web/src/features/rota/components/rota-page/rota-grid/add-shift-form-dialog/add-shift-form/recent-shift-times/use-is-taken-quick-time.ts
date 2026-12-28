import type { shiftFormSchema } from '@rota-ready/shared';
import { useFormContext, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { timesToKeep } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import { untilCloseEndsAt } from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import { useDayOfStaffMember } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';
import type { QuickTime } from './quick-times-of/quick-times-of';

type UseIsTakenQuickTimeArguments = { rotaRef: RotaRef; departmentClose: ShiftDepartmentClose };

export function useIsTakenQuickTime({ rotaRef, departmentClose }: UseIsTakenQuickTimeArguments) {
  const { control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const date = useWatch({ control, name: 'date' });
  const day = useDayOfStaffMember({ rotaRef, ignoredShiftId: undefined });

  return function isTaken({ startTime, endTime, untilClose }: QuickTime) {
    if (!day) {
      return false;
    }
    const kept = timesToKeep({
      startTime,
      endTime: endTime ?? '',
      untilClose,
      day,
      closesAfter: (start) => untilCloseEndsAt({ date, startTime: start }, departmentClose),
    });
    return kept.startTime !== startTime || kept.endTime !== (endTime ?? '');
  };
}
