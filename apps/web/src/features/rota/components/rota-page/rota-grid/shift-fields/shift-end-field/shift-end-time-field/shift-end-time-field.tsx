import type { shiftFormSchema } from '@rota-ready/shared';
import { useId, type ChangeEvent } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { EndTimeOptions } from '@/components/end-time-options/end-time-options';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';

export function ShiftEndTimeField() {
  const { t } = useTranslation();
  const id = useId();
  const { control, clearErrors } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const startTime = useWatch({ control, name: 'startTime' });
  const endTime = useController({ control, name: 'endTime' });
  const error = endTime.fieldState.error;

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
        <EndTimeOptions startTime={startTime} />
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
