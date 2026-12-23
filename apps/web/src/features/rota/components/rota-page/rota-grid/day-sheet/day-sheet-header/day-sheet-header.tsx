import { formatLocalDate } from '@rota-ready/shared';
import { PanelHeader } from '@/features/rota/components/rota-page/rota-grid/panel-header/panel-header';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DayAbout } from './day-about/day-about';
import { WorkingCount } from './working-count/working-count';

interface DaySheetHeaderProps {
  rotaRef: RotaRef;
  today: string;
  date: string;
}

export function DaySheetHeader({ rotaRef, today, date }: DaySheetHeaderProps) {
  return (
    <PanelHeader title={formatLocalDate(date)}>
      <DayAbout rotaRef={rotaRef} today={today} date={date} />
      <WorkingCount rotaRef={rotaRef} today={today} date={date} />
    </PanelHeader>
  );
}
