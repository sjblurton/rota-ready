import { ROLE_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { AddRoleForm } from '@/features/staff-members/components/add-role-form/add-role-form';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { Button } from '@/shadcn/components/ui/button';
import { DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shadcn/components/ui/dialog';

type AddRoleDialogProps = { venueId: string; ref: Ref<HTMLButtonElement>; onFull: (addedRoleId: string) => void };

export function AddRoleDialog({ venueId, ref, onFull }: AddRoleDialogProps) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const [open, setOpen] = useState(false);
  const addedRoleId = useRef<string>(undefined);
  const isFull = roles.length >= ROLE_LIMIT;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button ref={ref} disabled={isFull}>
          {t('roles.onPhone.addButton')}
        </Button>
      </DialogTrigger>
      <DialogContent
        onCloseAutoFocus={(event) => {
          if (!isFull || !addedRoleId.current) {
            return;
          }
          event.preventDefault();
          onFull(addedRoleId.current);
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('roles.onPhone.addButton')}</DialogTitle>
          <DialogDescription>{t('roles.onPhone.addDescription')}</DialogDescription>
        </DialogHeader>
        <AddRoleForm
          venueId={venueId}
          layout="dialog"
          onCancel={() => setOpen(false)}
          onDone={(role) => {
            addedRoleId.current = role.id;
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
