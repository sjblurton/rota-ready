import type { shiftFormSchema } from '@rota-ready/shared';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { endTimeState } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import { useDayOfStaffMember } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';

export type ShiftEndTimeArguments = { rotaRef: RotaRef; ignoredShiftId: string | undefined };

type DayOfStaffMember = ReturnType<typeof useDayOfStaffMember>;

function shiftEndMarkOf(startTime: string, day: DayOfStaffMember) {
  return (time: string) => {
    const state = day ? endTimeState({ startTime, time, day }) : 'free';
    return state === 'working' ? 'overlaps' : state;
  };
}

export function useShiftEndTimeField({ rotaRef, ignoredShiftId }: ShiftEndTimeArguments) {
  const { control, clearErrors } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const startTime = useWatch({ control, name: 'startTime' });
  const { field, fieldState } = useController({ control, name: 'endTime' });
  const day = useDayOfStaffMember({ rotaRef, ignoredShiftId });

  function onChange(time: string) {
    clearErrors('root');
    field.onChange(time);
  }

  return {
    startTime,
    field: { ...field, onChange },
    error: fieldState.error,
    markOf: shiftEndMarkOf(startTime, day),
  };
}
