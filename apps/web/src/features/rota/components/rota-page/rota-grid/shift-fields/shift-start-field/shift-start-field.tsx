import { quarterHourTimes, startTimeToOpenAt, type shiftFormSchema } from '@rota-ready/shared';
import { useId, type ChangeEvent } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { startTimeChoices } from './start-time-choices/start-time-choices';

const times = quarterHourTimes();

export function ShiftStartField({ closeOfShiftDepartment }: { closeOfShiftDepartment: CloseOfShiftDepartment }) {
  const { t } = useTranslation();
  const id = useId();
  const { register, control, formState, clearErrors, getValues, setValue } =
    useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const error = formState.errors.startTime;
  const [date, startTime, staffMemberId, roleId] = useWatch({
    control,
    name: ['date', 'startTime', 'staffMemberId', 'roleId'],
  });
  const opensAt = startTimeToOpenAt(date, closeOfShiftDepartment({ staffMemberId, roleId: roleId || null }));
  const { before, after } = startTimeChoices(times, startTime ? '' : opensAt);

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    clearErrors('root');
    if (getValues('endTime') === event.target.value) {
      setValue('endTime', '');
    }
  }

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('rota.shift.startTime')}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...register('startTime', { onChange })}
      >
        {before.map((time) => (
          <NativeSelectOption key={time} value={time}>
            {time}
          </NativeSelectOption>
        ))}
        <NativeSelectOption value="">{t('rota.shift.chooseTime')}</NativeSelectOption>
        {after.map((time) => (
          <NativeSelectOption key={time} value={time}>
            {time}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
