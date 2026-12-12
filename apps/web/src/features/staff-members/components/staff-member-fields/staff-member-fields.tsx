import type { staffMemberContactSchema, staffMemberDetailsSchema } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RolePicker } from '@/features/staff-members/components/role-picker/role-picker';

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

export function NewStaffMemberFields({ venueId, departmentId }: { venueId: string; departmentId?: string }) {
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
