import type { ReactNode } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DaySheetOpenerContext } from '../day-sheet-trigger/day-sheet-trigger';
import { DaySheetBody } from './day-sheet-body/day-sheet-body';
import { DaySheetContent } from './day-sheet-content/day-sheet-content';
import { DaySheetDayButtons } from './day-sheet-day-buttons/day-sheet-day-buttons';
import { DaySheetHeader } from './day-sheet-header/day-sheet-header';
import { DaySheetRoot } from './day-sheet-root/day-sheet-root';
import { useDaySheet } from './use-day-sheet';

interface DaySheetProps {
  rotaRef: RotaRef;
  today: string;
  children: ReactNode;
}

export function DaySheet({ rotaRef, today, children }: DaySheetProps) {
  const { sheetId, shownDate, showDate, clickHeading, changeOpen, focusShownHeading, workingHeadingRef } =
    useDaySheet();

  return (
    <DaySheetRoot sheetId={sheetId} open={shownDate !== undefined} onOpenChange={changeOpen}>
      <DaySheetOpenerContext value={{ shownDate, clickHeading }}>{children}</DaySheetOpenerContext>
      {shownDate && (
        <DaySheetContent onCloseAutoFocus={focusShownHeading}>
          <DaySheetHeader rotaRef={rotaRef} today={today} date={shownDate} />
          <DaySheetBody rotaRef={rotaRef} today={today} date={shownDate} headingRef={workingHeadingRef} />
          <DaySheetDayButtons rotaRef={rotaRef} today={today} date={shownDate} onDateChange={showDate} />
        </DaySheetContent>
      )}
    </DaySheetRoot>
  );
}
