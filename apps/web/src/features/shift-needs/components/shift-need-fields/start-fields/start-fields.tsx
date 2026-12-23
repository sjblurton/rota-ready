import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { TimeBox } from '@/components/time-box/time-box';
import { Field, FieldTitle } from '@/shadcn/components/ui/field';
import { OpeningHoursTickboxField } from '../opening-hours-tickbox-field/opening-hours-tickbox-field';
import type { FormWithShiftNeeds, ShiftNeedName } from '../shift-need-fields';
import { useFollowsOpeningHours } from '../use-follows-opening-hours';
import { useClearEndTimeMatchingStart } from './use-clear-end-time-matching-start';

export function StartFields({ name }: { name: ShiftNeedName }) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<FormWithShiftNeeds>();
  const startTime = useController({ control, name: `${name}.startTime` });
  const error = startTime.fieldState.error;
  const isFromOpening = useFollowsOpeningHours(name, 'start');
  const clearEndTimeMatchingStart = useClearEndTimeMatchingStart(name);

  function onChange(time: string) {
    startTime.field.onChange(time);
    clearEndTimeMatchingStart(time);
  }

  return (
    <div className="flex flex-col gap-3">
      {!isFromOpening && (
        <Field data-invalid={!!error}>
          <FieldTitle>{t('shiftNeeds.form.startTime')}</FieldTitle>
          <TimeBox
            label={t('shiftNeeds.form.startTime')}
            field={{ ...startTime.field, onChange }}
            invalid={!!error}
            describedBy={`${id}-error`}
          />
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      )}
      <OpeningHoursTickboxField name={name} edge="start" />
    </div>
  );
}
