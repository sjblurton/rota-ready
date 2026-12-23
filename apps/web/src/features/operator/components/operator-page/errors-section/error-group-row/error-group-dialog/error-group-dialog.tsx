import type { ErrorGroup } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { ErrorGroupDetails } from './error-group-details/error-group-details';

export function ErrorGroupDialog({ group }: { group: ErrorGroup }) {
  const { t } = useTranslation();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t('operator.errors.open')}
          <span className="sr-only"> {group.message}</span>
        </Button>
      </DialogTrigger>
      <DialogContent size="widest">
        <DialogHeader>
          <DialogTitle>{t('operator.errors.dialog.title')}</DialogTitle>
          <DialogDescription>{group.message}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <ErrorGroupDetails groupId={group.id} />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
