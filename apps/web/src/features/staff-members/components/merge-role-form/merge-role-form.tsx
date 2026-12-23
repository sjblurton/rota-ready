import { mergeRoleSchema, type Role } from '@rota-ready/shared';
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
import { useIsChangingRole, useMergeRole } from '@/features/staff-members/queries/role-mutations/role-mutations';

type MergeRoleFormProps = {
  venueId: string;
  role: Role;
  others: Role[];
  onDone: () => void;
} & ({ layout: 'row' } | { layout: 'page'; onUnsavedChange: (isUnsaved: boolean) => void });

export function MergeRoleForm(props: MergeRoleFormProps) {
  const { venueId, role, others, onDone } = props;
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({ resolver: zodResolver(mergeRoleSchema), defaultValues: { intoRoleId: '' } });
  const merge = useMergeRole({ venueId, roleId: role.id }, { onSuccess: onDone });
  const error = form.formState.errors.intoRoleId;
  const isChanging = useIsChangingRole(role.id);

  const formRef = useUnsavedChangesRef(form.formState.isDirty);

  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => void form.handleSubmit((request) => merge.mutate(request))(event)}
    >
      {props.layout === 'row' && <FocusOnMount setFocus={form.setFocus} name="intoRoleId" />}
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={id}>{t('roles.manage.mergeInto', { name: role.name })}</FieldLabel>
        <NativeSelect
          id={id}
          className="w-full"
          aria-invalid={!!error}
          aria-describedby={`${id}-hint ${id}-error`}
          {...form.register('intoRoleId', {
            onChange: (event: ChangeEvent<HTMLSelectElement>) => {
              if (props.layout === 'page') {
                props.onUnsavedChange(event.target.value !== '');
              }
            },
          })}
        >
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
      <div className="flex justify-end gap-2">
        {props.layout === 'row' && (
          <Button type="button" variant="outline" onClick={onDone}>
            {t('roles.manage.cancel')}
          </Button>
        )}
        <Button type="submit" disabled={isChanging}>
          {t('roles.manage.mergeSubmit')}
        </Button>
      </div>
    </form>
  );
}
