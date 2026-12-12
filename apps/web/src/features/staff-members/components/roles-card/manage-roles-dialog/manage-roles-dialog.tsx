import { ROLE_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { AddRoleForm } from './add-role-form/add-role-form';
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
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('roles.manage.title')}</DialogTitle>
          <DialogDescription>{t('roles.manage.description')}</DialogDescription>
        </DialogHeader>
        <RoleList venueId={venueId} />
        <AddRoleForm venueId={venueId} />
        <p className="text-sm text-muted-foreground">
          {t('roles.manage.count', { count: roles.length, limit: ROLE_LIMIT })}
        </p>
      </DialogContent>
    </Dialog>
  );
}
