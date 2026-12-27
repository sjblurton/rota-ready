import type { StaffLinkShift } from '@rota-ready/shared';
import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { AskForCoverForm } from './ask-for-cover-form/ask-for-cover-form';

type AskedAbout = { shift: StaffLinkShift; day: string; times: string };

interface AskForCoverDialogProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
  times: string;
  triggerRef: Ref<HTMLButtonElement>;
  onAnswered: () => void;
}

export function AskForCoverDialog({ token, shift, day, times, triggerRef, onAnswered }: AskForCoverDialogProps) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState<AskedAbout | null>(null);
  const asked = asking ?? { shift, day, times };

  return (
    <Dialog open={asking !== null} onOpenChange={(open) => setAsking(open ? { shift, day, times } : null)}>
      <DialogTrigger asChild>
        <Button
          ref={triggerRef}
          variant="outline"
          size="sm"
          className="max-lg:min-h-11"
          aria-label={t('staffLink.page.askForCoverLabel', { day })}
        >
          {t('staffLink.page.askForCover')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('staffLink.page.askForCoverTitle', { day: asked.day })}</DialogTitle>
          <DialogDescription>{t('staffLink.page.askForCoverDescription', { times: asked.times })}</DialogDescription>
        </DialogHeader>
        <AskForCoverForm token={token} shift={asked.shift} onDone={() => setAsking(null)} onAnswered={onAnswered} />
      </DialogContent>
    </Dialog>
  );
}
