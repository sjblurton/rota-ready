import { moveRoleSchema, type Department, type Role } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { FocusOnMount } from '@/components/focus-on-mount/focus-on-mount';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useMoveRole } from '@/features/staff-members/queries/role-mutations/role-mutations';

type MoveRoleFormProps = {
  venueId: string;
  role: Role;
  others: Department[];
  onDone: () => void;
} & ({ layout: 'row' } | { layout: 'page'; formId: string; onUnsavedChange: (isUnsaved: boolean) => void });

export function MoveRoleForm(props: MoveRoleFormProps) {
  const { venueId, role, others, onDone } = props;
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({ resolver: zodResolver(moveRoleSchema), defaultValues: { departmentId: '' } });
  const move = useMoveRole(
    { venueId, roleId: role.id },
    {
      onSuccess: () => {
        form.reset();
        onDone();
      },
    },
  );
  const error = form.formState.errors.departmentId;

  const formRef = useUnsavedChangesRef(form.formState.isDirty);

  return (
    <form
      id={props.layout === 'page' ? props.formId : undefined}
      ref={formRef}
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => void form.handleSubmit((request) => move.mutate(request))(event)}
    >
      {props.layout === 'row' && <FocusOnMount setFocus={form.setFocus} name="departmentId" />}
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={id}>{t('roles.manage.moveTo', { name: role.name })}</FieldLabel>
        <NativeSelect
          id={id}
          className="w-full"
          aria-invalid={!!error}
          aria-describedby={`${id}-hint ${id}-error`}
          {...form.register('departmentId', {
            onChange: (event: ChangeEvent<HTMLSelectElement>) => {
              if (props.layout === 'page') {
                props.onUnsavedChange(event.target.value !== '');
              }
            },
          })}
        >
          <NativeSelectOption value="">{t('roles.manage.chooseDepartment')}</NativeSelectOption>
          {others.map((department) => (
            <NativeSelectOption key={department.id} value={department.id}>
              {department.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {t('roles.manage.moveHint', { name: role.name })}
        </p>
        <FieldError id={`${id}-error`} errors={[error]} />
      </Field>
      {props.layout === 'row' && (
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            {t('roles.manage.cancel')}
          </Button>
          <Button type="submit" disabled={move.isPending}>
            {t('roles.manage.moveSubmit')}
          </Button>
        </div>
      )}
    </form>
  );
}
