import { newRoleSchema, ROLE_LIMIT, type Role } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { FieldError } from '@/components/field-error/field-error';
import { FocusOnMount } from '@/components/focus-on-mount/focus-on-mount';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/shadcn/components/ui/dialog';
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useAddRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

type AddRoleFormProps = { venueId: string } & (
  { layout: 'row' } | { layout: 'dialog'; onDone: (role: Role) => void; onCancel: () => void }
);

export function AddRoleForm(props: AddRoleFormProps) {
  const { venueId } = props;
  const { t } = useTranslation();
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
  const add = useAddRole(venueId, {
    form,
    onSuccess: (role) => {
      if (props.layout === 'dialog') {
        props.onDone(role);
        return;
      }
      form.resetField('name');
    },
  });
  const error = form.formState.errors.name;
  const isFull = roles.length >= ROLE_LIMIT;

  const departmentField = doesPickDepartment && (
    <Field className={props.layout === 'row' ? 'sm:w-48 sm:flex-none' : ''}>
      <FieldLabel htmlFor={`${id}-department`}>{t('roles.manage.department')}</FieldLabel>
      <NativeSelect id={`${id}-department`} className="w-full" disabled={isFull} {...form.register('departmentId')}>
        {departments.map((department) => (
          <NativeSelectOption key={department.id} value={department.id}>
            {department.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );

  const nameInput = (
    <Input
      id={id}
      placeholder={t('roles.manage.addPlaceholder')}
      aria-invalid={!!error}
      aria-describedby={`${id}-error`}
      disabled={isFull}
      {...form.register('name')}
    />
  );

  const submit = (
    <Button type="submit" variant={props.layout === 'row' ? 'outline' : 'default'} disabled={isFull || add.isPending}>
      {t('roles.manage.addSubmit')}
    </Button>
  );

  return (
    <form
      noValidate
      className="flex flex-col gap-2"
      onSubmit={(event) => void form.handleSubmit((request) => add.mutate(request))(event)}
    >
      {props.layout === 'row' && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          {departmentField}
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor={id}>{t('roles.manage.addLabel')}</FieldLabel>
            <div className="flex gap-2">
              {nameInput}
              {submit}
            </div>
            <FieldError id={`${id}-error`} errors={[error]} />
          </Field>
        </div>
      )}
      {props.layout === 'dialog' && (
        <>
          <FocusOnMount setFocus={form.setFocus} name="name" />
          <DialogBody>
            <FieldGroup>
              <Field data-invalid={!!error}>
                <FieldLabel htmlFor={id}>{t('roles.manage.addLabel')}</FieldLabel>
                {nameInput}
                <FieldError id={`${id}-error`} errors={[error]} />
              </Field>
              {departmentField}
            </FieldGroup>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={props.onCancel}>
              {t('roles.manage.cancel')}
            </Button>
            {submit}
          </DialogFooter>
        </>
      )}
    </form>
  );
}
