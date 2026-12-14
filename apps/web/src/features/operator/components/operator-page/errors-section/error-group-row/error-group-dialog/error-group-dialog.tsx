import type { ErrorGroup } from '@rota-ready/shared';
import { useState } from 'react';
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
import { ErrorGroupDetails } from './error-group-details/error-group-details';

export function ErrorGroupDialog({ group }: { group: ErrorGroup }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t('operator.errors.open')}
          <span className="sr-only"> {group.message}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('operator.errors.dialog.title')}</DialogTitle>
          <DialogDescription className="break-words">{group.message}</DialogDescription>
        </DialogHeader>
        <ErrorGroupDetails groupId={group.id} />
      </DialogContent>
    </Dialog>
  );
}
