import { renameRoleSchema, type Role } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { useRenameRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';

type RenameRoleFormProps = {
  venueId: string;
  role: Role;
  onDone: () => void;
} & ({ layout: 'row' } | { layout: 'page'; formId: string; onUnsavedChange: (isUnsaved: boolean) => void });

export function RenameRoleForm(props: RenameRoleFormProps) {
  const { venueId, role, onDone } = props;
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({ resolver: zodResolver(renameRoleSchema), defaultValues: { name: role.name } });
  const rename = useRenameRole(
    { venueId, roleId: role.id },
    {
      form,
      onSuccess: (renamed) => {
        form.reset({ name: renamed.name });
        onDone();
      },
    },
  );
  const error = form.formState.errors.name;

  useFocusOnMount(form.setFocus, 'name', { shouldSelect: true });

  const formRef = useUnsavedChangesRef(form.formState.isDirty);

  return (
    <form
      id={props.layout === 'page' ? props.formId : undefined}
      ref={formRef}
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => void form.handleSubmit((request) => rename.mutate(request))(event)}
    >
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={id}>{t('roles.manage.newName', { name: role.name })}</FieldLabel>
        <Input
          id={id}
          aria-invalid={!!error}
          aria-describedby={`${id}-error`}
          {...form.register('name', {
            onChange: (event: ChangeEvent<HTMLInputElement>) => {
              if (props.layout === 'page') {
                props.onUnsavedChange(event.target.value.trim() !== role.name);
              }
            },
          })}
        />
        <FieldError id={`${id}-error`} errors={[error]} />
      </Field>
      {props.layout === 'row' && (
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            {t('roles.manage.cancel')}
          </Button>
          <Button type="submit" disabled={rename.isPending}>
            {t('roles.manage.save')}
          </Button>
        </div>
      )}
    </form>
  );
}
