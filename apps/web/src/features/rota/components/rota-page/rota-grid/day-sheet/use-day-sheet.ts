import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

let openDaySheet: { shownDate: string; close: () => void } | undefined;

function useShownDay(date: string) {
  const [isOpen, setIsOpen] = useState(false);
  const [shownDate, setShownDate] = useState(date);
  const wasClosedByAnotherHeadingRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const sheet = {
      shownDate,
      close: () => {
        wasClosedByAnotherHeadingRef.current = true;
        setIsOpen(false);
      },
    };
    openDaySheet = sheet;
    return () => {
      if (openDaySheet === sheet) {
        openDaySheet = undefined;
      }
    };
  }, [isOpen, shownDate]);

  function changeOpen(isNextOpen: boolean) {
    wasClosedByAnotherHeadingRef.current = false;
    setShownDate(date);
    setIsOpen(isNextOpen);
  }

  function clickHeading(event: MouseEvent<HTMLButtonElement>) {
    if (isOpen && shownDate !== date) {
      event.preventDefault();
      setShownDate(date);
      return;
    }
    if (isOpen || openDaySheet?.shownDate !== date) {
      return;
    }
    event.preventDefault();
    event.currentTarget.focus();
    openDaySheet.close();
  }

  function keepFocusOnClickedHeading(event: Event) {
    if (wasClosedByAnotherHeadingRef.current) {
      event.preventDefault();
    }
  }

  return { isOpen, changeOpen, shownDate, setShownDate, clickHeading, keepFocusOnClickedHeading };
}

export function useDaySheet(date: string) {
  const isPhone = usePhoneLayout();
  const shownDay = useShownDay(date);
  return { isPhone, ...shownDay };
}
