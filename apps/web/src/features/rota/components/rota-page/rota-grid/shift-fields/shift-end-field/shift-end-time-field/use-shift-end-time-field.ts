import type { shiftFormSchema } from '@rota-ready/shared';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { endTimeLengthMinutes } from '@/features/rota/components/rota-page/rota-grid/shift-fields/shift-end-field/shift-length/shift-length';
import { endTimeState, timeState } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import { useIsAddingSeveralDays } from '@/features/rota/components/rota-page/rota-grid/picked-days/picked-days';
import { useDayOfStaffMember } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';

export type ShiftEndTimeArguments = { rotaRef: RotaRef; ignoredShiftId: string | undefined; timeZone: string };

type DayOfStaffMember = ReturnType<typeof useDayOfStaffMember>;

function shiftEndMarkOf(startTime: string, day: DayOfStaffMember) {
  return (time: string) => {
    const state = day ? endTimeState({ startTime, time, day }) : 'free';
    return state === timeState.working ? 'overlaps' : state;
  };
}

export function useShiftEndTimeField({ rotaRef, ignoredShiftId, timeZone }: ShiftEndTimeArguments) {
  const { control, clearErrors } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const [date, startTime] = useWatch({ control, name: ['date', 'startTime'] });
  const { field, fieldState } = useController({ control, name: 'endTime' });
  const day = useDayOfStaffMember({ rotaRef, ignoredShiftId });
  const isSeveralDays = useIsAddingSeveralDays();

  function onChange(time: string) {
    clearErrors('root');
    field.onChange(time);
  }

  return {
    startTime,
    field: { ...field, onChange },
    error: fieldState.error,
    markOf: shiftEndMarkOf(startTime, isSeveralDays ? null : day),
    lengthMinutes: endTimeLengthMinutes({ date, startTime, endTime: field.value }, timeZone),
  };
}
