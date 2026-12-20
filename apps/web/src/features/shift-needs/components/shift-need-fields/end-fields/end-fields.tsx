import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { EndTimeOptions } from '@/components/end-time-options/end-time-options';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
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
          <FieldLabel htmlFor={id}>{t('shiftNeeds.form.endTime')}</FieldLabel>
          <NativeSelect
            id={id}
            className="w-full"
            aria-invalid={!!error}
            aria-describedby={`${id}-error`}
            {...endTime.field}
          >
            <NativeSelectOption value="">{t('shiftNeeds.form.chooseTime')}</NativeSelectOption>
            <EndTimeOptions startTime={startTime} />
          </NativeSelect>
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      )}
      <OpeningHoursTickboxField name={name} edge="end" />
    </div>
  );
}
