import type { Role } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { AddRoleDialogForm } from './add-role-dialog-form/add-role-dialog-form';
import { useAddRoleDialog } from './use-add-role-dialog/use-add-role-dialog';

function focusTheName(event: Event) {
  const name = event.currentTarget instanceof HTMLElement && event.currentTarget.querySelector('input');
  if (!name) {
    return;
  }
  event.preventDefault();
  name.focus();
}

type AddRoleDialogProps = {
  venueId: string;
  children: ReactNode;
  onFull: (addedRoleId: string) => void;
  onAdded?: (role: Role) => void;
};

export function AddRoleDialog({ venueId, children, onFull, onAdded }: AddRoleDialogProps) {
  const { t } = useTranslation();
  const dialog = useAddRoleDialog(venueId, { onFull, ...(onAdded && { onAdded }) });

  return (
    <Dialog open={dialog.open} onOpenChange={dialog.setOpen}>
      <DialogTrigger asChild disabled={dialog.isFull}>
        {children}
      </DialogTrigger>
      <DialogContent onOpenAutoFocus={focusTheName} onCloseAutoFocus={dialog.moveFocusIfFull}>
        <DialogHeader>
          <DialogTitle>{t('roles.onPhone.addButton')}</DialogTitle>
          <DialogDescription>{t('roles.onPhone.addDescription')}</DialogDescription>
        </DialogHeader>
        <AddRoleDialogForm venueId={venueId} onAdded={dialog.finish} />
      </DialogContent>
    </Dialog>
  );
}
