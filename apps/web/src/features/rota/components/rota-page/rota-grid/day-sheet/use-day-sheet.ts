import { useState } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

function useShownDay(date: string) {
  const [isOpen, setIsOpen] = useState(false);
  const [shownDate, setShownDate] = useState(date);

  function changeOpen(isNextOpen: boolean) {
    setShownDate(date);
    setIsOpen(isNextOpen);
  }

  return { isOpen, changeOpen, shownDate, setShownDate };
}

export function useDaySheet(date: string) {
  const isPhone = usePhoneLayout();
  const shownDay = useShownDay(date);
  return { isPhone, ...shownDay };
}
