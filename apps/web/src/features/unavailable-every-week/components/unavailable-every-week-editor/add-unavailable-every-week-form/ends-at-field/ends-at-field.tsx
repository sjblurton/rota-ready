import type { UnavailableEveryWeekForm, UnavailableEveryWeekRequest } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { times, timesAfterMidnight } from '../times';

type EndsAtFieldProps = {
  time: 'before' | 'between';
  control: Control<UnavailableEveryWeekForm, unknown, UnavailableEveryWeekRequest>;
};

export function EndsAtField({ time, control }: EndsAtFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const startsAt = useWatch({ control, name: 'startsAt' });
  const endsAt = useController({ control, name: 'endsAt' });
  const error = endsAt.fieldState.error;
  const label = t(time === 'before' ? 'unavailableEveryWeek.before' : 'unavailableEveryWeek.until');
  const options = time === 'between' ? times.filter((option) => !startsAt || option > startsAt) : timesAfterMidnight;

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...endsAt.field}
        value={endsAt.field.value ?? ''}
      >
        <NativeSelectOption value="">{t('unavailableEveryWeek.chooseTime')}</NativeSelectOption>
        {options.map((option) => (
          <NativeSelectOption key={option} value={option}>
            {option}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
