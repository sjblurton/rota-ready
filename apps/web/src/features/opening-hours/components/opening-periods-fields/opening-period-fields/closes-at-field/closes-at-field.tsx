import { useId } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { EndTimeBox } from '@/components/end-time-box/end-time-box';
import { FieldError } from '@/components/field-error/field-error';
import { lengthLabel } from '@/lib/length-label/length-label';
import { Field } from '@/components/field/field';
import { FieldTitle } from '@/components/field-title/field-title';
import type { PeriodFieldProps } from '../../opening-periods-form';
import { LONG_PERIOD_MINUTES } from '../long-period-minutes';
import { useClosesAtField } from './use-closes-at-field';

function shortPeriodLength(t: TFunction, minutes: number) {
  return minutes > LONG_PERIOD_MINUTES ? null : t('openingHours.edit.openFor', { length: lengthLabel(t, minutes) });
}

export function ClosesAtField({ name, index }: PeriodFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { opensAt, field, error } = useClosesAtField({ name, index });

  return (
    <Field data-invalid={!!error}>
      <FieldTitle>{t('openingHours.edit.closesAt')}</FieldTitle>
      <EndTimeBox
        label={t('openingHours.edit.closesAt')}
        startTime={opensAt}
        field={field}
        invalid={!!error}
        errorId={`${id}-error`}
        describeLength={(minutes) => shortPeriodLength(t, minutes)}
      />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
