import type { Role } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { MergeRolePageForm } from './merge-role-page-form/merge-role-page-form';

type MergeRoleDialogProps = { venueId: string; role: Role; others: Role[]; onDone: () => void };

export function MergeRoleDialog({ venueId, role, others, onDone }: MergeRoleDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  function finish() {
    setIsOpen(false);
    onDone();
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="h-11 w-full text-base">
          {t('roles.onPhone.mergeButton')}
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t('roles.onPhone.mergeTitle', { name: role.name })}</DialogTitle>
        </DialogHeader>
        <MergeRolePageForm venueId={venueId} role={role} others={others} onMerged={finish} />
      </DialogContent>
    </Dialog>
  );
}
