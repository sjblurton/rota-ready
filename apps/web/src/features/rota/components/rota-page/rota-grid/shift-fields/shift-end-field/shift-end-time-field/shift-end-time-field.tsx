import type { shiftFormSchema } from '@rota-ready/shared';
import { useEffect, useId, type ChangeEvent } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { EndTimeOptions } from '@/components/end-time-options/end-time-options';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { endTimeState, timeState } from '../../taken-times/taken-times';
import { useDayOfStaffMember } from '../../use-day-of-staff-member/use-day-of-staff-member';

type ShiftEndTimeFieldProps = { rotaRef: RotaRef; ignoredShiftId: string | undefined };

export function ShiftEndTimeField({ rotaRef, ignoredShiftId }: ShiftEndTimeFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control, clearErrors, setValue } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const startTime = useWatch({ control, name: 'startTime' });
  const endTime = useController({ control, name: 'endTime' });
  const error = endTime.fieldState.error;
  const day = useDayOfStaffMember({ rotaRef, ignoredShiftId });
  const markedAs = day ? (time: string) => endTimeState({ startTime, time, day }) : undefined;

  const clearedEndTime =
    day && endTime.field.value && endTimeState({ startTime, time: endTime.field.value, day }) === timeState.working;
  useEffect(() => {
    if (clearedEndTime) {
      setValue('endTime', '');
    }
  }, [clearedEndTime, setValue]);

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    clearErrors('root');
    endTime.field.onChange(event);
  }

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('rota.shift.endTime')}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...endTime.field}
        onChange={onChange}
      >
        <NativeSelectOption value="">{t('rota.shift.chooseTime')}</NativeSelectOption>
        <EndTimeOptions startTime={startTime} markedAs={markedAs} />
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
