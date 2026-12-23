import { useId, type ReactNode } from 'react';
import type { FieldError as FormError, UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';

type NewRoleNameFieldProps = {
  field: UseFormRegisterReturn;
  error: FormError | undefined;
  isFull: boolean;
  children?: ReactNode;
};

export function NewRoleNameField({ field, error, isFull, children }: NewRoleNameFieldProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('roles.manage.addLabel')}</FieldLabel>
      <div className="flex gap-2">
        <Input
          id={id}
          placeholder={t('roles.manage.addPlaceholder')}
          aria-invalid={!!error}
          aria-describedby={`${id}-error`}
          disabled={isFull}
          {...field}
        />
        {children}
      </div>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
