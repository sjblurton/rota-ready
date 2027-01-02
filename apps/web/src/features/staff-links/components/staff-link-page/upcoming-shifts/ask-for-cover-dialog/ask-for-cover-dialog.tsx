import type { StaffLinkShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { AskForCoverForm } from './ask-for-cover-form/ask-for-cover-form';
import { useIsShiftRemoved } from './use-is-shift-removed/use-is-shift-removed';

export interface AskedAbout {
  shift: StaffLinkShift;
  day: string;
  times: string;
  openedBy: HTMLElement;
  onAnswered: () => void;
}

interface AskForCoverDialogProps {
  token: string;
  asked: AskedAbout | null;
  open: boolean;
  onClose: () => void;
}

export function AskForCoverDialog({ token, asked, open, onClose }: AskForCoverDialogProps) {
  const { t } = useTranslation();
  const isShiftRemoved = useIsShiftRemoved({ token, shiftId: asked?.shift.id });

  function focusWhatOpenedIt(event: Event) {
    event.preventDefault();
    if (asked?.openedBy.isConnected) {
      asked.openedBy.focus();
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      {asked && (
        <DialogContent onCloseAutoFocus={focusWhatOpenedIt}>
          <DialogHeader>
            <DialogTitle>{t('staffLink.page.askForCoverTitle', { day: asked.day })}</DialogTitle>
            <DialogDescription>
              {isShiftRemoved ? (
                <span role="alert" className="text-destructive">
                  {t('staffLink.page.coverShiftRemoved')}
                </span>
              ) : (
                t('staffLink.page.askForCoverDescription', { times: asked.times })
              )}
            </DialogDescription>
          </DialogHeader>
          <AskForCoverForm
            key={asked.shift.id}
            token={token}
            shift={asked.shift}
            onDone={onClose}
            onAnswered={asked.onAnswered}
            isShiftRemoved={isShiftRemoved}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}
