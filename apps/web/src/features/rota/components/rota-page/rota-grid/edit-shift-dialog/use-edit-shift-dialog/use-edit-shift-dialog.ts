import { useRef, useState } from 'react';
import { useDaySheetHeading } from '@/features/rota/components/rota-page/rota-grid/day-sheet-heading/day-sheet-heading';
import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';

function useOpening(isOpenOnMount: boolean) {
  const [isOpen, setIsOpen] = useState(isOpenOnMount);
  const [opening, setOpening] = useState(0);
  const openForOwner = useRef(isOpenOnMount);
  const leaveGuard = useLeaveGuard({ onLeave: close });

  function close() {
    openForOwner.current = false;
    setIsOpen(false);
  }

  function changeOpen(isNextOpen: boolean) {
    if (!isNextOpen) {
      leaveGuard.requestLeave();
      return;
    }
    setOpening((previous) => previous + 1);
    openForOwner.current = true;
    setIsOpen(true);
  }

  function isOpenForOwner() {
    return openForOwner.current;
  }

  return { isOpen, opening, changeOpen, close, isOpenForOwner, leaveGuard };
}

function useFocusAfterClosing(onClosed: (() => void) | undefined) {
  const trigger = useRef<HTMLButtonElement>(null);
  const daySheetHeading = useDaySheetHeading();

  function focusWorkingHeadingWhenTriggerIsGone(event: Event) {
    const heading = daySheetHeading?.current;
    if (!heading || trigger.current) {
      return;
    }
    event.preventDefault();
    heading.focus();
  }

  function onCloseAutoFocus(event: Event) {
    if (!onClosed) {
      focusWorkingHeadingWhenTriggerIsGone(event);
      return;
    }
    event.preventDefault();
    onClosed();
  }

  return { trigger, onCloseAutoFocus };
}

type UseEditShiftDialogArguments = { isOpenOnMount: boolean; onClosed: (() => void) | undefined };

export function useEditShiftDialog({ isOpenOnMount, onClosed }: UseEditShiftDialogArguments) {
  const opening = useOpening(isOpenOnMount);
  const focus = useFocusAfterClosing(onClosed);
  return { ...opening, ...focus };
}
