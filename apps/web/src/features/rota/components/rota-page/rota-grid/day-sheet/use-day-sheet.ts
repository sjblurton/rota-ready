import { useRef, useState, type MouseEvent } from 'react';
import { dayHeadingId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { useSideSheet } from '@/lib/side-sheets/side-sheets';

export function useDaySheet() {
  const { sheetId, open, setOpen } = useSideSheet();
  const [date, setDate] = useState('');
  const workingHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusTargets = useRotaFocusTargets();
  const shownDate = open ? date : undefined;

  function clickHeading(clickedDate: string, event: MouseEvent) {
    if (shownDate === undefined) {
      setDate(clickedDate);
      return;
    }
    if (shownDate === clickedDate) {
      return;
    }
    event.preventDefault();
    setDate(clickedDate);
    workingHeadingRef.current?.focus();
  }

  function focusShownHeading(event: Event) {
    event.preventDefault();
    focusTargets.focus(dayHeadingId(date));
  }

  return {
    sheetId,
    shownDate,
    showDate: setDate,
    clickHeading,
    changeOpen: setOpen,
    focusShownHeading,
    workingHeadingRef,
  };
}
