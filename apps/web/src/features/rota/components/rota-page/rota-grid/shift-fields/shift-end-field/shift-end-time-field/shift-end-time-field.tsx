import type { shiftFormSchema } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { EndTimeBox } from '@/components/end-time-box/end-time-box';
import { Field, FieldTitle } from '@/shadcn/components/ui/field';
import { lengthLabel } from '@/lib/length-label/length-label';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { endTimeState } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import { useDayOfStaffMember } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';

type ShiftEndTimeFieldProps = { rotaRef: RotaRef; ignoredShiftId: string | undefined };

export function ShiftEndTimeField({ rotaRef, ignoredShiftId }: ShiftEndTimeFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control, clearErrors } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const startTime = useWatch({ control, name: 'startTime' });
  const endTime = useController({ control, name: 'endTime' });
  const error = endTime.fieldState.error;
  const day = useDayOfStaffMember({ rotaRef, ignoredShiftId });
  function markOf(time: string) {
    const state = day ? endTimeState({ startTime, time, day }) : 'free';
    return state === 'working' ? 'overlaps' : state;
  }

  function onChange(time: string) {
    clearErrors('root');
    endTime.field.onChange(time);
  }

  return (
    <Field data-invalid={!!error}>
      <FieldTitle>{t('rota.shift.endTime')}</FieldTitle>
      <EndTimeBox
        label={t('rota.shift.endTime')}
        startTime={startTime}
        field={{ ...endTime.field, onChange }}
        markOf={markOf}
        invalid={!!error}
        errorId={`${id}-error`}
        describeLength={(minutes) => t('rota.shift.shiftLength', { length: lengthLabel(t, minutes) })}
      />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
