import { ROLE_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { AddRoleForm } from '@/features/staff-members/components/add-role-form/add-role-form';
import { RoleList } from './role-list/role-list';

export function ManageRolesDialog({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const [open, setOpen] = useState(false);

  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button size="sm" variant="outline">
          {t('roles.manage.button')}
        </Button>
      }
      title={t('roles.manage.title')}
      description={t('roles.manage.description')}
      size="wide"
    >
      <RoleList venueId={venueId} />
      <AddRoleForm venueId={venueId} layout="row" />
      <p className="text-sm text-muted-foreground">
        {t('roles.manage.count', { count: roles.length, limit: ROLE_LIMIT })}
      </p>
    </FormDialog>
  );
}
