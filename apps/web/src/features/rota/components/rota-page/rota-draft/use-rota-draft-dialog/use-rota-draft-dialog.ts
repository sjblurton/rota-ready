import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { draftAnnouncement } from '@/features/rota/components/rota-page/draft-announcement/draft-announcement';
import {
  draftStatus,
  useDraftWithAi,
  type DraftState,
} from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

function useDraftAnnouncedOutOfSight(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);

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
  return { panel, controls };
}

function useDraftDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const returnFocusTo = useRef<HTMLElement | null>(null);
  const moreButton = useRef<HTMLButtonElement>(null);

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
    moreButton.current?.focus();
  }

  return { isOpen, setIsOpen, open, giveFocusBack, moreButton };
}

export function useRotaDraftDialog(rotaRef: RotaRef) {
  const isPhone = usePhoneLayout();
  const { panel, controls } = useDraftAnnouncedOutOfSight(rotaRef);
  const dialog = useDraftDialog();
  return { isPhone, panel, controls, ...dialog };
}
