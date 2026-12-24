import type { StaffLinkShift } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { AskForCoverForm } from './ask-for-cover-form/ask-for-cover-form';

interface AskForCoverDialogProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
  times: string;
}

export function AskForCoverDialog({ token, shift, day, times }: AskForCoverDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={t('staffLink.page.askForCoverLabel', { day })}>
          {t('staffLink.page.askForCover')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('staffLink.page.askForCoverTitle', { day })}</DialogTitle>
          <DialogDescription>{t('staffLink.page.askForCoverDescription', { times })}</DialogDescription>
        </DialogHeader>
        <AskForCoverForm token={token} shift={shift} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
