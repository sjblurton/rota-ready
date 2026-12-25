import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { TimeBox } from '@/components/time-box/time-box';
import { Field } from '@/components/field/field';
import { FieldTitle } from '@/components/field-title/field-title';
import { OpeningHoursTickboxField } from '../opening-hours-tickbox-field/opening-hours-tickbox-field';
import type { ShiftNeedName } from '../shift-need-fields';
import { useStartField } from './use-start-field';

export function StartFields({ name }: { name: ShiftNeedName }) {
  const { t } = useTranslation();
  const id = useId();
  const { isFromOpening, field, error } = useStartField(name);

  return (
    <div className="flex flex-col gap-3">
      {!isFromOpening && (
        <Field data-invalid={!!error}>
          <FieldTitle>{t('shiftNeeds.form.startTime')}</FieldTitle>
          <TimeBox label={t('shiftNeeds.form.startTime')} field={field} invalid={!!error} describedBy={`${id}-error`} />
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      )}
      <OpeningHoursTickboxField name={name} edge="start" />
    </div>
  );
}
