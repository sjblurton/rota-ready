import { quarterHourTimes } from '@rota-ready/shared';
import { useId, type ChangeEvent } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import type { OpeningPeriodsForm, PeriodFieldProps } from '../../opening-periods-form';

const times = quarterHourTimes();

export function OpensAtField({ name, index }: PeriodFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { register, formState, getFieldState, getValues, setValue } = useFormContext<OpeningPeriodsForm>();
  const { error } = getFieldState(`${name}.${index}.opensAt`, formState);

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    if (getValues(`${name}.${index}.closesAt`) === event.target.value) {
      setValue(`${name}.${index}.closesAt`, '');
    }
  }

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('openingHours.edit.opensAt')}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...register(`${name}.${index}.opensAt`, { onChange })}
      >
        <NativeSelectOption value="">{t('openingHours.edit.chooseTime')}</NativeSelectOption>
        {times.map((time) => (
          <NativeSelectOption key={time} value={time}>
            {time}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
