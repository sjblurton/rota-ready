import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { EndTimeBox } from '@/components/end-time-box/end-time-box';
import { lengthLabel } from '@/lib/length-label/length-label';
import { Field } from '@/components/field/field';
import { FieldTitle } from '@/components/field-title/field-title';
import { OpeningHoursTickboxField } from '../opening-hours-tickbox-field/opening-hours-tickbox-field';
import type { ShiftNeedName } from '../shift-need-fields';
import { useEndField } from './use-end-field';

export function EndFields({ name }: { name: ShiftNeedName }) {
  const { t } = useTranslation();
  const id = useId();
  const { isUntilClose, startTime, field, error } = useEndField(name);

  return (
    <div className="flex flex-col gap-3">
      {!isUntilClose && (
        <Field data-invalid={!!error}>
          <FieldTitle>{t('shiftNeeds.form.endTime')}</FieldTitle>
          <EndTimeBox
            label={t('shiftNeeds.form.endTime')}
            startTime={startTime}
            field={field}
            invalid={!!error}
            errorId={`${id}-error`}
            describeLength={(minutes) => t('shiftNeeds.form.shiftLength', { length: lengthLabel(t, minutes) })}
          />
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      )}
      <OpeningHoursTickboxField name={name} edge="end" />
    </div>
  );
}
