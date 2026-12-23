import { formatLocalDate } from '@rota-ready/shared';
import { useState, type ReactNode } from 'react';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shadcn/components/ui/dialog';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { WorkingCount } from './working-count/working-count';
import { DayAbout } from './day-about/day-about';
import { DaySheetBody } from './day-sheet-body/day-sheet-body';

interface DaySheetProps {
  rotaRef: RotaRef;
  today: string;
  date: string;
  children: ReactNode;
}

export function DaySheet({ rotaRef, today, date, children }: DaySheetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [shownDate, setShownDate] = useState(date);

  function changeOpen(isNextOpen: boolean) {
    setShownDate(date);
    setIsOpen(isNextOpen);
  }

  return (
    <Dialog open={isOpen} onOpenChange={changeOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{formatLocalDate(shownDate)}</DialogTitle>
          <DialogDescription className="break-words">
            <DayAbout rotaRef={rotaRef} today={today} date={shownDate} />
            <WorkingCount rotaRef={rotaRef} today={today} date={shownDate} />
          </DialogDescription>
        </DialogHeader>
        <DaySheetBody rotaRef={rotaRef} today={today} date={shownDate} onDateChange={setShownDate} />
      </DialogContent>
    </Dialog>
  );
}
