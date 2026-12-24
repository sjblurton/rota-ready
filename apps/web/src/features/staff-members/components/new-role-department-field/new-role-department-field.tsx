import type { Department } from '@rota-ready/shared';
import { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';

type NewRoleDepartmentFieldProps = { field: UseFormRegisterReturn; departments: Department[]; isFull: boolean };

export function NewRoleDepartmentField({ field, departments, isFull }: NewRoleDepartmentFieldProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('roles.manage.department')}</FieldLabel>
      <NativeSelect id={id} look="full" disabled={isFull} {...field}>
        {departments.map((department) => (
          <NativeSelectOption key={department.id} value={department.id}>
            {department.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );
}
