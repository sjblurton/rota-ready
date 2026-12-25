import { useRef, useState, type MouseEvent } from 'react';
import { useSideSheet } from '@/lib/side-sheets/side-sheets';
import { useElementReferences } from '@/lib/use-element-references/use-element-references';

export function useDaySheet() {
  const { sheetId, open, setOpen } = useSideSheet();
  const [date, setDate] = useState('');
  const workingHeadingRef = useRef<HTMLHeadingElement>(null);
  const headings = useElementReferences();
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
    headings.focus(date);
  }

  return {
    sheetId,
    shownDate,
    showDate: setDate,
    clickHeading,
    registerHeading: headings.register,
    changeOpen: setOpen,
    focusShownHeading,
    workingHeadingRef,
  };
}
