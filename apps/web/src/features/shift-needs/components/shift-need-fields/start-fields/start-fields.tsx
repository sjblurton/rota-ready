import { quarterHourTimes } from '@rota-ready/shared';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { OpeningHoursTickboxField } from '../opening-hours-tickbox-field/opening-hours-tickbox-field';
import type { FormWithShiftNeeds, ShiftNeedName } from '../shift-need-fields';
import { useFollowsOpeningHours } from '../use-follows-opening-hours';
import { useShiftNeedFieldError } from '../use-shift-need-field-error';
import { useClearEndTimeMatchingStart } from './use-clear-end-time-matching-start';

const times = quarterHourTimes();

export function StartFields({ name }: { name: ShiftNeedName }) {
  const { t } = useTranslation();
  const id = useId();
  const { register } = useFormContext<FormWithShiftNeeds>();
  const error = useShiftNeedFieldError(`${name}.startTime`);
  const isFromOpening = useFollowsOpeningHours(name, 'start');
  const clearEndTimeMatchingStart = useClearEndTimeMatchingStart(name);

  return (
    <div className="flex flex-col gap-3">
      {!isFromOpening && (
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor={id}>{t('shiftNeeds.form.startTime')}</FieldLabel>
          <NativeSelect
            id={id}
            className="w-full"
            aria-invalid={!!error}
            aria-describedby={`${id}-error`}
            {...register(`${name}.startTime`, { onChange: clearEndTimeMatchingStart })}
          >
            <NativeSelectOption value="">{t('shiftNeeds.form.chooseTime')}</NativeSelectOption>
            {times.map((time) => (
              <NativeSelectOption key={time} value={time}>
                {time}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      )}
      <OpeningHoursTickboxField name={name} edge="start" />
    </div>
  );
}
