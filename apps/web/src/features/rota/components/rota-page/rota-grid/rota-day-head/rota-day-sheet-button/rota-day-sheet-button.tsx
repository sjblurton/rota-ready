import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { DayHeadButton } from '@/features/rota/components/day-head-button/day-head-button';
import { DaySheetTrigger } from '@/features/rota/components/day-sheet-trigger/day-sheet-trigger';
import { RotaDayHeadContent } from './rota-day-head-content/rota-day-head-content';

export function RotaDaySheetButton({ day }: { day: RotaDay }) {
  return (
    <DaySheetTrigger date={day.date}>
      <DayHeadButton className="items-start text-left">
        <RotaDayHeadContent day={day} />
      </DayHeadButton>
    </DaySheetTrigger>
  );
}
