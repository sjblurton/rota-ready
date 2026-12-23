import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { EndTimeBox } from '@/components/end-time-box/end-time-box';
import { lengthLabel } from '@/lib/length-label/length-label';
import { Field, FieldTitle } from '@/shadcn/components/ui/field';
import { OpeningHoursTickboxField } from '../opening-hours-tickbox-field/opening-hours-tickbox-field';
import type { FormWithShiftNeeds, ShiftNeedName } from '../shift-need-fields';
import { useFollowsOpeningHours } from '../use-follows-opening-hours';
import { useChosenStartTime } from './use-chosen-start-time';

export function EndFields({ name }: { name: ShiftNeedName }) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<FormWithShiftNeeds>();
  const endTime = useController({ control, name: `${name}.endTime` });
  const error = endTime.fieldState.error;
  const isUntilClose = useFollowsOpeningHours(name, 'end');
  const startTime = useChosenStartTime(name);

  return (
    <div className="flex flex-col gap-3">
      {!isUntilClose && (
        <Field data-invalid={!!error}>
          <FieldTitle>{t('shiftNeeds.form.endTime')}</FieldTitle>
          <EndTimeBox
            label={t('shiftNeeds.form.endTime')}
            startTime={startTime}
            field={endTime.field}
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
