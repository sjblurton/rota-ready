import type { staffMemberDetailsSchema } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { StaffMemberContactFields } from '@/features/staff-members/components/staff-member-contact-fields/staff-member-contact-fields';
import { RolePicker } from './role-picker/role-picker';

type NewStaffMemberFieldsProps = { venueId: string; departmentId?: string };

export function NewStaffMemberFields({ venueId, departmentId }: NewStaffMemberFieldsProps) {
  const { t } = useTranslation();
  const id = useId();
  const { formState, control } = useFormContext<z.input<typeof staffMemberDetailsSchema>>();
  const { errors } = formState;
  const role = useController({ control, name: 'roleId' });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <StaffMemberContactFields />
      <Field data-invalid={!!errors.roleId}>
        <FieldLabel htmlFor={`${id}-role`}>{t('staff.role')}</FieldLabel>
        <RolePicker
          venueId={venueId}
          id={`${id}-role`}
          roleId={role.field.value}
          onChange={role.field.onChange}
          invalid={!!errors.roleId}
          describedBy={`${id}-role-error`}
          {...(departmentId && { onlyDepartment: departmentId })}
        />
        <FieldError id={`${id}-role-error`} errors={[errors.roleId]} />
      </Field>
    </div>
  );
}
