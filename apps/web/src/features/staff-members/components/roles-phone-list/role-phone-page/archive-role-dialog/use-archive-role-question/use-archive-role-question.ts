import type { Role } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useArchiveRole, useIsChangingRole } from '@/features/staff-members/queries/role-mutations/role-mutations';

type UseArchiveRoleQuestionArguments = { venueId: string; role: Role; onArchived: () => void };

export function useArchiveRoleQuestion({ venueId, role, onArchived }: UseArchiveRoleQuestionArguments) {
  const { t } = useTranslation();
  const archive = useArchiveRole({ venueId, roleId: role.id }, { onSuccess: onArchived });
  const isChanging = useIsChangingRole(role.id);

  function ask() {
    askToConfirm({
      actionKey: `archive-role:${role.id}`,
      title: t('roles.manage.archiveTitle', { name: role.name }),
      consequence: t('roles.manage.archiveHint'),
      confirmLabel: t('roles.manage.archiveSubmit'),
      kind: 'destructive',
      onConfirm: () => archive.mutateAsync(),
    });
  }

  return { ask, isChanging };
}
