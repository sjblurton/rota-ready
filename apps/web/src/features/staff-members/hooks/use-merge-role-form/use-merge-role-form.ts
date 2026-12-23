import { mergeRoleSchema } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import type { SyntheticEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useIsChangingRole, useMergeRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import type { RoleRef } from '@/features/staff-members/queries/role-queries/role-queries';

export function useMergeRoleForm(role: RoleRef, { onMerged }: { onMerged: () => void }) {
  const form = useForm({ resolver: zodResolver(mergeRoleSchema), defaultValues: { intoRoleId: '' } });
  const merge = useMergeRole(role, { onSuccess: onMerged });
  const isChanging = useIsChangingRole(role.roleId);

  return {
    isChanging,
    isDirty: form.formState.isDirty,
    register: form.register,
    setFocus: form.setFocus,
    intoError: form.formState.errors.intoRoleId,
    submit: (event: SyntheticEvent<HTMLFormElement>) =>
      void form.handleSubmit((request) => merge.mutate(request))(event),
  };
}
