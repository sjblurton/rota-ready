import { moveRoleSchema, renameRoleSchema, type Role } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import type { SyntheticEvent } from 'react';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import {
  useIsChangingRole,
  useMoveRole,
  useRenameRole,
} from '@/features/staff-members/queries/role-mutations/role-mutations';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { roleChanges, type RoleDetails } from './role-changes/role-changes';

const editRoleSchema = renameRoleSchema.extend(moveRoleSchema.shape);

type UseEditRoleArguments = { venueId: string; role: Role; onSaved: () => void };

export function useEditRole({ venueId, role, onSaved }: UseEditRoleArguments) {
  const { form, formRef, hasChanges } = useRoleDetailsForm(role);
  const { save, isChanging } = useSaveRole({ venueId, role, form });

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    const page = event.currentTarget;
    void form.handleSubmit(async (details) => {
      const isSaved = await save(details);
      if (isSaved && page.isConnected) {
        onSaved();
      }
    })(event);
  }

  return {
    formRef,
    register: form.register,
    errors: form.formState.errors,
    isSaveDisabled: !hasChanges || isChanging || form.formState.isSubmitting,
    submit,
  };
}

function useRoleDetailsForm(role: Role) {
  const form = useForm({
    resolver: zodResolver(editRoleSchema),
    defaultValues: { name: role.name, departmentId: role.departmentId },
  });
  const [name, departmentId] = useWatch({ control: form.control, name: ['name', 'departmentId'] });
  const changes = roleChanges(role, { name, departmentId });
  const hasChanges = changes.name !== undefined || changes.departmentId !== undefined;
  const isSaving = useIsChangingRole(role.id);
  const formRef = useUnsavedChangesRef({ hasChanges, isSaving });

  useFocusOnMount(form.setFocus, 'name', { shouldSelect: true });

  return { form, formRef, hasChanges };
}

type UseSaveRoleArguments = { venueId: string; role: Role; form: UseFormReturn<RoleDetails> };

function useSaveRole({ venueId, role, form }: UseSaveRoleArguments) {
  const rename = useRenameRole({ venueId, roleId: role.id }, { form });
  const move = useMoveRole({ venueId, roleId: role.id });
  const isChanging = useIsChangingRole(role.id);

  async function save(details: RoleDetails) {
    const { name, departmentId } = roleChanges(role, details);
    const isRenamed =
      name === undefined ||
      (await rename
        .mutateAsync({ name })
        .then(() => true)
        .catch(() => false));
    if (!isRenamed) {
      return false;
    }
    return (
      departmentId === undefined ||
      (await move
        .mutateAsync({ departmentId })
        .then(() => true)
        .catch(() => false))
    );
  }

  return { save, isChanging };
}
