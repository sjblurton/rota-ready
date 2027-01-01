import type { RotaView } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { DaySheetFrame } from '@/features/rota/components/day-sheet-frame/day-sheet-frame';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { ViewerDayContent } from './viewer-day-content/viewer-day-content';

interface ViewerDaySheetProps {
  rota: RotaView;
  days: RotaDay[];
  timeZone: string;
  children: ReactNode;
}

export function ViewerDaySheet({ rota, days, timeZone, children }: ViewerDaySheetProps) {
  return (
    <DaySheetFrame
      renderDay={(shownDay) => <ViewerDayContent rota={rota} days={days} timeZone={timeZone} shownDay={shownDay} />}
    >
      {children}
    </DaySheetFrame>
  );
}
