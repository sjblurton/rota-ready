import type { MergeRole, Role } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useMergeRole } from '@/features/staff-members/queries/role-mutations/role-mutations';

type UseMergeRoleQuestionArguments = { venueId: string; role: Role; others: Role[]; onMerged: () => void };

export function useMergeRoleQuestion({ venueId, role, others, onMerged }: UseMergeRoleQuestionArguments) {
  const { t } = useTranslation();
  const merge = useMergeRole({ venueId, roleId: role.id }, { onSuccess: onMerged });

  return (request: MergeRole) => {
    const names = { from: role.name, into: others.find(({ id }) => id === request.intoRoleId)?.name };
    askToConfirm({
      actionKey: `merge-role:${role.id}`,
      title: t('roles.manage.mergeTitle', names),
      consequence: t('roles.manage.mergeConsequence', names),
      confirmLabel: t('roles.manage.mergeSubmit'),
      kind: 'destructive',
      onConfirm: () => merge.mutateAsync(request),
    });
  };
}
