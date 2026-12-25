import { mergeRoleSchema, type Role } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import type { SyntheticEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useIsChangingRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { useMergeRoleQuestion } from './use-merge-role-question/use-merge-role-question';

type UseMergeRoleFormArguments = { venueId: string; role: Role; others: Role[]; onMerged: () => void };

export function useMergeRoleForm({ venueId, role, others, onMerged }: UseMergeRoleFormArguments) {
  const form = useForm({ resolver: zodResolver(mergeRoleSchema), defaultValues: { intoRoleId: '' } });
  const askToMerge = useMergeRoleQuestion({ venueId, role, others, onMerged });
  const isChanging = useIsChangingRole(role.id);

  return {
    isChanging,
    register: form.register,
    setFocus: form.setFocus,
    intoError: form.formState.errors.intoRoleId,
    submit: (event: SyntheticEvent<HTMLFormElement>) => void form.handleSubmit(askToMerge)(event),
  };
}
