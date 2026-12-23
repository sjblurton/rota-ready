import { useState, type MouseEvent } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

function useShownDay(date: string) {
  const [isOpen, setIsOpen] = useState(false);
  const [shownDate, setShownDate] = useState(date);

  function changeOpen(isNextOpen: boolean) {
    setShownDate(date);
    setIsOpen(isNextOpen);
  }

  function showOwnDayInstead(event: MouseEvent) {
    if (!isOpen || shownDate === date) {
      return;
    }
    event.preventDefault();
    setShownDate(date);
  }

  return { isOpen, changeOpen, shownDate, setShownDate, showOwnDayInstead };
}

export function useDaySheet(date: string) {
  const isPhone = usePhoneLayout();
  const shownDay = useShownDay(date);
  return { isPhone, ...shownDay };
}
