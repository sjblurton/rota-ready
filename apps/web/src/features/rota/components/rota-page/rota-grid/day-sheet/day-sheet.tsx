import type { ReactNode } from 'react';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { SideSheet } from '@/components/side-sheet/side-sheet';
import { SideSheetContent } from '@/components/side-sheet-content/side-sheet-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { SheetTrigger } from '@/shadcn/components/ui/sheet';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DaySheetBody } from './day-sheet-body/day-sheet-body';
import { DaySheetDayButtons } from './day-sheet-day-buttons/day-sheet-day-buttons';
import { DaySheetHeader } from './day-sheet-header/day-sheet-header';
import { useDaySheet } from './use-day-sheet';

interface DaySheetProps {
  rotaRef: RotaRef;
  today: string;
  date: string;
  children: ReactNode;
}

export function DaySheet({ rotaRef, today, date, children }: DaySheetProps) {
  const { isPhone, isOpen, changeOpen, shownDate, setShownDate, clickHeading, keepFocusOnClickedHeading } =
    useDaySheet(date);

  if (!isPhone) {
    return (
      <SideSheet open={isOpen} onOpenChange={changeOpen}>
        <SheetTrigger asChild onClick={clickHeading}>
          {children}
        </SheetTrigger>
        <SideSheetContent onCloseAutoFocus={keepFocusOnClickedHeading}>
          <DaySheetHeader rotaRef={rotaRef} today={today} date={shownDate} />
          <DaySheetBody rotaRef={rotaRef} today={today} date={shownDate} />
          <DaySheetDayButtons rotaRef={rotaRef} today={today} date={shownDate} onDateChange={setShownDate} />
        </SideSheetContent>
      </SideSheet>
    );
  }
  return (
    <Dialog open={isOpen} onOpenChange={changeOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DaySheetHeader rotaRef={rotaRef} today={today} date={shownDate} />
        <DaySheetBody rotaRef={rotaRef} today={today} date={shownDate} />
        <DaySheetDayButtons rotaRef={rotaRef} today={today} date={shownDate} onDateChange={setShownDate} />
      </DialogContent>
    </Dialog>
  );
}
