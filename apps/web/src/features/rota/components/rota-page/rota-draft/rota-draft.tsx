import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { draftAnnouncement } from '@/features/rota/components/rota-page/draft-announcement/draft-announcement';
import { DraftWithAiPanel } from '@/features/rota/components/rota-page/draft-with-ai-panel/draft-with-ai-panel';
import { RotaDraftContext } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';
import {
  draftStatus,
  useDraftWithAi,
  type DraftState,
} from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface RotaDraftProps {
  rotaRef: RotaRef;
  children: ReactNode;
}

export function RotaDraft({ rotaRef, children }: RotaDraftProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const [isOpen, setIsOpen] = useState(false);
  const shownState = useRef(false);
  const returnFocusTo = useRef<HTMLElement | null>(null);

  function tellWhetherShown(isShown: boolean) {
    shownState.current = isShown;
  }

  function changeOpen(isNextOpen: boolean) {
    tellWhetherShown(isNextOpen);
    setIsOpen(isNextOpen);
  }

  function tellWhenItEndsOutOfSight(ended: DraftState) {
    if (shownState.current) {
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
    changeOpen(true);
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
    <RotaDraftContext value={{ controls, open, tellWhetherShown }}>
      {children}
      {isPhone && (
        <FormDialog
          open={isOpen}
          onOpenChange={changeOpen}
          onCloseAutoFocus={giveFocusBack}
          title={t('rota.draft.title')}
          description={t('rota.draft.description')}
        >
          <DraftWithAiPanel rotaRef={rotaRef} controls={controls} isInDialog />
        </FormDialog>
      )}
    </RotaDraftContext>
  );
}
