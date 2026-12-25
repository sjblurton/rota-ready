import type { ReactNode, RefObject } from 'react';
import { DaySheetOpenerContext } from '@/features/rota/components/day-sheet-trigger/day-sheet-trigger';
import { DaySheetContent } from './day-sheet-content/day-sheet-content';
import { DaySheetRoot } from './day-sheet-root/day-sheet-root';
import { useDaySheet } from './use-day-sheet';

export interface ShownDay {
  date: string;
  onDateChange: (date: string) => void;
  workingHeadingRef: RefObject<HTMLHeadingElement | null>;
}

interface DaySheetFrameProps {
  renderDay: (day: ShownDay) => ReactNode;
  children: ReactNode;
}

export function DaySheetFrame({ renderDay, children }: DaySheetFrameProps) {
  const {
    sheetId,
    shownDate,
    showDate,
    clickHeading,
    registerHeading,
    changeOpen,
    focusShownHeading,
    workingHeadingRef,
  } = useDaySheet();

  return (
    <DaySheetRoot sheetId={sheetId} open={shownDate !== undefined} onOpenChange={changeOpen}>
      <DaySheetOpenerContext value={{ shownDate, clickHeading, registerHeading }}>{children}</DaySheetOpenerContext>
      {shownDate && (
        <DaySheetContent onCloseAutoFocus={focusShownHeading}>
          {renderDay({ date: shownDate, onDateChange: showDate, workingHeadingRef })}
        </DaySheetContent>
      )}
    </DaySheetRoot>
  );
}
