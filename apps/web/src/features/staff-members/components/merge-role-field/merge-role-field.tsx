import type { Role } from '@rota-ready/shared';
import { useId } from 'react';
import type { FieldError as FormError, UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';

type MergeRoleFieldProps = {
  role: Role;
  others: Role[];
  field: UseFormRegisterReturn;
  error: FormError | undefined;
};

export function MergeRoleField({ role, others, field, error }: MergeRoleFieldProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('roles.manage.mergeInto', { name: role.name })}</FieldLabel>
      <NativeSelect id={id} look="full" aria-invalid={!!error} aria-describedby={`${id}-hint ${id}-error`} {...field}>
        <NativeSelectOption value="">{t('roles.manage.chooseRole')}</NativeSelectOption>
        {others.map((other) => (
          <NativeSelectOption key={other.id} value={other.id}>
            {other.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {t('roles.manage.mergeHint', { name: role.name })}
      </p>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
