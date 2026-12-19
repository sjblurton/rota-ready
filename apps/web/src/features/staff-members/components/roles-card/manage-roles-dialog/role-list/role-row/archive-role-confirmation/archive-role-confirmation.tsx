import type { Role } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useArchiveRole } from '@/features/staff-members/queries/role-mutations/role-mutations';

interface ArchiveRoleConfirmationProps {
  venueId: string;
  role: Role;
  onDone: () => void;
}

export function ArchiveRoleConfirmation({ venueId, role, onDone }: ArchiveRoleConfirmationProps) {
  const { t } = useTranslation();
  const [refusedAsUsualRole, setRefusedAsUsualRole] = useState(false);
  const archive = useArchiveRole(
    { venueId, roleId: role.id },
    {
      onSuccess: onDone,
      onUsualRole: () => setRefusedAsUsualRole(true),
    },
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="font-medium">{t('roles.manage.archiveTitle', { name: role.name })}</span>{' '}
        <span className="text-muted-foreground">{t('roles.manage.archiveHint')}</span>
      </p>
      {refusedAsUsualRole && (
        <p role="alert" className="text-sm text-destructive">
          {t('errors.roleIsUsualRole')}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('roles.manage.cancel')}
        </Button>
        <Button type="button" variant="destructive" disabled={archive.isPending} onClick={() => archive.mutate()}>
          {t('roles.manage.archiveSubmit')}
        </Button>
      </div>
    </div>
  );
}
