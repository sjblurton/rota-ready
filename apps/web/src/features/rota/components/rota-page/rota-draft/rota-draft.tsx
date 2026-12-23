import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { draftAnnouncement } from '@/features/rota/components/rota-page/draft-announcement/draft-announcement';
import { DraftWithAiPanel } from '@/features/rota/components/rota-page/draft-with-ai-panel/draft-with-ai-panel';
import { RotaDraftContext } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';
import {
  draftStatus,
  useDraftWithAi,
  type DraftState,
} from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DialogDescription, DialogHeader, DialogTitle } from '@/shadcn/components/ui/dialog';

interface RotaDraftProps {
  rotaRef: RotaRef;
  children: ReactNode;
}

export function RotaDraft({ rotaRef, children }: RotaDraftProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const [isOpen, setIsOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const returnFocusTo = useRef<HTMLElement | null>(null);

  function tellWhenItEndsOutOfSight(ended: DraftState) {
    if (panel.current) {
      return;
    }
    const message = draftAnnouncement(t, ended);
    if (ended.status === draftStatus.failed) {
      toast.error(message);
      return;
    }
    toast(message);
  }

  const controls = useDraftWithAi(rotaRef, tellWhenItEndsOutOfSight);

  function open(focusAfterClose: HTMLElement | null) {
    returnFocusTo.current = focusAfterClose;
    setIsOpen(true);
  }

  function giveFocusBack(event: Event) {
    event.preventDefault();
    if (returnFocusTo.current?.isConnected) {
      returnFocusTo.current.focus();
      return;
    }
    document.querySelector<HTMLElement>('[data-phone-more]')?.focus();
  }

  return (
    <RotaDraftContext value={{ controls, open, panel }}>
      {children}
      {isPhone && (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent onCloseAutoFocus={giveFocusBack}>
            <DialogHeader>
              <DialogTitle>{t('rota.draft.title')}</DialogTitle>
              <DialogDescription className="break-words">{t('rota.draft.description')}</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <DraftWithAiPanel ref={panel} rotaRef={rotaRef} controls={controls} />
            </DialogBody>
          </DialogContent>
        </Dialog>
      )}
    </RotaDraftContext>
  );
}
