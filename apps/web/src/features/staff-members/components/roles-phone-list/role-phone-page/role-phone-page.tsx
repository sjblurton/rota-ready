import { moveRoleSchema, renameRoleSchema, type Department, type Role } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type SyntheticEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { FieldError } from '@/components/field-error/field-error';
import { MergeRoleForm } from '@/features/staff-members/components/merge-role-form/merge-role-form';
import {
  useIsChangingRole,
  useMoveRole,
  useRenameRole,
} from '@/features/staff-members/queries/role-mutations/role-mutations';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/shadcn/components/ui/dialog';
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { ArchiveRoleDialog } from './archive-role-dialog/archive-role-dialog';

const editRoleSchema = renameRoleSchema.extend(moveRoleSchema.shape);

type RolePhonePageProps = {
  venueId: string;
  role: Role;
  roles: Role[];
  departments: Department[];
  onDone: () => void;
};

export function RolePhonePage({ venueId, role, roles, departments, onDone }: RolePhonePageProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({
    resolver: zodResolver(editRoleSchema),
    defaultValues: { name: role.name, departmentId: role.departmentId },
  });
  const rename = useRenameRole({ venueId, roleId: role.id }, { form });
  const move = useMoveRole({ venueId, roleId: role.id });
  const isChanging = useIsChangingRole(role.id);
  const [name, departmentId] = useWatch({ control: form.control, name: ['name', 'departmentId'] });
  const hasChanges = name.trim() !== role.name || departmentId !== role.departmentId;
  const formRef = useUnsavedChangesRef(hasChanges);
  const { errors, isSubmitting } = form.formState;
  const sameDepartment = roles.filter((other) => other.id !== role.id && other.departmentId === role.departmentId);

  useFocusOnMount(form.setFocus, 'name', { shouldSelect: true });

  async function save(request: { name: string; departmentId: string }, page: HTMLFormElement) {
    const renamed =
      request.name === role.name ||
      (await rename
        .mutateAsync({ name: request.name })
        .then(() => true)
        .catch(() => false));
    if (!renamed) {
      return;
    }
    const moved =
      request.departmentId === role.departmentId ||
      (await move
        .mutateAsync({ departmentId: request.departmentId })
        .then(() => true)
        .catch(() => false));
    if (moved && page.isConnected) {
      onDone();
    }
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    const page = event.currentTarget;
    void form.handleSubmit((request) => save(request, page))(event);
  }

  return (
    <>
      <DialogBody>
        <div className="flex flex-col gap-6 divide-y [&>*:not(:last-child)]:pb-6">
          <form id={`${id}-form`} ref={formRef} noValidate onSubmit={submit}>
            <FieldGroup>
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor={`${id}-name`}>{t('roles.manage.newName', { name: role.name })}</FieldLabel>
                <Input
                  id={`${id}-name`}
                  aria-invalid={!!errors.name}
                  aria-describedby={`${id}-name-error`}
                  {...form.register('name')}
                />
                <FieldError id={`${id}-name-error`} errors={[errors.name]} />
              </Field>
              {departments.length > 1 && (
                <Field>
                  <FieldLabel htmlFor={`${id}-department`}>{t('roles.manage.department')}</FieldLabel>
                  <NativeSelect
                    id={`${id}-department`}
                    className="w-full"
                    aria-describedby={`${id}-hint`}
                    {...form.register('departmentId')}
                  >
                    {departments.map((department) => (
                      <NativeSelectOption key={department.id} value={department.id}>
                        {department.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <p id={`${id}-hint`} className="text-sm text-muted-foreground">
                    {t('roles.manage.moveHint', { name: role.name })}
                  </p>
                </Field>
              )}
            </FieldGroup>
          </form>
          {sameDepartment.length > 0 && (
            <MergeRoleForm
              key={role.departmentId}
              venueId={venueId}
              role={role}
              others={sameDepartment}
              layout="page"
              onDone={onDone}
            />
          )}
          <div>
            <ArchiveRoleDialog venueId={venueId} role={role} onDone={onDone} />
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button type="submit" form={`${id}-form`} disabled={!hasChanges || isChanging || isSubmitting}>
          {t('roles.manage.save')}
        </Button>
      </DialogFooter>
    </>
  );
}
