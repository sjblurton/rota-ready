import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { draftAnnouncement } from '@/features/rota/components/rota-page/draft-announcement/draft-announcement';
import { DraftWithAiPanel } from '@/features/rota/components/rota-page/draft-with-ai-panel/draft-with-ai-panel';
import { PhoneDraftContext } from '@/features/rota/components/rota-page/use-phone-draft/use-phone-draft';
import {
  draftStatus,
  useDraftWithAi,
  type DraftState,
} from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface PhoneDraftProps {
  rotaRef: RotaRef;
  children: ReactNode;
}

export function PhoneDraft({ rotaRef, children }: PhoneDraftProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const openState = useRef(false);
  const returnFocusTo = useRef<HTMLElement | null>(null);

  function changeOpen(isNextOpen: boolean) {
    openState.current = isNextOpen;
    setIsOpen(isNextOpen);
  }

  function tellWhenItEndsOutOfSight(ended: DraftState) {
    if (openState.current) {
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
    returnFocusTo.current?.focus();
  }

  return (
    <PhoneDraftContext value={{ state: controls.state, open }}>
      {children}
      <FormDialog
        open={isOpen}
        onOpenChange={changeOpen}
        onCloseAutoFocus={giveFocusBack}
        title={t('rota.draft.title')}
        description={t('rota.draft.description')}
      >
        <DraftWithAiPanel rotaRef={rotaRef} controls={controls} isInDialog />
      </FormDialog>
    </PhoneDraftContext>
  );
}
