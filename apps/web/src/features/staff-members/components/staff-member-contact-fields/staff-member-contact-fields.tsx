import type { staffMemberContactSchema } from '@rota-ready/shared';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';

export function StaffMemberContactFields() {
  const { t } = useTranslation();
  const id = useId();
  const { register, formState } = useFormContext<z.input<typeof staffMemberContactSchema>>();
  const { errors } = formState;

  return (
    <>
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor={`${id}-name`}>{t('staff.name')}</FieldLabel>
        <Input
          id={`${id}-name`}
          aria-invalid={!!errors.name}
          aria-describedby={`${id}-name-error`}
          {...register('name')}
        />
        <FieldError id={`${id}-name-error`} errors={[errors.name]} />
      </Field>
      <Field data-invalid={!!errors.email}>
        <FieldLabel htmlFor={`${id}-email`}>{t('staff.email')}</FieldLabel>
        <Input
          id={`${id}-email`}
          type="email"
          aria-invalid={!!errors.email}
          aria-describedby={`${id}-email-error`}
          {...register('email')}
        />
        <FieldError id={`${id}-email-error`} errors={[errors.email]} />
      </Field>
      <Field data-invalid={!!errors.phone}>
        <FieldLabel htmlFor={`${id}-phone`}>{t('staff.phone')}</FieldLabel>
        <Input
          id={`${id}-phone`}
          type="tel"
          aria-invalid={!!errors.phone}
          aria-describedby={`${id}-phone-error`}
          {...register('phone')}
        />
        <FieldError id={`${id}-phone-error`} errors={[errors.phone]} />
      </Field>
    </>
  );
}
