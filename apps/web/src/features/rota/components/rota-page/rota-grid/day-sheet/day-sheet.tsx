import { formatLocalDate } from '@rota-ready/shared';
import { useState, type ReactNode } from 'react';
import { FormDialog } from '@/components/form-dialog/form-dialog';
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
    <FormDialog
      open={isOpen}
      onOpenChange={changeOpen}
      trigger={children}
      title={formatLocalDate(shownDate)}
      description={
        <>
          <DayAbout rotaRef={rotaRef} today={today} date={shownDate} />
          <WorkingCount rotaRef={rotaRef} today={today} date={shownDate} />
        </>
      }
    >
      <DaySheetBody rotaRef={rotaRef} today={today} date={shownDate} onDateChange={setShownDate} />
    </FormDialog>
  );
}
