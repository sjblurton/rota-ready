import type { Role } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { useArchiveRole, useIsChangingRole } from '@/features/staff-members/queries/role-mutations/role-mutations';

type ArchiveRoleDialogProps = { venueId: string; role: Role; onDone: () => void };

export function ArchiveRoleDialog({ venueId, role, onDone }: ArchiveRoleDialogProps) {
  const { t } = useTranslation();
  const archive = useArchiveRole({ venueId, roleId: role.id }, { onSuccess: onDone });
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

  return (
    <Button
      type="button"
      variant="outline"
      className="h-11 w-full text-destructive"
      aria-haspopup="dialog"
      disabled={isChanging}
      onClick={ask}
    >
      {t('roles.manage.archiveLabel', { name: role.name })}
    </Button>
  );
}
