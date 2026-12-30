import type { StaffMember } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { useAskToArchiveStaffMember } from '@/features/staff-members/components/staff-page/staff-table/use-ask-to-archive-staff-member/use-ask-to-archive-staff-member';

interface UseStaffPhoneMoreArguments {
  venueId: string;
  staffMember: StaffMember;
  onArchived: () => void;
}

function useMoreScreen() {
  const [isOpen, setIsOpen] = useState(false);
  const focusGoesToQuestion = useRef(false);

  function changeOpen(isNextOpen: boolean) {
    focusGoesToQuestion.current = false;
    setIsOpen(isNextOpen);
  }
  function closeToAsk() {
    focusGoesToQuestion.current = true;
    setIsOpen(false);
  }
  function leaveFocusToQuestion(event: Event) {
    if (focusGoesToQuestion.current) {
      event.preventDefault();
    }
  }

  return { isOpen, changeOpen, closeToAsk, leaveFocusToQuestion };
}

export function useStaffPhoneMore({ venueId, staffMember, onArchived }: UseStaffPhoneMoreArguments) {
  const { closeToAsk, ...screen } = useMoreScreen();
  const moreButton = useRef<HTMLButtonElement>(null);
  const ask = useAskToArchiveStaffMember({
    venueId,
    staffMember,
    onArchived,
    focusIfOpenerGone: () => moreButton.current,
  });

  function archive() {
    closeToAsk();
    ask();
  }

  return { ...screen, moreButton, archive };
}
