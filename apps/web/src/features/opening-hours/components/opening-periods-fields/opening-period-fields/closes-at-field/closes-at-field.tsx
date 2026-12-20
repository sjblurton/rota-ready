import { useId } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { EndTimeOptions } from '@/components/end-time-options/end-time-options';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import type { OpeningPeriodsForm, PeriodFieldProps } from '../../opening-periods-form';

export function ClosesAtField({ name, index }: PeriodFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<OpeningPeriodsForm>();
  const opensAt = useWatch({ control, name: `${name}.${index}.opensAt` });
  const closesAt = useController({ control, name: `${name}.${index}.closesAt` });
  const error = closesAt.fieldState.error;

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('openingHours.edit.closesAt')}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...closesAt.field}
      >
        <NativeSelectOption value="">{t('openingHours.edit.chooseTime')}</NativeSelectOption>
        <EndTimeOptions startTime={opensAt} />
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
