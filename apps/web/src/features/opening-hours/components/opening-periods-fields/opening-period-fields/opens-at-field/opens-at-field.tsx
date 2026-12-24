import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { TimeBox } from '@/components/time-box/time-box';
import { Field } from '@/components/field/field';
import { FieldTitle } from '@/components/field-title/field-title';
import type { PeriodFieldProps } from '../../opening-periods-form';
import { useOpensAtField } from './use-opens-at-field';

export function OpensAtField({ name, index }: PeriodFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { field, error } = useOpensAtField({ name, index });

  return (
    <Field data-invalid={!!error}>
      <FieldTitle>{t('openingHours.edit.opensAt')}</FieldTitle>
      <TimeBox label={t('openingHours.edit.opensAt')} field={field} invalid={!!error} describedBy={`${id}-error`} />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
