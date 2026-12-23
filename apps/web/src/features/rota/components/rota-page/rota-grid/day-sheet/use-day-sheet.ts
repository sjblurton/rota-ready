import { useRef, useState, type MouseEvent } from 'react';
import { dayHeadingId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';

export function useDaySheet() {
  const [shownDate, setShownDate] = useState<string>();
  const lastShownDateRef = useRef('');
  const workingHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusTargets = useRotaFocusTargets();

  function showDate(date: string) {
    lastShownDateRef.current = date;
    setShownDate(date);
  }

  function clickHeading(date: string, event: MouseEvent) {
    if (shownDate === date) {
      return;
    }
    if (shownDate === undefined) {
      lastShownDateRef.current = date;
      return;
    }
    event.preventDefault();
    showDate(date);
    workingHeadingRef.current?.focus();
  }

  function changeOpen(isNextOpen: boolean) {
    setShownDate(isNextOpen ? lastShownDateRef.current : undefined);
  }

  function focusShownHeading(event: Event) {
    event.preventDefault();
    focusTargets.focus(dayHeadingId(lastShownDateRef.current));
  }

  return { shownDate, showDate, clickHeading, changeOpen, focusShownHeading, workingHeadingRef };
}
