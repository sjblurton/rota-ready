import { useId } from 'react';
import type { FieldError as FormFieldError, UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { times, timesAfterMidnight } from '../times';

type StartsAtFieldProps = {
  time: 'after' | 'between';
  registration: UseFormRegisterReturn<'startsAt'>;
  error: FormFieldError | undefined;
};

export function StartsAtField({ time, registration, error }: StartsAtFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const label = t(time === 'after' ? 'unavailableEveryWeek.after' : 'unavailableEveryWeek.from');
  const options = time === 'after' ? timesAfterMidnight : times;

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...registration}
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
