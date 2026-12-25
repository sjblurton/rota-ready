import type { ReactNode } from 'react';
import { DaySheetFrame } from '@/features/rota/components/day-sheet-frame/day-sheet-frame';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DayContent } from './day-content/day-content';

interface DaySheetProps {
  rotaRef: RotaRef;
  today: string;
  children: ReactNode;
}

export function DaySheet({ rotaRef, today, children }: DaySheetProps) {
  return (
    <DaySheetFrame renderDay={(shownDay) => <DayContent rotaRef={rotaRef} today={today} shownDay={shownDay} />}>
      {children}
    </DaySheetFrame>
  );
}
