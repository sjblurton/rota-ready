import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DaySheet } from '../../day-sheet/day-sheet';
import { DayHeadButton } from '../../day-head-button/day-head-button';
import { RotaDayHeadContent } from './rota-day-head-content/rota-day-head-content';

interface RotaDaySheetButtonProps {
  rotaRef: RotaRef;
  today: string;
  day: RotaDay;
}

export function RotaDaySheetButton({ rotaRef, today, day }: RotaDaySheetButtonProps) {
  return (
    <DaySheet rotaRef={rotaRef} today={today} date={day.date}>
      <DayHeadButton className="items-start text-left">
        <RotaDayHeadContent day={day} />
      </DayHeadButton>
    </DaySheet>
  );
}
