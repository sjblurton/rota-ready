import { useRef, useState } from 'react';
import { useDaySheetHeading } from '@/features/rota/components/rota-page/rota-grid/day-sheet-heading/day-sheet-heading';
import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';

function useOpening() {
  const [isOpen, setIsOpen] = useState(false);
  const [opening, setOpening] = useState(0);
  const openForOwner = useRef(false);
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

function useFocusAfterClosing() {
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

  return { trigger, focusWorkingHeadingWhenTriggerIsGone };
}

export function useEditShiftDialog() {
  const opening = useOpening();
  const focus = useFocusAfterClosing();
  return { ...opening, ...focus };
}
