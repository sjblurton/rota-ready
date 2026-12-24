import type { SpecialDayForm } from '@rota-ready/shared';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { Input } from '@/components/input/input';

export function NoteField() {
  const { t } = useTranslation();
  const id = useId();
  const { register, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;
  const isPhone = usePhoneLayout();

  return (
    <Field data-invalid={!!errors.note}>
      <FieldLabel htmlFor={`${id}-note`}>{t('specialDays.form.note')}</FieldLabel>
      <Input
        look={isPhone ? 'tall' : 'full'}
        id={`${id}-note`}
        placeholder={t('specialDays.form.notePlaceholder')}
        aria-invalid={!!errors.note}
        aria-describedby={`${id}-note-error`}
        {...register('note')}
      />
      <FieldError id={`${id}-note-error`} errors={[errors.note]} />
    </Field>
  );
}
