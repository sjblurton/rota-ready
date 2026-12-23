import { ROLE_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { AddRoleForm } from '@/features/staff-members/components/add-role-form/add-role-form';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { Button } from '@/shadcn/components/ui/button';
import { DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shadcn/components/ui/dialog';

export function AddRoleDialog({ venueId, ref }: { venueId: string; ref: Ref<HTMLButtonElement> }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button ref={ref} disabled={roles.length >= ROLE_LIMIT}>
          {t('roles.onPhone.addButton')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('roles.onPhone.addButton')}</DialogTitle>
          <DialogDescription>{t('roles.onPhone.addDescription')}</DialogDescription>
        </DialogHeader>
        <AddRoleForm venueId={venueId} layout="dialog" onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
