import { newRoleSchema, ROLE_LIMIT } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/hooks/phone-layout/phone-layout';
import { DialogActions } from '@/components/dialog-actions/dialog-actions';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useAddRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

export function AddRoleForm({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const id = useId();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [firstDepartment] = departments;
  const doesPickDepartment = departments.length > 1;
  const form = useForm({
    resolver: zodResolver(newRoleSchema),
    defaultValues:
      doesPickDepartment && firstDepartment ? { name: '', departmentId: firstDepartment.id } : { name: '' },
  });
  const add = useAddRole(venueId, { form, onSuccess: () => form.resetField('name') });
  const error = form.formState.errors.name;
  const isFull = roles.length >= ROLE_LIMIT;

  return (
    <form
      noValidate
      className={isPhone ? 'flex flex-col gap-2 sticky bottom-0 bg-popover' : 'flex flex-row items-end gap-2'}
      onSubmit={(event) => void form.handleSubmit((request) => add.mutate(request))(event)}
    >
      <div className={isPhone ? 'flex flex-col gap-2' : 'flex flex-1 flex-row items-start gap-2'}>
        {doesPickDepartment && (
          <Field className={isPhone ? '' : 'w-48 flex-none'}>
            <FieldLabel htmlFor={`${id}-department`}>{t('roles.manage.department')}</FieldLabel>
            <NativeSelect
              id={`${id}-department`}
              className="w-full"
              disabled={isFull}
              {...form.register('departmentId')}
            >
              {departments.map((department) => (
                <NativeSelectOption key={department.id} value={department.id}>
                  {department.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )}
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor={id}>{t('roles.manage.addLabel')}</FieldLabel>
          <Input
            id={id}
            placeholder={t('roles.manage.addPlaceholder')}
            aria-invalid={!!error}
            aria-describedby={`${id}-error`}
            disabled={isFull}
            {...form.register('name')}
          />
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      </div>
      <DialogActions
        isBesideFields
        main={{ label: t('roles.manage.addSubmit'), isSubmit: true, isDisabled: isFull || add.isPending }}
      />
    </form>
  );
}
