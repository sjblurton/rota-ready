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
import { DeclineShiftForm } from './decline-shift-form/decline-shift-form';

interface DeclineShiftDialogProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
  times: string;
}

export function DeclineShiftDialog({ token, shift, day, times }: DeclineShiftDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={t('staffLink.page.declineLabel', { day })}>
          {t('staffLink.page.decline')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('staffLink.page.declineTitle', { day })}</DialogTitle>
          <DialogDescription>{t('staffLink.page.declineDescription', { times })}</DialogDescription>
        </DialogHeader>
        <DeclineShiftForm token={token} shift={shift} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
