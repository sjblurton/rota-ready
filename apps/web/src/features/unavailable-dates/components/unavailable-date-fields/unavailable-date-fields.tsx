import { useId } from 'react';
import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DatePicker } from '@/components/date-picker/date-picker';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldDescription, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import type { UnavailableDateFormController } from '@/features/unavailable-dates/hooks/use-unavailable-date-form/use-unavailable-date-form';
import { useUnavailableDateFields } from './use-unavailable-date-fields';

export function UnavailableDateFields({ form }: { form: UnavailableDateFormController }) {
  const { t } = useTranslation();
  const id = useId();
  const { errors, firstDate, clearLastDateBefore } = useUnavailableDateFields(form);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={!!errors.firstDate}>
          <FieldLabel id={`${id}-first-label`} htmlFor={`${id}-first`}>
            {t('unavailableDates.firstDate')}
          </FieldLabel>
          <Controller
            control={form.control}
            name="firstDate"
            render={({ field }) => (
              <DatePicker
                id={`${id}-first`}
                labelId={`${id}-first-label`}
                ref={field.ref}
                value={field.value}
                invalid={!!errors.firstDate}
                describedBy={`${id}-first-error`}
                onChange={(pickedFirstDate) => {
                  field.onChange(pickedFirstDate);
                  clearLastDateBefore(pickedFirstDate);
                }}
              />
            )}
          />
          <FieldError id={`${id}-first-error`} errors={[errors.firstDate]} />
        </Field>
        <Field data-invalid={!!errors.lastDate}>
          <FieldLabel id={`${id}-last-label`} htmlFor={`${id}-last`}>
            {t('unavailableDates.lastDate')}
          </FieldLabel>
          <Controller
            control={form.control}
            name="lastDate"
            render={({ field }) => (
              <DatePicker
                id={`${id}-last`}
                labelId={`${id}-last-label`}
                ref={field.ref}
                value={field.value ?? ''}
                notBefore={firstDate}
                invalid={!!errors.lastDate}
                describedBy={`${id}-last-error`}
                onChange={field.onChange}
              />
            )}
          />
          <FieldError id={`${id}-last-error`} errors={[errors.lastDate]} />
        </Field>
      </div>
      <Field data-invalid={!!errors.note}>
        <FieldLabel htmlFor={`${id}-note`}>{t('unavailableDates.note')}</FieldLabel>
        <Input
          id={`${id}-note`}
          placeholder={t('unavailableDates.notePlaceholder')}
          aria-invalid={!!errors.note}
          aria-describedby={`${id}-note-description ${id}-note-error`}
          {...form.register('note')}
        />
        <FieldDescription id={`${id}-note-description`}>{t('unavailableDates.noteDescription')}</FieldDescription>
        <FieldError id={`${id}-note-error`} errors={[errors.note]} />
      </Field>
    </>
  );
}
