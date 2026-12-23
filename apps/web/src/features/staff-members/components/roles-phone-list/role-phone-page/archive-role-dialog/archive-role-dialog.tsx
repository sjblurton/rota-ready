import type { Role } from '@rota-ready/shared';
import { useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shadcn/components/ui/alert-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { useArchiveRole, useIsChangingRole } from '@/features/staff-members/queries/role-mutations/role-mutations';

type ArchiveRoleDialogProps = { venueId: string; role: Role; onDone: () => void };

export function ArchiveRoleDialog({ venueId, role, onDone }: ArchiveRoleDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [refusedAsUsualRole, setRefusedAsUsualRole] = useState(false);
  const archive = useArchiveRole(
    { venueId, roleId: role.id },
    { onSuccess: onDone, onUsualRole: () => setRefusedAsUsualRole(true) },
  );

  const isChanging = useIsChangingRole(role.id);

  function confirm(event: MouseEvent) {
    event.preventDefault();
    archive.mutate();
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        setRefusedAsUsualRole(false);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" className="h-11 w-full text-destructive" disabled={isChanging}>
          {t('roles.manage.archiveLabel', { name: role.name })}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('roles.manage.archiveTitle', { name: role.name })}</AlertDialogTitle>
          <AlertDialogDescription>{t('roles.manage.archiveHint')}</AlertDialogDescription>
        </AlertDialogHeader>
        {refusedAsUsualRole && (
          <p role="alert" className="text-sm text-destructive">
            {t('errors.roleIsUsualRole')}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>{t('roles.manage.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={isChanging} onClick={confirm}>
            {t('roles.manage.archiveSubmit')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
