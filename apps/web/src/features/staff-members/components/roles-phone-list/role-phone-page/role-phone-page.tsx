import type { Department, Role } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/components/input/input';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { ArchiveRoleDialog } from './archive-role-dialog/archive-role-dialog';
import { MergeRolePageForm } from './merge-role-page-form/merge-role-page-form';
import { useEditRole } from './use-edit-role/use-edit-role';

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
  const { formRef, register, errors, isSaveDisabled, submit } = useEditRole({ venueId, role, onSaved: onDone });
  const others = roles.filter((other) => other.id !== role.id && other.departmentId === role.departmentId);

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
                  {...register('name')}
                />
                <FieldError id={`${id}-name-error`} errors={[errors.name]} />
              </Field>
              {departments.length > 1 && (
                <Field>
                  <FieldLabel htmlFor={`${id}-department`}>{t('roles.manage.department')}</FieldLabel>
                  <NativeSelect
                    id={`${id}-department`}
                    look="full"
                    aria-describedby={`${id}-hint`}
                    {...register('departmentId')}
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
          {others.length > 0 && (
            <MergeRolePageForm key={role.departmentId} venueId={venueId} role={role} others={others} onDone={onDone} />
          )}
          <div>
            <ArchiveRoleDialog venueId={venueId} role={role} onDone={onDone} />
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button type="submit" form={`${id}-form`} disabled={isSaveDisabled}>
          {t('roles.manage.save')}
        </Button>
      </DialogFooter>
    </>
  );
}
