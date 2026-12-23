import { useId } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { EndTimeBox } from '@/components/end-time-box/end-time-box';
import { FieldError } from '@/components/field-error/field-error';
import { lengthLabel } from '@/lib/length-label/length-label';
import { Field, FieldTitle } from '@/shadcn/components/ui/field';
import type { OpeningPeriodsForm, PeriodFieldProps } from '../../opening-periods-form';
import { LONG_PERIOD_MINUTES } from '../long-period-minutes';

export function ClosesAtField({ name, index }: PeriodFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<OpeningPeriodsForm>();
  const opensAt = useWatch({ control, name: `${name}.${index}.opensAt` });
  const closesAt = useController({ control, name: `${name}.${index}.closesAt` });
  const error = closesAt.fieldState.error;

  function describeLength(minutes: number) {
    return minutes > LONG_PERIOD_MINUTES ? null : t('openingHours.edit.openFor', { length: lengthLabel(t, minutes) });
  }

  return (
    <Field data-invalid={!!error}>
      <FieldTitle>{t('openingHours.edit.closesAt')}</FieldTitle>
      <EndTimeBox
        label={t('openingHours.edit.closesAt')}
        startTime={opensAt}
        field={closesAt.field}
        invalid={!!error}
        errorId={`${id}-error`}
        describeLength={describeLength}
      />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
