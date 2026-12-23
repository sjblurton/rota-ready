import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { TimeBox } from '@/components/time-box/time-box';
import { Field, FieldTitle } from '@/shadcn/components/ui/field';
import type { OpeningPeriodsForm, PeriodFieldProps } from '../../opening-periods-form';

export function OpensAtField({ name, index }: PeriodFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control, getValues, setValue } = useFormContext<OpeningPeriodsForm>();
  const opensAt = useController({ control, name: `${name}.${index}.opensAt` });
  const error = opensAt.fieldState.error;

  function onChange(time: string) {
    opensAt.field.onChange(time);
    if (getValues(`${name}.${index}.closesAt`) === time) {
      setValue(`${name}.${index}.closesAt`, '');
    }
  }

  return (
    <Field data-invalid={!!error}>
      <FieldTitle>{t('openingHours.edit.opensAt')}</FieldTitle>
      <TimeBox
        label={t('openingHours.edit.opensAt')}
        field={{ ...opensAt.field, onChange }}
        invalid={!!error}
        describedBy={`${id}-error`}
      />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
