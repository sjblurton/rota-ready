import { ROLE_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { AddRoleRow } from './add-role-row/add-role-row';
import { RoleList } from './role-list/role-list';

export function ManageRolesDialog({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          {t('roles.manage.button')}
        </Button>
      </DialogTrigger>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>{t('roles.manage.title')}</DialogTitle>
          <DialogDescription>{t('roles.manage.description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <RoleList venueId={venueId} />
          <AddRoleRow venueId={venueId} />
          <p className="text-sm text-muted-foreground">
            {t('roles.manage.count', { count: roles.length, limit: ROLE_LIMIT })}
          </p>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
