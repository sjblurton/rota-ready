import type { SpecialDayForm } from '@rota-ready/shared';
import { useId } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { DatePicker } from '@/components/date-picker/date-picker';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';

export function DateField() {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;
  const isPhone = usePhoneLayout();

  return (
    <Field data-invalid={!!errors.date} className={isPhone ? '[&>button]:h-12 [&>button]:text-base' : ''}>
      <FieldLabel id={`${id}-date-label`} htmlFor={`${id}-date`}>
        {t('specialDays.form.date')}
      </FieldLabel>
      <Controller
        control={control}
        name="date"
        render={({ field }) => (
          <DatePicker
            id={`${id}-date`}
            labelId={`${id}-date-label`}
            ref={field.ref}
            value={field.value}
            invalid={!!errors.date}
            describedBy={`${id}-date-error`}
            onChange={field.onChange}
          />
        )}
      />
      <FieldError id={`${id}-date-error`} errors={[errors.date]} />
    </Field>
  );
}
